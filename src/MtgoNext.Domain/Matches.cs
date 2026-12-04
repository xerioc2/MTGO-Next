using System.Collections.Immutable;
namespace MtgoNext.Domain;
public record MatchScore(string PlayerId,string Name,int Wins);
public record MatchGameResult(string GameId,string Result);
public record SideboardRow(string Id,string Name,string Set,string Number,int Main,int Side);
public record MatchInfo(bool Enabled,string SessionId,long Revision,string Status,ImmutableArray<string> Formats,
 ImmutableArray<string> Opponents,string? TableId,int GameNumber,ImmutableArray<string> GameIds,string? Result,
 string? LastGameResult,Guid? DeckId,long DeckRevision,string? Error,ImmutableArray<MatchScore> Scores,
 ImmutableArray<MatchGameResult> Games,ImmutableArray<SideboardRow> Sideboard,string? StartCommandId=null,bool ControlPending=false);
public record MatchControl(Guid Id,int ProtocolVersion,string SessionId,long ExpectedRevision,string Operation,
 Guid? DeckId,long? DeckRevision,string Opponent,string? TableId,string? GameId,string? PlayerId);
public record EngineDeckEntry(string Name,string Set,string Number,int Quantity,bool Sideboard);
public record MatchControlResult(bool Accepted,string? Error,MatchInfo? Status);
