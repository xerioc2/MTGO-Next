using MtgoNext.Domain;
namespace MtgoNext.Multiplayer.Server;

public sealed class LeagueRecord {
 public Guid Id {get;set;}=Guid.NewGuid();public long Revision {get;set;}=1;public Guid Organizer {get;set;}
 public string Name {get;set;}="";public string Format {get;set;}="Modern";public Guid SeasonId {get;set;}=Guid.NewGuid();public string Season {get;set;}="";public string Status {get;set;}="open";
 public DateTimeOffset RegistrationOpens {get;set;}public DateTimeOffset RegistrationCloses {get;set;}public DateTimeOffset StartsAt {get;set;}public DateTimeOffset EndsAt {get;set;}
 public int MatchesPerCourse {get;set;}=5;public int WinsNeeded {get;set;}=2;public string DeckPolicy {get;set;}="native-validated-locked-course";public bool AllowRematches {get;set;}
 public string Invite {get;set;}="";public string InviteHash {get;set;}="";public DateTimeOffset InviteExpiresUtc {get;set;}
 public List<LeagueMemberRecord> Members {get;set;}=[];public List<LeagueCourseRecord> Courses {get;set;}=[];public List<LeagueMatchRecord> Matches {get;set;}=[];
 public List<LeagueTrophyRecord> Trophies {get;set;}=[];public List<CompetitionAuditRecord> Audit {get;set;}=[];
}
public sealed class LeagueMemberRecord {public Guid AccountId {get;set;}public string Name {get;set;}="";public bool Eligible {get;set;}=true;public DateTimeOffset JoinedAt {get;set;}=DateTimeOffset.UtcNow;}
public sealed class LeagueCourseRecord {
 public Guid Id {get;set;}=Guid.NewGuid();public Guid AccountId {get;set;}public MultiplayerDeck Deck {get;set;}=null!;public string Status {get;set;}="active";
 public DateTimeOffset StartedAt {get;set;}=DateTimeOffset.UtcNow;public DateTimeOffset? CompletedAt {get;set;}public DateTimeOffset? QueuedAt {get;set;}public DateTimeOffset? QueueExpiresUtc {get;set;}
}
public sealed class LeagueMatchRecord {
 public Guid Id {get;set;}=Guid.NewGuid();public Guid First {get;set;}public Guid Second {get;set;}public Guid FirstCourse {get;set;}public Guid SecondCourse {get;set;}
 public string Status {get;set;}="offered";public bool FirstReady {get;set;}public bool SecondReady {get;set;}public DateTimeOffset OfferedAt {get;set;}=DateTimeOffset.UtcNow;public DateTimeOffset? ReadyUntil {get;set;}=DateTimeOffset.UtcNow.AddMinutes(2);
 public CompetitionNativeBinding? Binding {get;set;}public CompetitionNativeResult? Result {get;set;}public DateTimeOffset? CompletedAt {get;set;}public string? Notice {get;set;}public List<string> Signals {get;set;}=[];
}
public sealed class LeagueTrophyRecord {
 public Guid Id {get;set;}=Guid.NewGuid();public Guid AccountId {get;set;}public Guid CourseId {get;set;}public DateTimeOffset AwardedAt {get;set;}=DateTimeOffset.UtcNow;public string[] ResultKeys {get;set;}=[];
 public DateTimeOffset? RevokedAt {get;set;}public string? RevocationReason {get;set;}
}
public sealed class PlayerProfileRecord {public Guid AccountId {get;set;}public string Visibility {get;set;}="league";public string[] PreferredFormats {get;set;}=[];}
public sealed record LeagueReceipt(Guid Actor,Guid Id,string Digest,string State,bool Accepted,string? Error,Guid? LeagueId);
