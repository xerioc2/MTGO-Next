using System.Collections.Immutable;
namespace MtgoNext.Domain;

// Event state exists before a game. These contracts contain no engine objects or native sessions.
public record LimitedConfiguration(string Id,string Name,string SetCode,int Boosters,int MinimumDeckSize,
    ImmutableArray<int> PlayerCounts,ImmutableArray<string> Opponents,string Collation,string Kind="sealed",string Structure="Swiss",string? Cube=null,string? NativeTournamentType=null);
public record LimitedPoolCard(string Id,string Name,string Set,string Number,string ManaCost,int ManaValue,
    ImmutableArray<string> Colors,ImmutableArray<string> Types,string TypeLine,string Rarity,ImmutableArray<string> Rules,int Quantity,int Main,string? Power=null,string? Toughness=null);
public record LimitedStanding(string Name,string State,int Points,string Results,bool Quit);
public record LimitedGame(int Round,string MatchId,string GameId,string TableId,string Players,string State,string Result);
public record LimitedEvent(int ProtocolVersion,string SessionId,long Revision,string Status,string NativeState,
    ImmutableArray<LimitedConfiguration> Configurations,string Configuration,int PlayerCount,int RoundCount,
    string? TableId,string? EventId,string? PlayerId,string? StartCommandId,string? DecisionId,long DecisionRevision,
    string? DecisionTableId,string? Phase,int TimeRemaining,bool Pending,string Submission,string? PoolFingerprint,
    ImmutableArray<LimitedPoolCard> Pool,ImmutableArray<LimitedPoolCard> Basics,ImmutableArray<LimitedStanding> Standings,
    ImmutableArray<LimitedGame> Games,DateTimeOffset? StartedAt,DateTimeOffset? EndedAt,string? Error,string Recovery,string Kind="sealed",string Structure="Swiss",string? DraftId=null);
public record LimitedAllocation(string Id,int Main);
public record LimitedCommand(Guid Id,int ProtocolVersion,string SessionId,long ExpectedRevision,string Operation,
    string? EventId,string? PlayerId,string? DecisionId,string? DecisionTableId,string? Configuration,int PlayerCount,
    ImmutableArray<LimitedAllocation> Cards);
public record LimitedReceipt(bool Accepted,string? Error,LimitedEvent? State);
