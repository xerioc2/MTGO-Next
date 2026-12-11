using System.Collections.Immutable;
namespace MtgoNext.Domain;

public record Player(string Id, string Name, int Life, int ClockSeconds, ImmutableDictionary<string, int> Counters,
 int Seat=0,bool Active=false,bool HasPriority=false,bool Eliminated=false,bool Human=false,ImmutableArray<string>? Designations=null);
public record Card(string Id, string? Name, string Owner, string Controller, string Zone, bool Visible,
 bool Tapped = false, bool Transformed = false, bool Flipped = false, bool PhasedOut = false,
 string? AttachedTo = null, ImmutableDictionary<string, int>? Counters = null, string? Power = null, string? Toughness = null, int Damage = 0,
 string? ManaCost = null, string? TypeLine = null, ImmutableArray<string>? Rules = null, ImmutableArray<string>? Types = null,
 string? PrintingId=null,ImmutableArray<string>? Colors=null,string? Loyalty=null,string? Defense=null,bool Token=false,
 string? NativeParentId=null,ImmutableArray<string>? Attachments=null,string? ZoneId=null);
public record Zone(string Owner, string Name, int Count,string? Id=null,string? Label=null,string? TopCardId=null,bool OrderKnown=false);
public record Choice(string Id, string Label);
public record AvailableAction(string Id, string Label, string Kind, ImmutableArray<Choice> Choices, int MinChoices = 0, int MaxChoices = 0);
public record StackObject(string Id, string Label, string Controller, string Kind, ImmutableArray<string> Targets,
 Card? Source=null,ImmutableArray<string>? Rules=null);
// Native prose and native links only. Missing context is unknown, never reconstructed from board differences.
public record GameHistoryEntry(long Sequence,string GameId,string Text,string Kind,int? Turn=null,string? Phase=null,
 string? PlayerId=null,string? OccurredAt=null,ImmutableArray<string>? ObjectIds=null);
public record GameSnapshot(string GameId, long Sequence, string Scenario, int Turn, string Phase, string ActivePlayer,
 string? PriorityPlayer, string Connection, ImmutableArray<Player> Players, ImmutableArray<Card> Cards,
 ImmutableArray<Zone> Zones, ImmutableArray<StackObject> Stack, ImmutableArray<AvailableAction> Actions, ImmutableArray<string> Log,
 EngineContext? Engine = null, ImmutableArray<CombatGroup>? Combat = null,ImmutableArray<string>? SeatOrder=null,
 ImmutableArray<GameHistoryEntry>? History=null,long HistoryOmitted=0);
public record CombatGroup(ImmutableArray<string> Attackers, ImmutableArray<string> Blockers, string Defender, bool Blocked);
public record AmountInput(string Label, int Min, int Max);
public record DecisionCardGroup(string Id,string Label,ImmutableArray<Card> Cards);
public record GameCommand(Guid Id, string GameId, long ExpectedSequence, string ActionId, ImmutableArray<string> Choices,
 EngineCommandContext? Engine = null,bool HoldPriority=false);
public record EngineCommandContext(int ProtocolVersion, string SessionId, string PlayerId, string DecisionId);
public record EngineContext(int ProtocolVersion, string SessionId, string PlayerId, GameDecision? Decision, EngineSubmission? Submission,MatchInfo? Match=null,string? Notice=null,ImmutableArray<EngineRequest>? Requests=null,TriggerOrderingState? TriggerOrdering=null);
public record TriggerOrderingPreference(string Label,string Position);
public record TriggerOrderingState(bool ResetPending,ImmutableArray<TriggerOrderingPreference> Preferences);
public record GameDecision(string Id, string Category, string Status, long Revision, int MinSelections, int MaxSelections,
 bool Optional, ImmutableArray<Choice> Choices, ImmutableArray<string> SelectableObjects,
 ImmutableArray<AmountInput>? Amounts = null, int? TotalMin = null, int? TotalMax = null, ImmutableArray<string>? SelectedObjects = null,ImmutableArray<Card>? Candidates=null,ImmutableArray<DecisionCardGroup>? Groups=null,
 string? NativeMethod=null,string? Detail=null,DecisionChoicePage? ChoicePage=null);
public record DecisionChoicePage(int Total,int Offset,int PageSize,string Query);
public record DecisionBrowse(int ProtocolVersion,string SessionId,string GameId,string PlayerId,string DecisionId,long ExpectedSequence,string Query,int Offset);
public record EngineRequest(string Id,long Revision,string Kind,string Title,string Message,string Status,ImmutableArray<Choice> Choices,string? RelatedUserName=null,string? HandGrantChoiceId=null);
public record EngineRequestReply(Guid Id,int ProtocolVersion,string SessionId,string GameId,string PlayerId,string RequestId,long ExpectedSequence,string ChoiceId);
public record HandPrivacyCommand(Guid Id,int ProtocolVersion,string SessionId,string GameId,string PlayerId,long ExpectedSequence,bool? AllowRequests=null);
// Optional engine preferences, separate from callback-supplied rules decisions.
public record PhaseStops(bool Upkeep,bool Draw,bool Main1,bool BeforeCombat,bool EndOfCombat,bool Main2,bool EndOfTurn);
public record PriorityStops(PhaseStops Mine,PhaseStops Opponents);
public record PriorityControl(Guid Id,int ProtocolVersion,string SessionId,string GameId,string PlayerId,long ExpectedSequence,string Operation,PriorityStops? Stops=null);
public record TriggerOrderControl(Guid Id,int ProtocolVersion,string SessionId,string GameId,string PlayerId,long ExpectedSequence,string DecisionId,string Operation,string? AbilityId=null);
public record EngineSubmission(string CommandId, string DecisionId, string Status, string EngineAcceptance, long? ObservedRevision);
public record CommandResult(bool Accepted, string? Error, GameSnapshot Snapshot);
public record CollectionCard(string Id, string Name, string Type, string Color, int Quantity);
public record DeckEntry(string CardId, int Quantity, bool Sideboard,string? Role=null);
public record Deck(string Name, ImmutableArray<DeckEntry> Entries);
public record SessionStatus(string Mode, bool Connected, string Detail);
