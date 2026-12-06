using System.Collections.Immutable;
namespace MtgoNext.Domain;

public record DraftCard(string Id,string PrintingId,string Name,string Set,string Number,string ManaCost,int ManaValue,
    ImmutableArray<string> Colors,ImmutableArray<string> Types,string TypeLine,string Rarity,ImmutableArray<string> Rules,string? Power=null,string? Toughness=null);
public record DraftState(int ProtocolVersion,string SessionId,long Revision,string Status,string? EventId,string? TableId,
    string? PlayerId,string? DraftId,string Configuration,int Pack,int Pick,int PackCount,string? Passing,
    ImmutableArray<string> Seats,ImmutableArray<string> SetNames,string? DecisionId,long DecisionRevision,int ReportedSeconds,
    DateTimeOffset? DeadlineUtc,bool Pending,bool Authority,ImmutableArray<DraftCard> Booster,ImmutableArray<DraftCard> Picks,
    int ManualPicksObserved,int EngineSelectionsObserved,string Submission,string? CommandId,string? RequestedCardId,string? Error);
public record DraftPickCommand(Guid Id,int ProtocolVersion,string SessionId,long ExpectedRevision,string EventId,string TableId,
    string PlayerId,string DraftId,string DecisionId,int Pack,int Pick,string CardId);
public record DraftReceipt(bool Accepted,string? Error,DraftState? State);

// A local deck copy is data owned by the user, independent of a living native event.
public record LimitedDeckArchive(Guid Id,string Name,DateTimeOffset SavedAt,string Configuration,string EventId,string PoolFingerprint,
    ImmutableArray<LimitedPoolCard> Pool,ImmutableArray<LimitedPoolCard> Basics);
public record ArchiveLimitedDeck(Guid Id,string Name,string EventId,string PlayerId,string PoolFingerprint,ImmutableArray<LimitedAllocation> Cards);
