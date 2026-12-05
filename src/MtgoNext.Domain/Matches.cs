using System.Collections.Immutable;
namespace MtgoNext.Domain;
public record MatchScore(string PlayerId,string Name,int Wins);
public record MatchGameResult(string GameId,string Result);
public record SideboardRow(string Id,string Name,string Set,string Number,int Main,int Side);
public record MatchInfo(bool Enabled,string SessionId,long Revision,string Status,ImmutableArray<string> Formats,
 ImmutableArray<string> Opponents,string? TableId,int GameNumber,ImmutableArray<string> GameIds,string? Result,
 string? LastGameResult,Guid? DeckId,long DeckRevision,string? Error,ImmutableArray<MatchScore> Scores,
 ImmutableArray<MatchGameResult> Games,ImmutableArray<SideboardRow> Sideboard,string? StartCommandId=null,bool ControlPending=false,
 RecoveryInfo? Recovery=null,string? ViewerPlayerId=null,string? SideboardDecisionId=null,bool CanRecover=false,string Format="Modern",int PlayerCount=2,string GameType="Two Player Duel",string? EventId=null);
public record RecoveryInfo(string Stage,string? FromSessionId,bool HadUncertainSubmission,string? Error);
public record EngineRecoveryRequest(Guid Id,int ProtocolVersion,string SessionId,string GameId,string PlayerId,string DecisionId,long ExpectedSequence);
public record EngineRecoveryResult(bool Accepted,string? Error);
public record MatchDecision(Guid Id,int ProtocolVersion,string SessionId,string TableId,string PlayerId,string DecisionId,long ExpectedRevision,ImmutableArray<string> Choices);
public record EngineDiagnostics(long UptimeMs,long HeapUsedBytes,long HeapCommittedBytes,long GcCollections,long GcMilliseconds,int Threads,
 long Callbacks,long DuplicateCallbacks,long Projections,long CoalescedProjections,int Subscriptions,int QueueDepth,int PendingCommands,
 int CommandQueueDepth,int Receipts,long ReceiptCharacters,int MatchReceipts,int RetainedLog,string RecoveryStage,
 string? RuntimeVersion=null,bool DecisionTracing=false,long TraceWritten=0,long TraceErrors=0,long PendingCallbackHandlers=0);
public record MatchControl(Guid Id,int ProtocolVersion,string SessionId,long ExpectedRevision,string Operation,
 Guid? DeckId,long? DeckRevision,string Opponent,string? TableId,string? GameId,string? PlayerId,string Format="Modern",int PlayerCount=2);
public record EngineDeckEntry(string Name,string Set,string Number,int Quantity,bool Sideboard,string? Role=null);
public record MatchControlResult(bool Accepted,string? Error,MatchInfo? Status);
