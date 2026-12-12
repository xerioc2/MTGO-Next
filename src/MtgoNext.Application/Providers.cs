using System.Collections.Immutable;
using MtgoNext.Domain;
namespace MtgoNext.Application;

public interface IGameStateProvider { GameSnapshot Snapshot { get; } }
public interface IGameActionProvider { Task<CommandResult> DispatchAsync(GameCommand command, CancellationToken cancellationToken); }
public interface ICollectionProvider { ImmutableArray<CollectionCard> Collection { get; } }
public interface IDeckProvider { Deck ReadDeck(); Deck SaveDeck(Deck deck); }
public interface ISessionProvider { SessionStatus Status { get; } }
public interface IEngineRecoveryProvider { Task<EngineRecoveryResult> RequestRecoveryAsync(EngineRecoveryRequest request,CancellationToken cancellationToken); }
public interface IEngineCapabilityProvider { Task<EngineCapabilities> ReadCapabilitiesAsync(CancellationToken cancellationToken); }
public interface IEngineDeckValidationProvider { Task<DeckPreflightResult> ValidateDeckAsync(string format,EngineDeckEntry[] entries,CancellationToken cancellationToken); }
public interface IEngineInteractionProvider
{
    Task<CommandResult> BrowseDecisionAsync(DecisionBrowse query,CancellationToken cancellationToken);
    Task<CommandResult> ReplyToRequestAsync(EngineRequestReply reply,CancellationToken cancellationToken);
    Task<CommandResult> RevokeHandPermissionsAsync(HandPrivacyCommand command,CancellationToken cancellationToken);
    Task<CommandResult> ControlPriorityAsync(PriorityControl command,CancellationToken cancellationToken);
    Task<CommandResult> ControlTriggerOrderAsync(TriggerOrderControl command,CancellationToken cancellationToken);
}
public interface ILimitedEventProvider
{
    Task<LimitedEvent> ReadEventAsync(CancellationToken cancellationToken);
    Task<LimitedReceipt> ControlEventAsync(LimitedCommand command,CancellationToken cancellationToken);
}
public interface IDraftDecisionProvider
{
    Task<DraftState> ReadDraftAsync(CancellationToken cancellationToken);
    Task<DraftReceipt> PickDraftCardAsync(DraftPickCommand command,CancellationToken cancellationToken);
}
public interface ILimitedDeckArchive
{
    ImmutableArray<LimitedDeckArchive> ReadLimitedDecks();
    LimitedDeckArchive SaveLimitedDeck(LimitedDeckArchive deck);
}
// Optional local match lifecycle. Deck identity is resolved by the application before adapter submission.
public interface IMatchLifecycleProvider
{
    Task<MatchInfo> ReadMatchAsync(CancellationToken cancellationToken);
    Task<MatchControlResult> ControlMatchAsync(MatchControl control, EngineDeckEntry[] deck, CancellationToken cancellationToken);
    Task<MatchControlResult> SubmitMatchDecisionAsync(MatchDecision decision,CancellationToken cancellationToken);
}
// Optional event-driven engines can supply full snapshots without changing mock providers.
public interface IEngineStateStream
{
    Task<GameSnapshot> ReadAsync(CancellationToken cancellationToken);
    IAsyncEnumerable<GameSnapshot> WatchAsync(CancellationToken cancellationToken);
}
// Complete snapshots can bridge gaps; deltas may only follow their immediate predecessor.
public sealed class StateCursor
{
    public GameSnapshot? Current { get; private set; }
    public bool NeedsSnapshot { get; private set; }
    public bool Apply(GameSnapshot next, bool fullSnapshot)
    {
        if (Current is not null && next.GameId == Current.GameId && next.Sequence <= Current.Sequence) return false;
        if (!fullSnapshot && (Current is null || next.GameId != Current.GameId || next.Sequence != Current.Sequence + 1)) { NeedsSnapshot = true; return false; }
        Current = next; NeedsSnapshot = false; return true;
    }
}
