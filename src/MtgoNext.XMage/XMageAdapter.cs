using System.Net.Http.Json;
using System.Net.Http.Headers;
using System.Runtime.CompilerServices;
using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;

namespace MtgoNext.XMage;

/// <summary>Optional local spike adapter. It cannot connect to MTGO or arbitrary remote Java servers.</summary>
public sealed class XMageAdapter(HttpClient client, Func<BridgeCredentials> credentials) : IGameStateProvider, IGameActionProvider, ISessionProvider, IEngineStateStream, IDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private GameSnapshot? snapshot;
    private bool transportHealthy;
    private readonly object gate = new();
    private readonly HashSet<string> retiredSessions = [];
    public GameSnapshot Snapshot => snapshot ?? throw new InvalidOperationException("XMage has not delivered a snapshot.");
    public SessionStatus Status => new("XMage local spike", transportHealthy && snapshot?.Connection == "connected", "Independent XMage rules engine; no MTGO services.");

    public async Task<GameSnapshot> ReadAsync(CancellationToken ct)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(5));
        var credential = credentials();
        using var request = Request(HttpMethod.Get, "state", credential);
        using var response = await Send(request, HttpCompletionOption.ResponseContentRead, timeout.Token);
        response.EnsureSuccessStatusCode();
        var state = await response.Content.ReadFromJsonAsync<GameSnapshot>(Json, timeout.Token) ?? throw new InvalidDataException("Missing bridge snapshot.");
        return Remember(state, credential.SessionId);
    }
    public async Task<CommandResult> DispatchAsync(GameCommand command, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(5));
        var credential = credentials();
        if (command.Engine is not { ProtocolVersion: 1 } context || context.SessionId != credential.SessionId ||
            (snapshot?.Engine is { } owner && owner.SessionId == context.SessionId && owner.PlayerId != context.PlayerId))
            return new(false, "Invalid session/player decision context.", snapshot ?? await ReadAsync(cancellationToken));
        using var request = Request(HttpMethod.Post, "commands", credential);
        request.Content = JsonContent.Create(command, options: Json);
        using var response = await Send(request, HttpCompletionOption.ResponseContentRead, timeout.Token);
        response.EnsureSuccessStatusCode();
        var result = await response.Content.ReadFromJsonAsync<CommandResult>(Json, timeout.Token) ?? throw new InvalidDataException("Missing bridge receipt.");
        if(result.Snapshot is null)throw new InvalidDataException("Missing authoritative receipt snapshot.");
        Remember(result.Snapshot, credential.SessionId); return result;
    }
    public async IAsyncEnumerable<GameSnapshot> WatchAsync([EnumeratorCancellation] CancellationToken ct)
    {
        var credential = credentials();
        using var request = Request(HttpMethod.Get, "events", credential);
        using var response = await Send(request, HttpCompletionOption.ResponseHeadersRead, ct);
        response.EnsureSuccessStatusCode();
        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var reader = new StreamReader(stream);
        long lastSequence = -1;
        while (await reader.ReadLineAsync(ct) is { } line)
        {
            if (!line.StartsWith("data: ", StringComparison.Ordinal)) continue;
            if (line.Length > 2_000_000) throw new InvalidDataException("Bridge event too large.");
            var state = JsonSerializer.Deserialize<GameSnapshot>(line.AsSpan(6), Json) ?? throw new InvalidDataException("Invalid bridge event.");
            var latest = Remember(state, credential.SessionId);
            if (latest.Sequence <= lastSequence) continue;
            lastSequence = latest.Sequence;
            yield return latest;
        }
    }
    public static void ValidateProjection(GameSnapshot state)
    {
        if (state.Players.IsDefaultOrEmpty || state.Cards.IsDefault || state.Actions.IsDefault || state.Zones.IsDefault || state.Stack.IsDefault)
            throw new InvalidDataException("Incomplete bridge projection.");
        var viewer = state.Players[0].Id;
        if (state.Cards.Any(c => (!c.Visible && (c.Name is not null || c.Power is not null || c.Toughness is not null || c.Damage != 0 ||
            c.ManaCost is not null || c.TypeLine is not null || c.Rules is { Length: > 0 } || c.Types is { Length: > 0 } || c.Counters is { Count: > 0 } || c.AttachedTo is not null)) || (c.Zone == "hand" && c.Owner != viewer)))
            throw new InvalidDataException("Bridge exposed a forbidden hidden-card projection.");
        if (state.Cards.Any(c => c.Zone == "library")) throw new InvalidDataException("Library identities are not supported by the spike.");
        if (state.Engine is { } engine)
        {
            if (engine.ProtocolVersion != 1 || engine.PlayerId != viewer || string.IsNullOrWhiteSpace(engine.SessionId)) throw new InvalidDataException("Invalid engine ownership/version.");
            if (engine.Decision is { } decision && (decision.Revision != state.Sequence || decision.MinSelections != 1 || decision.MaxSelections != 1 || decision.Choices.IsDefault || decision.SelectableObjects.IsDefault ||
                decision.Category is not ("priority" or "target" or "question" or "mana" or "ability" or "choice" or "amount" or "triggerOrder" or "attackers" or "blockers" or "unsupported") ||
                decision.Status is not ("open" or "submitted" or "completed" or "unsupported" or "disconnected" or "failed" or "unknown") ||
                !state.Actions.Select(a => a.Id).Order().SequenceEqual(decision.Choices.Select(c => c.Id).Order()) ||
                (decision.Status != "open" && state.Actions.Length > 0))) throw new InvalidDataException("Invalid decision projection.");
            if (engine.Decision is null && state.Actions.Length > 0) throw new InvalidDataException("Actions require a decision.");
            if (engine.Decision is { Amounts: { } amounts } d &&
                (d.Category != "amount" || amounts.IsDefaultOrEmpty || amounts.Length > 128 || amounts.Any(a => a.Min > a.Max) ||
                 d.TotalMin is null || d.TotalMax is null || d.TotalMin > d.TotalMax ||
                 state.Actions.Any(a => a.Id == "amount" && (a.MinChoices != amounts.Length || a.MaxChoices != amounts.Length))))
                throw new InvalidDataException("Invalid engine amount constraints.");
            if (engine.Decision is { Category: "amount", Amounts: null }) throw new InvalidDataException("Missing amount constraints.");
            if (engine.Submission is { } submission && (submission.EngineAcceptance != "unconfirmed" || submission.Status is not ("queued" or "sent" or "failed" or "callbackObserved" or "unknown"))) throw new InvalidDataException("Invalid submission lifecycle.");
        }
    }
    private static HttpRequestMessage Request(HttpMethod method, string path, BridgeCredentials credential)
    {
        var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", credential.Token);
        return request;
    }
    private async Task<HttpResponseMessage> Send(HttpRequestMessage request,HttpCompletionOption completion,CancellationToken ct)
    {
        try{var response=await client.SendAsync(request,completion,ct);if(!response.IsSuccessStatusCode)transportHealthy=false;return response;}
        catch{transportHealthy=false;throw;}
    }
    private GameSnapshot Remember(GameSnapshot state, string sessionId)
    {
        ValidateProjection(state);
        if (state.Engine?.SessionId != sessionId || credentials().SessionId != sessionId) throw new InvalidDataException("Expired bridge session; synchronize.");
        lock (gate)
        {
            var previous = snapshot;
            if (retiredSessions.Contains(sessionId)) throw new InvalidDataException("Retired bridge session.");
            if (previous?.Engine?.SessionId == sessionId && previous.GameId != state.GameId) throw new InvalidDataException("Unexpected game change in a single-game bridge session.");
            if (previous?.Engine?.SessionId != sessionId)
            {
                if (previous?.Engine is { } old) retiredSessions.Add(old.SessionId);
                snapshot = state;
            }
            else if (state.Sequence > previous.Sequence) snapshot = state;
            transportHealthy=true;
            return snapshot!;
        }
    }
    public void Dispose() => client.Dispose();
}
