using System.Text.Json;
using System.Text.Json.Nodes;
using MtgoNext.Application;
using MtgoNext.Domain;
using MtgoNext.Multiplayer.Server;
using Xunit;

namespace MtgoNext.Tests;

// These fake scores exercise coordinator policy. They are never evidence of played XMage matches.
public sealed class LeagueSeasonTests {
 [Theory][InlineData("Standard")][InlineData("Pioneer")][InlineData("Modern")][InlineData("Legacy")][InlineData("Vintage")][InlineData("Pauper")]
 public async Task EnrollmentUsesTheSelectedNativeValidatorAndLocksItsDataset(string format){
  using var f=new Fixture();var e=await f.Create(format);await f.Join(e,0);var d=f.Deck();await f.Course(e,0,d);Assert.Equal(format,f.Engine.ValidatedFormat);Assert.Equal("native-v1",e.LegalityVersion);Assert.Equal("native-v1",e.Courses.Single().LegalityVersion);
  d.Entries[0]=d.Entries[0] with{Quantity=1};Assert.Equal(60,e.Courses.Single().Deck.Entries[0].Quantity);var view=f.View(e,0).Course!;Assert.Equal(format,view.Format);Assert.Equal(e.SeasonId,view.SeasonId);Assert.Equal(d.Revision,view.OwnDeckRevision);
  f.Engine.Valid=false;await f.Join(e,1);Assert.False((await f.Course(e,1)).Accepted);Assert.Single(e.Courses);
 }
 [Fact] public async Task PlannedRegistrationActiveClosedArchivedAndRolloverAreExplicitAndIdempotent(){
  using var f=new Fixture();var e=await f.Create(planned:true);Assert.Equal("planned",f.View(e,0).SeasonState);Assert.False((await f.Command(e,0,"register")).Accepted);
  Assert.False((await f.Command(e,0,"open-registration-now")).Accepted);await f.Command(e,0,"open-registration-now",reason:"Open early",confirmed:true);Assert.Equal("registration",f.View(e,0).SeasonState);await f.Join(e,0);Assert.False((await f.Course(e,0)).Accepted);
  await f.Command(e,0,"start-season-now",reason:"Start early",confirmed:true);Assert.Equal("active",f.View(e,0).SeasonState);await f.Course(e,0);
  var close=new LeagueCommand(Guid.NewGuid(),1,e.Id,e.Revision,"end-season",Reason:"Posted closure policy",Confirmed:true);Assert.True((await f.Service.Control(f.People[0],close,default)).Accepted);var revision=e.Revision;Assert.True((await f.Service.Control(f.People[0],close,default)).Accepted);await f.Command(e,0,"end-season",reason:"Duplicate closure",confirmed:true);Assert.Equal(revision,e.Revision);Assert.Equal("expired",e.Courses.Single().Status);Assert.Single(e.Audit,a=>a.Operation=="course-expired");
  await f.Command(e,0,"archive-season",reason:"Archive empty season",confirmed:true);Assert.Equal("archived",e.SeasonState);Assert.Null(e.Champion);var archive=e.ArchiveRevision;await f.Command(e,0,"archive-season",reason:"Duplicate archival",confirmed:true);Assert.Equal(archive,e.ArchiveRevision);
  var rollover=f.Rollover(e);var first=await f.Service.NextSeason(f.People[0],rollover,default);var again=await f.Service.NextSeason(f.People[0],rollover,default);Assert.True(first.Accepted);Assert.Equal(first.League!.Id,again.League!.Id);Assert.Equal(2,f.State.Database.Leagues.Count);var next=f.State.Database.Leagues.Last();Assert.Equal(e.LeagueId,next.LeagueId);Assert.Equal(2,next.SeasonNumber);Assert.Equal(e.Id,next.PreviousSeason);Assert.Empty(next.Courses);Assert.Single(next.Members);
  Assert.False((await f.Service.NextSeason(f.People[0],f.Rollover(e),default)).Accepted);Assert.Equal("archived",f.View(e,0).SeasonState);Assert.Equal(2,f.View(e,0).Seasons!.Length);
  f.State.Save();var restart=new ServiceState(f.Run,f.Store);Assert.Equal(2,restart.Database.Leagues.Count);Assert.Equal(e.ArchivedStandings,restart.Database.Leagues.First().ArchivedStandings);
 }
 [Fact] public async Task ClosingKeepsStartedNativeAuthorityButBlocksArchivalUntilResolved(){
  using var f=new Fixture();var e=await f.Prepared(2);var m=await f.Pair(e,0,1);await f.Command(e,0,"end-season",reason:"Close now",confirmed:true);Assert.All(e.Courses,c=>Assert.Equal("active",c.Status));Assert.False((await f.Command(e,0,"archive-season",reason:"Cannot guess",confirmed:true)).Accepted);
  f.Service.Accept(e,m,f.Result(m,m.First));await f.Service.Refresh(default);Assert.All(e.Courses,c=>Assert.Equal("expired",c.Status));Assert.Equal(1,f.View(e,0).PreviousCourses.Single().Wins);Assert.Equal(4,f.View(e,0).PreviousCourses.Single().Remaining);Assert.All(e.Courses,c=>Assert.Contains("without wins",c.CompletionNotice));Assert.Empty(e.Trophies);
  Assert.True((await f.Command(e,0,"archive-season",reason:"Native finished",confirmed:true)).Accepted);Assert.Equal(m.First,e.Champion);
 }
 [Fact] public async Task ConcurrentFifthMatchReceiptsFinishBothCoursesAndAwardOnlyOneTrophy(){
  using var f=new Fixture();var e=await f.Prepared(10);for(var i=2;i<6;i++){var m=await f.Pair(e,0,i);f.Service.Accept(e,m,f.Result(m,f.People[0].Id));}for(var i=6;i<10;i++){var m=await f.Pair(e,1,i);f.Service.Accept(e,m,f.Result(m,f.People[1].Id));}
  var final=await f.Pair(e,0,1);var r=f.Result(final,f.People[0].Id);await Task.WhenAll(Enumerable.Range(0,12).Select(_=>Task.Run(()=>f.Service.Accept(e,final,r))));
  Assert.Equal("complete",f.CourseRecord(e,0).Status);Assert.Equal("complete",f.CourseRecord(e,1).Status);Assert.Single(e.Trophies);Assert.Equal(5,e.Trophies.Single().ResultKeys.Distinct().Count());Assert.Single(e.Audit,a=>a.Operation=="trophy-awarded");Assert.Equal(5,f.View(e,0).PreviousCourses.Single().Wins);Assert.Equal(4,f.View(e,1).PreviousCourses.Single().Wins);
 }
 [Fact] public async Task ArchivedCorrectionRecalculatesChampionRankTrophiesAndProfileWithoutTouchingNewSeason(){
  using var f=new Fixture();var e=await f.Prepared(6);for(var i=1;i<=5;i++){var m=await f.Pair(e,0,i);f.Service.Accept(e,m,f.Result(m,f.People[0].Id));}
  await f.Command(e,0,"end-season",reason:"Close results",confirmed:true);await f.Command(e,0,"archive-season",reason:"Verified native results",confirmed:true);var before=e.ArchiveRevision;Assert.Equal(f.People[0].Id,e.Champion);Assert.Equal(1,f.Service.Profile(f.People[0],f.People[0].Id).CareerTrophies);
  await f.Service.NextSeason(f.People[0],f.Rollover(e),default);var next=f.State.Database.Leagues.Last();await f.Course(next,0);var locked=JsonSerializer.Serialize(next.Courses,ServiceState.Json);
  await f.Command(e,0,"void-match",e.Matches[0].Id,"Archived integrity correction",true);Assert.Equal("archived",e.SeasonState);Assert.Equal(before+1,e.ArchiveRevision);Assert.Equal(0,LeagueService.Standings(e)[0].Trophies);Assert.Equal(4,LeagueService.Standings(e)[0].Wins);Assert.NotNull(e.Trophies.Single().RevokedAt);Assert.Equal(locked,JsonSerializer.Serialize(next.Courses,ServiceState.Json));Assert.True(CompetitionResultAuthority.Claimed(f.State.Database,e.Matches[0].Result!.Key));
  var profile=f.Service.Profile(f.People[0],f.People[0].Id);Assert.Equal(0,profile.CareerTrophies);Assert.Equal(2,profile.Seasons!.Length);Assert.Contains(profile.Courses,c=>c.SeasonId==next.SeasonId&&c.Status=="active");Assert.Contains(e.Audit,a=>a.Operation=="archive-corrected");
  foreach(var m in e.Matches.Skip(1).ToArray())await f.Command(e,0,"void-match",m.Id,"Void remaining erroneous records",true);Assert.Null(e.Champion);Assert.False(f.Service.Profile(f.People[0],f.People[0].Id).Seasons!.Single(s=>s.Id==e.Id).Champion);
 }
 [Fact] public async Task CasualRepeatedFiveZeroAwardsOnlyDerivedCompletionBadgesAndVoidRemovesThem(){
  using var f=new Fixture();var e=await f.Prepared(2,casual:true);for(var i=0;i<5;i++){var m=await f.Pair(e,0,1,true);f.Service.Accept(e,m,f.Result(m,f.People[0].Id));}
  Assert.Empty(e.Trophies);Assert.Equal(2,f.View(e,0).Achievements!.Length);Assert.False(f.View(e,0).PreviousCourses.Single().TrophyEligible);Assert.Single(f.Service.Profile(f.People[0],f.People[0].Id).Achievements!);Assert.Contains(e.Audit,a=>a.Operation=="review-signal"&&a.Reason.Contains("Repeated"));
  await f.Command(e,0,"end-season",reason:"Casual completed",confirmed:true);await f.Command(e,0,"archive-season",reason:"Archive casual",confirmed:true);await f.Command(e,0,"void-match",e.Matches[0].Id,"Audited casual correction",true);Assert.Empty(f.View(e,0).Achievements!);Assert.Contains(e.Audit,a=>a.Operation=="casual-achievement-revoked");
 }
 [Fact] public async Task LegalityChangePausesNewMatchesAndEnrollmentButNeverRevalidatesHistoricalResults(){
  using var f=new Fixture();var e=await f.Prepared(3);var m=await f.Pair(e,0,1);f.Service.Accept(e,m,f.Result(m,m.First));var deck=JsonSerializer.Serialize(f.CourseRecord(e,0).Deck);f.Engine.Version="native-v2";
  Assert.False((await f.Command(e,0,"queue")).Accepted);Assert.False(f.View(e,0).LegalityCurrent);await f.Join(e,3);Assert.False((await f.Course(e,3)).Accepted);Assert.Equal(1,f.View(e,0).Course!.Wins);Assert.Equal(deck,JsonSerializer.Serialize(f.CourseRecord(e,0).Deck));Assert.Equal("native-v1",f.View(e,0).Course!.LegalityVersion);
  await f.Command(e,0,"end-season",reason:"Dataset changed; explicit closure",confirmed:true);await f.Command(e,0,"archive-season",reason:"Preserve old dataset records",confirmed:true);await f.Service.NextSeason(f.People[0],f.Rollover(e),default);var next=f.State.Database.Leagues.Last();Assert.Equal("native-v2",next.LegalityVersion);Assert.True((await f.Course(next,0)).Accepted);Assert.Equal("native-v1",e.Courses[0].LegalityVersion);
 }
 [Fact] public async Task UnauthorizedSeasonCommandsAndCrossSeasonCourseAssignmentsAreRejected(){
  using var f=new Fixture();var e=await f.Prepared(2);await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Command(e,1,"end-season",reason:"Not owner",confirmed:true));await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Service.NextSeason(f.People[1],f.Rollover(e),default));Assert.Throws<UnauthorizedAccessException>(()=>f.View(e,2));
  var other=await f.Create("Pauper");await f.Join(other,0);Assert.False((await f.Course(other,0)).Accepted);Assert.DoesNotContain(other.Id.ToString(),JsonSerializer.Serialize(f.Service.Directory(f.People[1]),ServiceState.Json));
  var m=await f.Pair(e,0,1);var foreignCourse=new LeagueCourseRecord{AccountId=m.First,Deck=f.Deck()};other.Courses.Add(foreignCourse);var prior=m.FirstCourse;m.FirstCourse=foreignCourse.Id;Assert.Throws<InvalidOperationException>(()=>f.Service.Accept(e,m,f.Result(m,m.First)));m.FirstCourse=prior;Assert.Null(m.Result);
 }
 [Fact] public async Task M40RegistryMigrationKeepsSelectorsDecksAwardsAndNativeIdsWithExplicitLegacyAttribution(){
  using var f=new Fixture();var e=await f.Prepared(2);var m=await f.Pair(e,0,1);f.Service.Accept(e,m,f.Result(m,m.First));f.State.Save();var path=Path.Combine(f.Store,"registry.json");var json=JsonNode.Parse(File.ReadAllText(path))!;var row=json["leagues"]![0]!;foreach(var field in new[]{"leagueId","seasonNumber","seasonState","competitionPolicy","legalityVersion","archiveRevision","archivedStandings"})row.AsObject().Remove(field);foreach(var c in row["courses"]!.AsArray())c!.AsObject().Remove("legalityVersion");File.WriteAllText(path,json.ToJsonString());
  var restart=new ServiceState(f.Run,f.Store);var migrated=restart.Database.Leagues.Single();var service=new LeagueService(restart,f.Engine);f.Engine.Legacy=true;Assert.Equal(e.Id,migrated.Id);Assert.Equal(e.Id,migrated.LeagueId);Assert.Equal(JsonSerializer.Serialize(m.Result),JsonSerializer.Serialize(restart.Database.Leagues.Single().Matches[0].Result));Assert.Equal(e.Courses[0].Deck.Id,migrated.Courses[0].Deck.Id);Assert.Contains("M4.0",service.Get(restart.Database.Players[0],e.Id).Course!.LegalityVersion);Assert.True((await service.Control(restart.Database.Players[0],new(Guid.NewGuid(),1,e.Id,migrated.Revision,"queue"),default)).Accepted);
  Assert.True((await service.Control(restart.Database.Players[1],new(Guid.NewGuid(),1,e.Id,migrated.Revision,"queue"),default)).Accepted);
  migrated.AllowRematches=true;foreach(var course in migrated.Courses)course.QueuedAt=DateTimeOffset.UtcNow.AddSeconds(-31);await service.Refresh(default);Assert.Contains(migrated.Matches,m=>m.Status=="offered");
  f.Engine.Legacy=false;Assert.False(service.Get(restart.Database.Players[0],e.Id).LegalityCurrent);
 }
 [Fact] public async Task PrivateProfileKeepsSeasonAchievementsAndCareerTotalsPrivateAcrossRollover(){
  using var f=new Fixture();var e=await f.Prepared(2);await f.Service.SaveProfile(f.People[0],new(Guid.NewGuid(),1,"private",["Pauper","Legacy"]),default);var p=f.Service.Profile(f.People[1],f.People[0].Id);Assert.Empty(p.Seasons!);Assert.Empty(p.Achievements!);Assert.Equal(0,p.CareerTrophies);Assert.Empty(p.Courses);Assert.Equal(2,f.View(e,1).Standings.Length);
 }
 private sealed class Fixture:IDisposable {
  public readonly string Root=Path.Combine(Path.GetTempPath(),"mtgonext-m41-"+Guid.NewGuid().ToString("N"));public string Run=>Path.Combine(Root,"run");public string Store=>Path.Combine(Root,"private");public readonly ServiceState State;public readonly FakeEngine Engine=new();public readonly LeagueService Service;public readonly List<PlayerLease> People=[];
  public Fixture(){State=new(Run,Store);Service=new(State,Engine);for(var i=0;i<10;i++){var id=Guid.NewGuid();State.Database.Accounts.Add(new(){Id=id,UserName="p"+i,NormalizedUserName="P"+i,DisplayName="Player "+i});var p=new PlayerLease{Id=id,AccountId=id,DisplayName="Player "+i,ExpiresUtc=DateTimeOffset.UtcNow.AddHours(2)};People.Add(p);State.Database.Players.Add(p);}}
  public async Task<LeagueRecord> Create(string format="Pauper",bool planned=false,bool casual=false){var now=DateTimeOffset.UtcNow;var result=await Service.Create(People[0],new(Guid.NewGuid(),1,"Community "+format,format,"First season",planned?now.AddHours(1):now.AddMinutes(-2),now.AddDays(7),planned?now.AddHours(2):now.AddMinutes(-1),now.AddDays(7),CompetitionPolicy:casual?"casual":"competitive"),default);Assert.True(result.Accepted);return State.Database.Leagues.Single(e=>e.Id==result.League!.Id);}
  public MultiplayerDeck Deck()=>new(Guid.NewGuid(),3,[new("Mountain","M10","242",60,false)]);
  public Task<LeagueResponse> Join(LeagueRecord e,int i)=>Service.Join(People[i],new(Guid.NewGuid(),1,e.Invite),default);
  public Task<LeagueResponse> Course(LeagueRecord e,int i,MultiplayerDeck? d=null)=>Service.StartCourse(People[i],new(Guid.NewGuid(),1,e.Id,e.Revision,d??Deck()),default);
  public LeagueCourseRecord CourseRecord(LeagueRecord e,int i)=>e.Courses.Single(c=>c.AccountId==People[i].Id&&c.Status=="active"||c.AccountId==People[i].Id&&e.Courses.Count(x=>x.AccountId==People[i].Id)==1);
  public LeagueView View(LeagueRecord e,int i)=>Service.Get(People[i],e.Id);
  public Task<LeagueResponse> Command(LeagueRecord e,int i,string op,Guid? subject=null,string reason="",bool confirmed=false)=>Service.Control(People[i],new(Guid.NewGuid(),1,e.Id,e.Revision,op,subject,reason,confirmed),default);
  public async Task<LeagueRecord> Prepared(int n,bool casual=false){var e=await Create(casual:casual);for(var i=0;i<n;i++){Assert.True((await Join(e,i)).Accepted);Assert.True((await Course(e,i)).Accepted);}return e;}
  public async Task<LeagueMatchRecord> Pair(LeagueRecord e,int a,int b,bool repeat=false){Assert.True((await Command(e,a,"queue")).Accepted);Assert.True((await Command(e,b,"queue")).Accepted);if(repeat)foreach(var c in e.Courses.Where(c=>c.AccountId==People[a].Id||c.AccountId==People[b].Id))c.QueuedAt=DateTimeOffset.UtcNow.AddSeconds(-31);await Service.Refresh(default);var m=e.Matches.Last();Assert.True((await Command(e,a,"ready",m.Id)).Accepted);Assert.True((await Command(e,b,"ready",m.Id)).Accepted);return m;}
  public CompetitionNativeResult Result(LeagueMatchRecord m,Guid winner)=>new(Guid.NewGuid().ToString(),m.Binding!.TableId,m.Binding.NativeTableId,m.Binding.Generation,m.Binding.SessionId,[Guid.NewGuid().ToString(),Guid.NewGuid().ToString()],m.First,m.Second,winner==m.First?2:0,winner==m.Second?2:0,winner,"Unit policy score only");
  public LeagueSeasonCreate Rollover(LeagueRecord e)=>new(Guid.NewGuid(),1,e.Id,e.Revision,"Next season",DateTimeOffset.UtcNow.AddMinutes(-2),DateTimeOffset.UtcNow.AddDays(7),DateTimeOffset.UtcNow.AddMinutes(-1),DateTimeOffset.UtcNow.AddDays(7));
  public void Dispose(){if(!Path.GetFullPath(Root).StartsWith(Path.GetFullPath(Path.GetTempPath()),StringComparison.OrdinalIgnoreCase)||!Path.GetFileName(Root).StartsWith("mtgonext-m41-"))throw new IOException();Directory.Delete(Root,true);}
 }
 private sealed class FakeEngine:ICompetitionEngine {
  public string Version="native-v1";public bool Valid=true,Legacy;public string? ValidatedFormat;public string LegalityVersion=>Version;public bool LegacyLeagueLegalityCompatible=>Legacy;
  public Task<NativeDeckValidation> ValidateAsync(MultiplayerDeck d,string f,CancellationToken ct){ValidatedFormat=f;return Task.FromResult(new NativeDeckValidation(Valid,Valid?"":"Native validator rejected list"));}
  public Task<CompetitionNativeBinding> StartAsync(CompetitionNativeStart r,CancellationToken ct)=>Task.FromResult(new CompetitionNativeBinding(Guid.NewGuid(),"session-a",Guid.NewGuid().ToString(),"run","session-b"));
  public Task<CompetitionNativeProgress> ReadAsync(CompetitionNativeBinding b,Guid a,Guid z,int w,CancellationToken ct)=>Task.FromResult(new CompetitionNativeProgress("playing",null));
  public Task CloseAsync(CompetitionNativeBinding b,CancellationToken ct)=>Task.CompletedTask;
  public Task<NativeSwissResult> PairSwissAsync(NativeSwissRequest r,CancellationToken ct)=>throw new NotSupportedException();
 }
}
