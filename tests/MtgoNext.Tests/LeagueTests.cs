using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;
using MtgoNext.Multiplayer.Server;
using Xunit;

namespace MtgoNext.Tests;

// Fake native scores here test application policy only. Packaged evidence must independently play XMage.
public sealed class LeagueTests {
 [Fact] public void NativePerGameHistoryIsRetainedButNeverUsedAsTheWinnerAuthority(){
  var first=Guid.NewGuid();var second=Guid.NewGuid();var binding=new CompetitionNativeBinding(Guid.NewGuid(),"a","native","run","b");
  var a=new MatchInfo(true,"a",1,"finished",["Modern"],[],"native",2,["g1","g2"],"Native completed match",null,null,1,null,[new("native-a","First",2),new("native-b","Second",0)],[new("g1","Unparsed engine game result"),new("g2","Unparsed engine game result")],[]);
  var z=a with{SessionId="b"};var result=NativeCompetitionEngine.Normalize(binding,first,second,2,a,z,"native-a","native-b").Result!;Assert.Equal(first,result.Winner);Assert.Equal(a.Games.ToArray(),result.Games);CompetitionResultAuthority.Bound(result,binding,first,second,2);
  Assert.Throws<InvalidDataException>(()=>CompetitionResultAuthority.Bound(result with{Games=[new("foreign-game","No invented history")]},binding,first,second,2));
 }
 [Fact] public async Task PrivateMembershipInvitationsAndOrganizerPowersAreAccountScoped(){
  using var f=new Fixture();await f.Create();Assert.Empty(f.Service.Directory(f.Players[1]).Leagues);Assert.Throws<UnauthorizedAccessException>(()=>f.Service.Get(f.Players[1],f.League.Id));
  await f.Join(1);Assert.Null(f.View(1).Invitation);await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Command(1,"end-season",reason:"forged",confirmed:true));
  await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Service.Join(new(){ExpiresUtc=DateTimeOffset.UtcNow.AddHours(1)},new(Guid.NewGuid(),1,f.League.Invite),default));
  f.League.InviteExpiresUtc=DateTimeOffset.UtcNow.AddSeconds(-1);await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Join(2));
 }
 [Fact] public async Task NativeInvalidDeckCannotStartCourseAndExactRevisionIsPrivatelyCopied(){
  using var f=new Fixture();await f.Create();await f.Join(0);await f.Join(1);f.Engine.Valid=false;Assert.False((await f.Course(0)).Accepted);Assert.Empty(f.League.Courses);f.Engine.Valid=true;
  var deck=new MultiplayerDeck(Guid.NewGuid(),7,[new("Private deck sentinel","M10","1",60,false)]);var r=new LeagueCourseStart(Guid.NewGuid(),1,f.League.Id,f.League.Revision,deck);Assert.True((await f.Service.StartCourse(f.Players[0],r,default)).Accepted);
  deck.Entries[0]=new("Changed externally","M10","2",60,false);Assert.Equal("Private deck sentinel",f.League.Courses.Single().Deck.Entries[0].Name);Assert.Equal(7,f.View(0).Course!.OwnDeckRevision);Assert.False((await f.Course(0)).Accepted);
  var json=JsonSerializer.Serialize(f.View(1),ServiceState.Json);Assert.DoesNotContain("Private deck sentinel",json);Assert.DoesNotContain(deck.Id.ToString(),json);Assert.Equal(5,f.View(0).Course!.Slots.Length);
 }
 [Fact] public async Task StaleOrAlteredCommandsCannotRepeatCourseOrNativeStartAfterReload(){
  using var f=new Fixture();await f.Prepared(2);var queue=new LeagueCommand(Guid.NewGuid(),1,f.League.Id,f.League.Revision,"queue");Assert.True((await f.Service.Control(f.Players[0],queue,default)).Accepted);Assert.True((await f.Service.Control(f.Players[0],queue,default)).Accepted);Assert.False((await f.Service.Control(f.Players[0],queue with{Operation="drop-course"},default)).Accepted);
  await f.Command(1,"queue");await f.Service.Refresh(default);var m=f.League.Matches.Single();await f.Command(0,"ready",m.Id);var ready=new LeagueCommand(Guid.NewGuid(),1,f.League.Id,f.League.Revision,"ready",m.Id);Assert.True((await f.Service.Control(f.Players[1],ready,default)).Accepted);Assert.Equal(1,f.Engine.Starts);
  var reload=new ServiceState(f.Run,f.Store);var service=new LeagueService(reload,f.Engine);Assert.True((await service.Control(reload.Database.Players[1],ready,default)).Accepted);Assert.Equal(1,f.Engine.Starts);Assert.False((await service.Control(reload.Database.Players[1],ready with{Id=Guid.NewGuid()},default)).Accepted);
 }
 [Fact] public async Task BothIndependentlyOwnedReadyChecksAreRequiredAndNoShowsAwardNothing(){
  using var f=new Fixture();await f.Prepared(3);await f.Command(0,"queue");await f.Command(1,"queue");await f.Service.Refresh(default);var m=f.League.Matches.Single();Assert.Equal(0,f.Engine.Starts);
  await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Command(2,"ready",m.Id));await f.Command(0,"ready",m.Id);Assert.Equal(0,f.Engine.Starts);m.ReadyUntil=DateTimeOffset.UtcNow.AddSeconds(-1);await f.Service.Refresh(default);Assert.Equal("cancelled",m.Status);Assert.All(f.League.Courses,c=>Assert.Equal(5,f.View(f.Players.IndexOf(f.Players.Single(p=>p.Id==c.AccountId))).Course!.Remaining));Assert.Empty(f.League.Trophies);
 }
 [Fact] public async Task ClosestRecordWinsQueuePreferenceAndSelfMatchingIsImpossible(){
  using var f=new Fixture();await f.Prepared(4);foreach(var p in f.Players.Take(4))await f.Command(f.Players.IndexOf(p),"queue");
  var prior=new LeagueMatchRecord{First=f.Players[0].Id,Second=f.Players[3].Id,FirstCourse=f.C(0).Id,SecondCourse=f.C(3).Id,Status="playing",Binding=new(Guid.NewGuid(),"s","n","g","z")};f.League.Matches.Add(prior);f.Service.Accept(f.League,prior,f.Result(prior,prior.First));
  var pair=LeagueService.SelectPair(f.League,f.Players.Select(p=>p.Id).ToArray())!.Value;Assert.Contains(pair.First,new[]{f.C(1).Id,f.C(2).Id});Assert.Contains(pair.Second,new[]{f.C(1).Id,f.C(2).Id});Assert.NotEqual(pair.First,pair.Second);
 }
 [Fact] public async Task StrictQueueWaitsForNewOpponentAndSmallPopulationRematchesRequireAWait(){
  using var f=new Fixture();await f.Prepared(2);var m=await f.Pair(0,1);f.Service.Accept(f.League,m,f.Result(m,m.First));await f.Command(0,"queue");await f.Command(1,"queue");Assert.Null(LeagueService.SelectPair(f.League,f.Players.Select(p=>p.Id).ToArray()));
  f.League.AllowRematches=true;Assert.Null(LeagueService.SelectPair(f.League,f.Players.Select(p=>p.Id).ToArray()));foreach(var c in f.League.Courses)c.QueuedAt=DateTimeOffset.UtcNow.AddSeconds(-31);Assert.NotNull(LeagueService.SelectPair(f.League,f.Players.Select(p=>p.Id).ToArray()));
 }
 [Fact] public async Task FiveDistinctNativeWinsAwardExactlyOnePermanentTrophyAcrossDuplicateAndRestart(){
  using var f=new Fixture();await f.Prepared(6);LeagueMatchRecord? last=null;CompetitionNativeResult? result=null;
  for(var i=1;i<=5;i++){last=await f.Pair(0,i);result=f.Result(last,f.Players[0].Id);f.Service.Accept(f.League,last,result);f.State.Save();}
  Assert.Equal("complete",f.C(0).Status);Assert.Equal(0,f.View(0).PreviousCourses.Single().Remaining);Assert.Equal(5,f.View(0).PreviousCourses.Single().Wins);Assert.Single(f.League.Trophies);Assert.Equal(5,f.League.Trophies.Single().ResultKeys.Distinct().Count());
  f.Service.Accept(f.League,last!,result!);Assert.Single(f.League.Trophies);f.State.Save();var reload=new ServiceState(Path.Combine(f.Root,"run-two"),f.Store);Assert.Single(reload.Database.Leagues.Single().Trophies);Assert.Equal(f.Players[0].Id,reload.Database.Leagues.Single().Trophies[0].AccountId);
  var profile=f.Service.Profile(f.Players[0],f.Players[0].Id);Assert.Single(profile.Trophies);Assert.Equal(5,profile.Formats.Single().Wins);Assert.Equal(1,LeagueService.Standings(f.League).First().Trophies);
 }
 [Fact] public async Task ThreeTwoCourseEndsAfterFiveMatchesAndNeverReceivesTrophy(){
  using var f=new Fixture();await f.Prepared(6);for(var i=1;i<=5;i++){var m=await f.Pair(0,i);f.Service.Accept(f.League,m,f.Result(m,i<=3?m.First:m.Second));}
  var c=f.View(0).PreviousCourses.Single();Assert.Equal("complete",c.Status);Assert.Equal(3,c.Wins);Assert.Equal(2,c.Losses);Assert.Equal(0,c.Remaining);Assert.False(c.TrophyEligible);Assert.Empty(f.League.Trophies);Assert.False((await f.Command(0,"queue")).Accepted);
 }
 [Fact] public async Task RepeatedOpponentFiveZeroIsACompleteCourseButCannotEarnTrophy(){
  using var f=new Fixture();await f.Prepared(2);f.League.AllowRematches=true;
  for(var i=0;i<5;i++){var m=await f.Pair(0,1,rematch:true);f.Service.Accept(f.League,m,f.Result(m,m.First));}
  Assert.All(f.League.Courses,c=>Assert.Equal("complete",c.Status));Assert.Equal(5,f.View(0).PreviousCourses.Single().Wins);Assert.Empty(f.League.Trophies);Assert.False(f.View(0).PreviousCourses.Single().TrophyEligible);
 }
 [Fact] public async Task DisconnectUnknownStartAndGenerationLossNeverCountAsResult(){
  using var f=new Fixture();await f.Prepared(2);var m=await f.Pair(0,1);f.Engine.Progress=new("review",null,"Lost engine");await f.Service.Refresh(default);Assert.Equal("review",m.Status);Assert.All(f.View(0).Course!.Slots,s=>Assert.Null(s.MatchId));Assert.Empty(f.League.Trophies);
  f.State.Save();var reload=new ServiceState(Path.Combine(f.Root,"run-two"),f.Store);var e=reload.Database.Leagues.Single();Assert.All(e.Courses,c=>{Assert.Equal("active",c.Status);Assert.Null(c.QueueExpiresUtc);});Assert.Equal("review",e.Matches.Single().Status);Assert.Null(e.Matches.Single().Result);
 }
 [Fact] public async Task CrossCompetitionDuplicateWrongScoresAndFinalizedCourseResultsAreRejected(){
  using var f=new Fixture();await f.Prepared(2);var m=await f.Pair(0,1);var r=f.Result(m,m.First);Assert.Throws<InvalidDataException>(()=>f.Service.Accept(f.League,m,r with{Winner=m.Second}));Assert.Throws<InvalidDataException>(()=>f.Service.Accept(f.League,m,r with{FirstWins=1}));Assert.Throws<InvalidDataException>(()=>f.Service.Accept(f.League,m,r with{First=Guid.NewGuid()}));
  var other=new CompetitionRecord();other.Results.Add(new(r));f.State.Database.Competitions.Add(other);Assert.Throws<InvalidDataException>(()=>f.Service.Accept(f.League,m,r));f.State.Database.Competitions.Clear();f.C(0).Status="dropped";Assert.Throws<InvalidDataException>(()=>f.Service.Accept(f.League,m,r));Assert.Null(m.Result);
 }
 [Fact] public async Task AuditedCorrectionRetainsNativeEvidenceAndRevokesTrophyWithoutInventingReplacement(){
  using var f=new Fixture();await f.Prepared(6);for(var i=1;i<=5;i++){var m=await f.Pair(0,i);f.Service.Accept(f.League,m,f.Result(m,m.First));}var old=f.League.Matches[0];
  Assert.False((await f.Command(0,"void-match",old.Id,"correction",false)).Accepted);Assert.True((await f.Command(0,"void-match",old.Id,"Documented review",true)).Accepted);Assert.Equal("void",old.Status);Assert.NotNull(old.Result);Assert.Equal("corrected",f.C(0).Status);Assert.NotNull(f.League.Trophies.Single().RevokedAt);Assert.Equal(0,LeagueService.Standings(f.League).First().Trophies);Assert.Contains(f.League.Audit,a=>a.Operation=="trophy-revoked");Assert.True(CompetitionResultAuthority.Claimed(f.State.Database,old.Result!.Key));
 }
 [Fact] public async Task ProfilePrivacyHidesDetailsButNotRequiredMemberStandings(){
  using var f=new Fixture();await f.Prepared(2);await f.Service.SaveProfile(f.Players[0],new(Guid.NewGuid(),1,"private",["Modern"]),default);var p=f.Service.Profile(f.Players[1],f.Players[0].Id);Assert.False(p.DetailsVisible);Assert.Empty(p.Courses);Assert.Empty(p.PreferredFormats);Assert.Empty(p.RecentMatches);Assert.Equal(2,f.View(1).Standings.Length);Assert.Throws<UnauthorizedAccessException>(()=>f.Service.Profile(f.Players[2],f.Players[0].Id));Assert.True(f.Service.Profile(f.Players[0],f.Players[0].Id).DetailsVisible);
 }
 [Fact] public async Task SeasonEndRetainsHistoryAndExpiresUnplayedCoursesWithoutWins(){
  using var f=new Fixture();await f.Prepared(2);await f.Command(0,"queue");await f.Command(0,"close-registration");await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Join(2));Assert.True((await f.Command(0,"end-season",reason:"Season complete",confirmed:true)).Accepted);Assert.Equal("ended",f.League.Status);Assert.All(f.League.Courses,c=>Assert.Equal("expired",c.Status));Assert.Empty(f.League.Trophies);Assert.False((await f.Command(0,"queue")).Accepted);Assert.All(f.View(0).PreviousCourses.Single().Slots,s=>Assert.Null(s.MatchId));
 }
 [Fact] public async Task ReplacedSessionQueuedMutationIsDeniedBeforeCreatingReceipt(){
  using var f=new Fixture();await f.Create();f.Players[0].AccountSessionId=Guid.NewGuid();await f.State.Mutations.WaitAsync();var before=f.State.Database.LeagueReceipts.Count;var task=f.Command(0,"register");f.Players[0].AccountSessionId=Guid.NewGuid();f.State.Mutations.Release();await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>task);Assert.Equal(before,f.State.Database.LeagueReceipts.Count);
 }
 private sealed class Fixture:IDisposable{
  public string Root=Path.Combine(Path.GetTempPath(),"mtgonext-m40-"+Guid.NewGuid().ToString("N"));public string Run=>Path.Combine(Root,"run-one");public string Store=>Path.Combine(Root,"accounts");public ServiceState State;public FakeEngine Engine=new();public LeagueService Service;public List<PlayerLease> Players=[];public LeagueRecord League=>State.Database.Leagues.Single();
  public Fixture(){State=new(Run,Store);Service=new(State,Engine);for(var i=0;i<7;i++){var id=Guid.NewGuid();var name="Player "+i;State.Database.Accounts.Add(new(){Id=id,UserName="p"+i,NormalizedUserName="P"+i,DisplayName=name});var p=new PlayerLease{Id=id,AccountId=id,DisplayName=name,ExpiresUtc=DateTimeOffset.UtcNow.AddHours(2)};State.Database.Players.Add(p);Players.Add(p);}}
  public Task<LeagueResponse> Create()=>Service.Create(Players[0],new(Guid.NewGuid(),1,"Private Modern","Modern","Winter",DateTimeOffset.UtcNow.AddDays(-1),DateTimeOffset.UtcNow.AddDays(6),DateTimeOffset.UtcNow.AddHours(-1),DateTimeOffset.UtcNow.AddDays(7)),default);
  public Task<LeagueResponse> Join(int i)=>Service.Join(Players[i],new(Guid.NewGuid(),1,League.Invite),default);
  public LeagueView View(int i)=>Service.Get(Players[i],League.Id);public LeagueCourseRecord C(int i)=>League.Courses.Single(c=>c.AccountId==Players[i].Id);
  public Task<LeagueResponse> Course(int i)=>Service.StartCourse(Players[i],new(Guid.NewGuid(),1,League.Id,League.Revision,new(Guid.NewGuid(),2,[new("Island","M10","234",60,false)])),default);
  public Task<LeagueResponse> Command(int i,string op,Guid? subject=null,string reason="",bool confirmed=false)=>Service.Control(Players[i],new(Guid.NewGuid(),1,League.Id,League.Revision,op,subject,reason,confirmed),default);
  public async Task Prepared(int n){await Create();for(var i=0;i<n;i++){await Join(i);await Course(i);}}
  public async Task<LeagueMatchRecord> Pair(int a,int b,bool rematch=false){await Command(a,"queue");await Command(b,"queue");if(rematch){C(a).QueuedAt=DateTimeOffset.UtcNow.AddSeconds(-31);C(b).QueuedAt=DateTimeOffset.UtcNow.AddSeconds(-31);}await Service.Refresh(default);var m=League.Matches.Last();await Command(a,"ready",m.Id);await Command(b,"ready",m.Id);Assert.Equal("playing",m.Status);return m;}
  public CompetitionNativeResult Result(LeagueMatchRecord m,Guid winner){var b=m.Binding!;return new(Guid.NewGuid().ToString(),b.TableId,b.NativeTableId,b.Generation,b.SessionId,[Guid.NewGuid().ToString(),Guid.NewGuid().ToString()],m.First,m.Second,winner==m.First?2:0,winner==m.Second?2:0,winner,"Unit fake native score");}
  public void Dispose(){if(!Path.GetFullPath(Root).StartsWith(Path.GetFullPath(Path.GetTempPath()),StringComparison.OrdinalIgnoreCase)||!Path.GetFileName(Root).StartsWith("mtgonext-m40-"))throw new IOException();Directory.Delete(Root,true);}
 }
 private sealed class FakeEngine:ICompetitionEngine {
  public bool Valid=true;public int Starts;public CompetitionNativeProgress Progress=new("playing",null);
  public Task<NativeDeckValidation> ValidateAsync(MultiplayerDeck d,string f,CancellationToken ct)=>Task.FromResult(new NativeDeckValidation(Valid,Valid?"":"Native invalid deck"));
  public Task<NativeSwissResult> PairSwissAsync(NativeSwissRequest r,CancellationToken ct)=>throw new NotSupportedException();
  public Task<CompetitionNativeBinding> StartAsync(CompetitionNativeStart r,CancellationToken ct){Starts++;return Task.FromResult(new CompetitionNativeBinding(Guid.NewGuid(),"a-"+Starts,"native-"+Starts,"run-one","b-"+Starts));}
  public Task<CompetitionNativeProgress> ReadAsync(CompetitionNativeBinding b,Guid a,Guid z,int wins,CancellationToken ct)=>Task.FromResult(Progress);
  public Task CloseAsync(CompetitionNativeBinding b,CancellationToken ct)=>Task.CompletedTask;
 }
}
