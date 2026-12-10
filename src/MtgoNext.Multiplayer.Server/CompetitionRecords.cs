using MtgoNext.Domain;
namespace MtgoNext.Multiplayer.Server;

public sealed class CompetitionRecord {
 public Guid Id {get;set;}=Guid.NewGuid();public long Revision {get;set;}=1;public Guid Organizer {get;set;}
 public string Name {get;set;}="";public string Description {get;set;}="";public string Format {get;set;}="Modern";public string Structure {get;set;}="swiss";public string Status {get;set;}="registration";
 public int MaximumPlayers {get;set;}=4;public int Rounds {get;set;}=2;public int WinsNeeded {get;set;}=1;public bool AutomaticRounds {get;set;}public int RoundDelaySeconds {get;set;}public int CurrentRound {get;set;}public DateTimeOffset? NextRoundAt {get;set;}
 public string InviteHash {get;set;}="";public string Invite {get;set;}="";public DateTimeOffset InviteExpiresUtc {get;set;}
 public List<CompetitionEntryRecord> Entries {get;set;}=[];public List<CompetitionPairRecord> Pairings {get;set;}=[];
 public List<CompetitionResultRecord> Results {get;set;}=[];public List<CompetitionAuditRecord> Audit {get;set;}=[];public HashSet<Guid> Spectators {get;set;}=[];public HashSet<Guid> Broadcasters {get;set;}=[];
 public Guid? Winner {get;set;}public string? Notice {get;set;}
 public int BroadcastDelaySeconds {get;set;}
 public Guid? FeaturedPairingId {get;set;}
}
public sealed class CompetitionEntryRecord {
 public Guid AccountId {get;set;}public string Name {get;set;}="";public int Seed {get;set;}public bool CheckedIn {get;set;}public bool Dropped {get;set;}public MultiplayerDeck? Deck {get;set;}public string? DeckError {get;set;}
}
public sealed class CompetitionPairRecord {
 public Guid Id {get;set;}=Guid.NewGuid();public int Round {get;set;}public int Slot {get;set;}public Guid First {get;set;}public Guid? Second {get;set;}public bool Bye {get;set;}public string Status {get;set;}="pending";public Guid? Winner {get;set;}
 public CompetitionNativeBinding? Binding {get;set;}public string? ResultKey {get;set;}public string? Error {get;set;}
 public int? LiveFirstWins {get;set;}public int? LiveSecondWins {get;set;}public int GameNumber {get;set;}public string? NativeStage {get;set;}
}
public sealed record CompetitionResultRecord(CompetitionNativeResult Native,bool Voided=false);
public sealed record CompetitionAuditRecord(long Sequence,DateTimeOffset At,Guid Actor,string Operation,string Reason,Guid? Subject);
public sealed record CompetitionReceipt(Guid Actor,Guid Id,string Digest,string State,bool Accepted,string? Error,Guid? CompetitionId);
