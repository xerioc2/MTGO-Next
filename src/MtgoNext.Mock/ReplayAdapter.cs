using System.Collections.Immutable;
using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;
namespace MtgoNext.Mock;
// Scripted fixture transitions only. This adapter is not a Magic rules implementation.
public sealed class ReplayAdapter : IGameStateProvider, IGameActionProvider, ICollectionProvider, IDeckProvider, ISessionProvider
{
    private readonly ImmutableArray<GameSnapshot> frames;
    private readonly object gate = new();
    private int index;
    private readonly Dictionary<Guid, (GameCommand Command, CommandResult Result)> receipts = new();
    private readonly Queue<Guid> receiptOrder = new();
    private Deck deck = new("Workshop draft", []);
    private readonly string? deckPath;
    public ReplayAdapter(string path, string? deckPath = null)
    {
        frames = JsonSerializer.Deserialize<ImmutableArray<GameSnapshot>>(File.ReadAllText(path), new JsonSerializerOptions(JsonSerializerDefaults.Web));
        if (frames.IsDefaultOrEmpty) throw new InvalidDataException("Replay fixture is empty.");
        if (frames.Any(f => f.Cards.Any(c => !c.Visible && c.Name is not null))) throw new InvalidDataException("Hidden identity in fixture.");
        this.deckPath = deckPath;
        if (deckPath is not null && File.Exists(deckPath))
        {
            var saved = JsonSerializer.Deserialize<Deck>(File.ReadAllText(deckPath), new JsonSerializerOptions(JsonSerializerDefaults.Web))
                ?? throw new InvalidDataException("Saved deck is invalid. Preserve the file and repair it before restarting.");
            ValidateDeck(saved);
            deck = saved;
        }
    }
    public GameSnapshot Snapshot { get { lock (gate) return frames[index]; } }
    public SessionStatus Status => new("Mock replay", Snapshot.Connection == "connected", "No MTGO account or client is used.");
    public ImmutableArray<CollectionCard> Collection => MockCatalog.Cards;
    public Deck ReadDeck() { lock (gate) return deck; }
    public Deck SaveDeck(Deck value)
    {
        lock (gate)
        {
            ValidateDeck(value);
            if (deckPath is not null)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(deckPath))!);
                var temporary = deckPath + ".tmp";
                File.WriteAllText(temporary, JsonSerializer.Serialize(value, new JsonSerializerOptions(JsonSerializerDefaults.Web) { WriteIndented = true }));
                File.Move(temporary, deckPath, overwrite: true);
            }
            return deck = value;
        }
    }
    private void ValidateDeck(Deck value)
    {
        if (string.IsNullOrWhiteSpace(value.Name) || value.Name.Length > 80 || value.Entries.IsDefault || value.Entries.Length > 100)
            throw new ArgumentException("Deck needs a name (up to 80 characters) and at most 100 entries.");
        if (value.Entries.Any(e => e is null || e.Quantity <= 0 || !Collection.Any(c => c.Id == e.CardId)) ||
            value.Entries.GroupBy(e => e.CardId).Any(g => g.Sum(e => (long)e.Quantity) > Collection.Single(c => c.Id == g.Key).Quantity))
            throw new ArgumentException("Deck exceeds mock collection quantities or contains an unknown card.");
        if (value.Entries.GroupBy(e => (e.CardId, e.Sideboard)).Any(g => g.Count() > 1))
            throw new ArgumentException("Duplicate entries in the same region must be merged.");
    }
    public Task<CommandResult> DispatchAsync(GameCommand command, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        lock (gate)
        {
            var current = frames[index];
            if (command.Id == Guid.Empty || command.Choices.IsDefault)
                return Task.FromResult(new CommandResult(false, "Command ID and choices are required.", current));
            if (receipts.TryGetValue(command.Id, out var previous))
            {
                var same = previous.Command with { Choices = command.Choices };
                return Task.FromResult(same == command && previous.Command.Choices.SequenceEqual(command.Choices) ? previous.Result : new CommandResult(false, "Command ID reused with different payload.", current));
            }
            CommandResult result;
            var action = current.Actions.FirstOrDefault(a => a.Id == command.ActionId);
            if (command.GameId != current.GameId || command.ExpectedSequence != current.Sequence) result = new(false, "Stale command; synchronize snapshot.", current);
            else if (action is null) result = new(false, "Action unavailable.", current);
            else if (current.Connection != "connected" && action.Kind != "reconnect") result = new(false, "Adapter disconnected.", current);
            else if (command.Choices.IsDefault || command.Choices.Length < action.MinChoices || command.Choices.Length > action.MaxChoices || command.Choices.Distinct().Count() != command.Choices.Length || command.Choices.Any(c => !action.Choices.Any(v => v.Id == c))) result = new(false, "Invalid choices.", current);
            else if (index + 1 >= frames.Length) result = new(false, "Replay complete.", current);
            else result = new(true, null, frames[++index]);
            receipts.Add(command.Id, (command, result)); receiptOrder.Enqueue(command.Id);
            if (receiptOrder.Count > 256) receipts.Remove(receiptOrder.Dequeue());
            return Task.FromResult(result);
        }
    }
}
