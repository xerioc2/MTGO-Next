using System.Collections.Immutable;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using MtgoNext.Application;
using MtgoNext.Domain;
using MtgoNext.Multiplayer.Server;
using Xunit;

namespace MtgoNext.Tests;

public sealed class CompetitionTests
{
    [Theory][InlineData("Commander",8)][InlineData("Draft",8)][InlineData("Modern",9)][InlineData("Pauper",16)][InlineData("Pioneer",32)][InlineData("Legacy",64)]
    public async Task UnavailableFormatsAndFutureHostingSizesRemainDisabled(string format,int maximum){using var f=new Fixture();await Assert.ThrowsAsync<ArgumentException>(()=>f.Service.Create(f.Owner,new(Guid.NewGuid(),1,"Unavailable","",format,"elimination",maximum,3,2,false),default));Assert.Empty(f.State.Database.Competitions);Assert.Equal(0,f.Engine.Starts);}
    [Theory][InlineData("Standard")][InlineData("Pioneer")][InlineData("Modern")][InlineData("Legacy")][InlineData("Vintage")][InlineData("Pauper")]
    public async Task ConstructedConfigurationsShareNativeValidationAndStartPipeline(string format){
        using var f=new Fixture();await f.Create("elimination",3,format,8,2);await f.Join();await f.Submit(f.Owner);await f.Submit(f.Second);await f.Command(f.Owner,"check-in");await f.Command(f.Second,"check-in");await f.Command(f.Owner,"start");
        Assert.Equal(format,f.Engine.LastFormat);Assert.Equal(2,f.Engine.LastWinsNeeded);Assert.Equal(8,f.Service.Directory(f.Owner).MaximumPlayers);Assert.Equal(ConstructedFormats.HeadsUp,f.Service.Directory(f.Owner).Formats);Assert.Single(f.Event.Pairings);
    }
    [Theory][InlineData(2)][InlineData(3)][InlineData(5)][InlineData(7)][InlineData(8)][InlineData(16)][InlineData(32)][InlineData(64)]
    public void SeededBracketsPartitionEntrantsAndAdvanceWithoutLocalGameOutcomes(int count){
        var ids=Enumerable.Range(1,count).Select(_=>Guid.NewGuid()).ToArray();var pairs=CompetitionBracket.Seed(ids);var rounds=CompetitionBracket.Rounds(count);
        Assert.Equal((1<<rounds)/2,pairs.Length);Assert.Equal((1<<rounds)-count,pairs.Count(p=>p.Second is null));Assert.Equal(count,pairs.SelectMany(p=>p.Second is { } b?new[]{p.First,b}:new[]{p.First}).Distinct().Count());
        if(count==8)Assert.Equal(new[]{ids[0],ids[7],ids[3],ids[4],ids[1],ids[6],ids[2],ids[5]},pairs.SelectMany(p=>new[]{p.First,p.Second!.Value}));
        // Deterministic scheduling fixture only. These selections are not claimed native results.
        while(pairs.Length>1)pairs=CompetitionBracket.Advance(pairs.Select(p=>p.First).ToArray(),pairs.Length);Assert.Single(pairs);
    }
    [Fact] public void MissingDuplicatedOrOversizedAdvancementFailsClosed(){
        var id=Guid.NewGuid();Assert.Throws<ArgumentException>(()=>CompetitionBracket.Seed(new[]{id,id}));Assert.Throws<ArgumentOutOfRangeException>(()=>CompetitionBracket.Rounds(65));Assert.Throws<InvalidDataException>(()=>CompetitionBracket.Advance(new[]{id,id},2));Assert.Throws<InvalidDataException>(()=>CompetitionBracket.Advance(new[]{id},2));
    }
    [Theory][InlineData("swiss")][InlineData("elimination")]
    public async Task EightEntrantsRegisterLockCheckInAndProgressThroughDeterministicEngineFixtures(string structure){
        using var f=new Fixture();await f.Create(structure,3,"Pauper",8,2);await f.Join();for(var i=2;i<8;i++)Assert.True((await f.Service.Join(f.Add("Entrant"+i),new(Guid.NewGuid(),1,f.Event.Invite),default)).Accepted);
        Assert.False((await f.Service.Join(f.Add("Ninth"),new(Guid.NewGuid(),1,f.Event.Invite),default)).Accepted);
        foreach(var e in f.Event.Entries.ToArray()){var p=f.State.Database.Players.Single(p=>p.Id==e.AccountId);await f.Submit(p);await f.Command(p,"check-in");}
        await f.Command(f.Owner,"start");Assert.Equal(4,f.Engine.Starts);Assert.All(f.Event.Pairings,p=>Assert.Equal("playing",p.Status));
        for(var round=1;round<=3;round++){
            var current=f.Event.Pairings.Where(p=>p.Round==round&&!p.Bye).ToArray();foreach(var pair in current)f.Engine.Complete(pair,pair.First,pair.Second!.Value,2);await f.Service.Refresh(default);
            if(round<3){Assert.Equal("between-rounds",f.Event.Status);if(structure=="elimination")foreach(var loser in current.Select(p=>p.Second!.Value))f.State.Database.Players.Single(p=>p.Id==loser).ExpiresUtc=DateTimeOffset.MinValue;await f.Command(f.Owner,"next-round");}
        }
        Assert.Equal("complete",f.Event.Status);Assert.NotNull(f.Event.Winner);Assert.Equal(structure=="swiss"?12:7,f.Event.Results.Count);Assert.Equal(f.Event.Results.Count,f.Event.Results.Select(r=>r.Native.Key).Distinct().Count());Assert.Equal(structure=="swiss"?3:0,f.Engine.PairCalls);
        if(structure=="swiss"){Assert.Equal(new[]{0,1,2},f.Engine.PairHistoryCounts);Assert.All(f.Engine.PairSizes,n=>Assert.Equal(8,n));}
        Assert.False((await f.Command(f.Owner,"remove",f.Owner.Id,"late history edit")).Accepted);
    }
    [Fact] public async Task NoShowRemovalFreesRegistrationButAdvancingDropNeverAwardsAReplacement(){
        using var f=new Fixture();await f.Create("elimination",2,"Modern",2);await f.Join();Assert.True((await f.Command(f.Owner,"remove",f.Second.Id,"Confirmed pre-round no-show")).Accepted);Assert.True((await f.Service.Join(f.Outside,new(Guid.NewGuid(),1,f.Event.Invite),default)).Accepted);
        var third=f.Add("Third");f.Event.MaximumPlayers=3;await f.Service.Join(third,new(Guid.NewGuid(),1,f.Event.Invite),default);
        foreach(var entry in f.Event.Entries){var p=f.State.Database.Players.Single(x=>x.Id==entry.AccountId);await f.Submit(p);await f.Command(p,"check-in");}await f.Command(f.Owner,"start");var bye=f.Event.Pairings.Single(p=>p.Bye);var match=f.Event.Pairings.Single(p=>!p.Bye);f.Engine.Complete(match,match.First,match.Second!.Value);await f.Service.Refresh(default);
        await f.Command(f.State.Database.Players.Single(x=>x.Id==bye.First),"drop");await Assert.ThrowsAsync<InvalidOperationException>(()=>f.Command(f.Owner,"next-round"));Assert.Null(f.Event.Winner);Assert.Single(f.Event.Results);Assert.DoesNotContain(f.Event.Pairings,p=>p.Round==2);
    }
    [Fact] public void ActiveWatchersTakePrecedenceOverCompletedEventHistoryWithinTheBound(){
        var database=new ServiceDatabase{Generation="current"};var e=new CompetitionRecord{CurrentRound=1};database.Competitions.Add(e);
        for(var i=0;i<7;i++)e.Pairings.Add(new(){Round=1,Status=i<5?"complete":"playing",Binding=new(Guid.NewGuid(),"s","table","current","other")});
        e.Pairings.Add(new(){Round=1,Status="playing",Binding=new(Guid.NewGuid(),"s","old-table","expired","other")});
        var selected=CompetitionSpectators.TrackedMatches(database);Assert.Equal(4,selected.Length);Assert.All(e.Pairings.Where(p=>p.Status=="playing"&&p.Binding!.Generation=="current"),p=>Assert.Contains(selected,s=>s.PairId==p.Id));Assert.DoesNotContain(selected,s=>s.Binding.Generation!="current");
    }
    [Fact] public async Task QueuedReadCannotOutliveItsAuthenticatedAccountSession(){
        using var f=new Fixture();await f.Create();var sid=Guid.NewGuid();f.Owner.AccountSessionId=sid;using var revoked=new CancellationTokenSource();var c=new DefaultHttpContext();c.Items["player"]=f.Owner;c.Items["accountSession"]=sid;c.Items["revocation"]=revoked.Token;
        await f.State.Mutations.WaitAsync();var called=false;var waiting=CompetitionRequests.Run(c,f.State,true,(_,_)=>{called=true;return Task.FromResult(1);});f.Owner.AccountSessionId=Guid.NewGuid();revoked.Cancel();f.State.Mutations.Release();await Assert.ThrowsAnyAsync<OperationCanceledException>(()=>waiting);Assert.False(called);
        c.Items["revocation"]=CancellationToken.None;await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>CompetitionRequests.Run(c,f.State,true,(_,_)=>Task.FromResult(1)));
    }
    [Fact] public async Task InvitationsRolesAndDeckListsStayAccountScoped(){
        using var f=new Fixture();var e=await f.Create();Assert.Empty(f.Service.Directory(f.Outside).Events);Assert.Throws<UnauthorizedAccessException>(()=>f.Service.Get(f.Outside,e.Id));
        Assert.True((await f.Service.Join(f.Second,new(Guid.NewGuid(),1,e.Invitation!),default)).Accepted);
        var deck=new MultiplayerDeck(Guid.NewGuid(),8,[new("Private Card Sentinel","M10","1",60,false)]);
        Assert.True((await f.Service.Deck(f.Owner,new(Guid.NewGuid(),1,e.Id,f.Event.Revision,deck),default)).Accepted);
        var other=f.Service.Get(f.Second,e.Id);var json=JsonSerializer.Serialize(other,ServiceState.Json);Assert.DoesNotContain("Private Card Sentinel",json);Assert.DoesNotContain(deck.Id.ToString(),json);Assert.Null(other.Invitation);Assert.Null(other.Entries.Single(x=>!x.You).OwnDeckRevision);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Command(f.Second,"start"));
        var guest=new PlayerLease();Assert.Throws<UnauthorizedAccessException>(()=>f.Service.Directory(guest));
        f.Event.InviteExpiresUtc=DateTimeOffset.UtcNow.AddSeconds(-1);await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>f.Service.Join(f.Outside,new(Guid.NewGuid(),1,e.Invitation!),default));
    }
    [Fact] public async Task LockedDeckRevisionCannotBeReplacedAndNativeErrorsRemainPrivate(){
        using var f=new Fixture();await f.Create();await f.Join();await f.Submit(f.Owner);await f.Command(f.Owner,"check-in");var before=f.Event.Entries.First().Deck;
        Assert.False((await f.Submit(f.Owner)).Accepted);Assert.Same(before,f.Event.Entries.First().Deck);await f.Command(f.Owner,"uncheck");f.Engine.Valid=false;
        Assert.False((await f.Submit(f.Owner)).Accepted);Assert.Contains("native rejection",f.Service.Get(f.Owner,f.Event.Id).Entries.First().OwnDeckError);Assert.Null(f.Service.Get(f.Second,f.Event.Id).Entries.First().OwnDeckError);
    }
    [Fact] public async Task RegistrationAndCheckInGateStartingAndCommandsAreIdempotentAfterReload(){
        using var f=new Fixture();var create=new CompetitionCreate(Guid.NewGuid(),1,"Weekly","","Modern","swiss",4,2,1,false);var first=await f.Service.Create(f.Owner,create,default);Assert.True((await f.Service.Create(f.Owner,create,default)).Accepted);Assert.Single(f.State.Database.Competitions);
        Assert.False((await f.Service.Create(f.Owner,create with{Name="Changed"},default)).Accepted);
        await Assert.ThrowsAsync<InvalidOperationException>(()=>f.Command(f.Owner,"start"));Assert.Equal(0,f.Engine.Starts);
        await f.Command(f.Owner,"register");await f.Join();await f.Submit(f.Owner);await f.Submit(f.Second);await f.Command(f.Owner,"check-in");await f.Command(f.Owner,"close-registration");Assert.True((await f.Command(f.Second,"check-in")).Accepted);
        var start=new CompetitionCommand(Guid.NewGuid(),1,f.Event.Id,f.Event.Revision,"start");Assert.True((await f.Service.Control(f.Owner,start,default)).Accepted);Assert.Equal(1,f.Engine.Starts);
        var same=new ServiceState(f.Run,f.Store);var service=new CompetitionService(same,f.Engine);Assert.True((await service.Control(same.Database.Players.First(),start,default)).Accepted);Assert.Equal(1,f.Engine.Starts);Assert.Equal(first.Event!.Id,service.Get(same.Database.Players.First(),first.Event.Id).Id);
        Assert.False((await f.Service.Control(f.Owner,start with{Id=Guid.NewGuid()},default)).Accepted);Assert.Equal(1,f.Engine.Starts);
    }
    [Fact] public async Task SwissStandingsAndCompletionUseOneBoundNativeResultExactlyOnce(){
        using var f=new Fixture();await f.Prepared("swiss",1);await f.Command(f.Owner,"start");var pair=f.Event.Pairings.Single();f.Engine.Complete(pair,f.Owner.Id,f.Second.Id);
        await f.Service.Refresh(default);await f.Service.Refresh(default);Assert.Single(f.Event.Results);Assert.Equal("complete",f.Event.Status);Assert.Equal(f.Owner.Id,f.Event.Winner);var rows=CompetitionService.Standings(f.Event);Assert.Equal(3,rows[0].Points);Assert.Equal(1,rows[0].GameWins);Assert.Equal(1,rows[1].Losses);
        var result=f.Event.Results.Single().Native;CompetitionService.Accept(f.Event,pair,result);Assert.Single(f.Event.Results);
        var forged=new CompetitionPairRecord{First=f.Owner.Id,Second=f.Second.Id,Status="playing",Binding=pair.Binding};Assert.Throws<InvalidDataException>(()=>CompetitionService.Accept(f.Event,forged,result));
    }
    [Fact] public async Task DisconnectOrFailedStartCannotAwardOrAdvance(){
        using var f=new Fixture();await f.Prepared();await f.Command(f.Owner,"start");await f.Service.Refresh(default);Assert.Empty(f.Event.Results);Assert.Null(f.Event.Winner);Assert.Equal("playing",f.Event.Status);Assert.False((await f.Command(f.Owner,"next-round")).Accepted);
        f.Engine.ReadError=true;await f.Service.Refresh(default);Assert.Equal("review",f.Event.Pairings.Single().Status);Assert.Empty(f.Event.Results);
        using var failure=new Fixture();await failure.Prepared();failure.Engine.FailStart=true;await failure.Command(failure.Owner,"start");Assert.Equal("review",failure.Event.Pairings.Single().Status);Assert.Null(failure.Event.Winner);
    }
    [Fact] public async Task NewGenerationKeepsEntriesDecksAndHistoryButPausesInterruptedGames(){
        using var f=new Fixture();await f.Prepared();await f.Command(f.Owner,"start");var locked=f.Event.Entries.First().Deck!.Id;
        var next=new ServiceState(Path.Combine(f.Root,"run-two"),f.Store);var e=next.Database.Competitions.Single();Assert.Equal("paused",e.Status);Assert.Equal("review",e.Pairings.Single().Status);Assert.Null(e.Winner);Assert.Empty(e.Results);Assert.Equal(locked,e.Entries.First().Deck!.Id);Assert.Equal(2,e.Entries.Count);
    }
    [Fact] public async Task EliminationAdvancesOnlyVerifiedWinnersAndPublishesByes(){
        using var f=new Fixture();await f.Prepared("elimination");var third=f.Add("Third");await f.Service.Join(third,new(Guid.NewGuid(),1,f.Event.Invite),default);await f.Submit(third);await f.Command(third,"check-in");await f.Command(f.Owner,"start");
        Assert.Equal(2,f.Event.Pairings.Count);var bye=f.Event.Pairings.Single(p=>p.Bye);Assert.Equal(f.Owner.Id,bye.Winner);var game=f.Event.Pairings.Single(p=>!p.Bye);f.Engine.Complete(game,game.First,game.Second!.Value);await f.Service.Refresh(default);Assert.Equal("between-rounds",f.Event.Status);
        await f.Command(f.Owner,"next-round");var final=f.Event.Pairings.Single(p=>p.Round==2);Assert.Equal(bye.Winner,final.First);Assert.Equal(game.First,final.Second);Assert.Null(final.Winner);Assert.Equal(0,f.Engine.PairCalls);
    }
    [Fact] public async Task OrganizerCorrectionVoidsHistoryAndRequiresReplacementNativeMatch(){
        using var f=new Fixture();await f.Prepared();await f.Command(f.Owner,"start");var old=f.Event.Pairings.Single();f.Engine.Complete(old,old.First,old.Second!.Value);await f.Service.Refresh(default);Assert.Equal("between-rounds",f.Event.Status);
        Assert.False((await f.Command(f.Owner,"void-replace",old.Id,"wrong table",false)).Accepted);Assert.True((await f.Command(f.Owner,"void-replace",old.Id,"paired table correction",true)).Accepted);Assert.Equal("void",old.Status);Assert.True(f.Event.Results.Single().Voided);Assert.Equal(2,f.Engine.Starts);Assert.All(CompetitionService.Standings(f.Event),s=>Assert.Equal(0,s.Points));Assert.Contains(f.Event.Audit,a=>a.Operation=="result-voided"&&a.Reason=="paired table correction");
    }
    [Fact] public async Task SpectatorRevocationRemovesServerAccessAndNeverGrantsTableMembership(){
        using var f=new Fixture();await f.Prepared();await f.Command(f.Owner,"start");var pair=f.Event.Pairings.Single();using var peers=new NativePeers(f.State,"unused");using var watcher=new CompetitionSpectators(f.State,peers,"unused");
        Assert.Throws<UnauthorizedAccessException>(()=>watcher.View(f.Outside,f.Event.Id,pair.Id));await f.Command(f.Owner,"grant-broadcaster",null,f.Outside.DisplayName);Assert.True(watcher.View(f.Outside,f.Event.Id,pair.Id).Broadcaster);Assert.Null(watcher.View(f.Outside,f.Event.Id,pair.Id).Frame);Assert.Null(f.Outside.TableId);Assert.DoesNotContain(f.Event.Entries,e=>e.AccountId==f.Outside.Id);
        await f.Command(f.Owner,"revoke-viewer",f.Outside.Id);Assert.Throws<UnauthorizedAccessException>(()=>watcher.View(f.Outside,f.Event.Id,pair.Id));Assert.Empty(f.Service.Directory(f.Outside).Events);
    }
    [Fact] public void NativeNormalizationRejectsMismatchedSessionsScoresAndPlayerIdentities(){
        var a=Guid.NewGuid();var b=Guid.NewGuid();var binding=new CompetitionNativeBinding(Guid.NewGuid(),"first-session","native-table","generation","second-session");var first=Match("first-session");var second=Match("second-session");
        Assert.Equal(a,NativeCompetitionEngine.Normalize(binding,a,b,1,first,second,"native-a","native-b").Result!.Winner);
        Assert.Null(NativeCompetitionEngine.Normalize(binding,a,b,1,first,second with{SessionId="forged"},"native-a","native-b").Result);
        Assert.Null(NativeCompetitionEngine.Normalize(binding,a,b,1,first,second with{Scores=[new("native-a","A",0),new("native-b","B",1)]},"native-a","native-b").Result);
        Assert.Null(NativeCompetitionEngine.Normalize(binding,a,b,2,first,second,"native-a","native-b").Result);
        Assert.Null(NativeCompetitionEngine.Normalize(binding,a,b,1,first,second,"native-b","native-b").Result);
    }
    [Fact] public void BestOfThreeRequiresBothNativePeersAndTheCompleteSameGameLineage(){
        var a=Guid.NewGuid();var b=Guid.NewGuid();var binding=new CompetitionNativeBinding(Guid.NewGuid(),"first-session","native-table","generation","second-session");
        var first=Match("first-session") with{GameNumber=3,GameIds=["one","two","three"],Scores=[new("native-a","A",2),new("native-b","B",1)]};var second=first with{SessionId="second-session"};
        var complete=NativeCompetitionEngine.Normalize(binding,a,b,2,first,second,"native-a","native-b");Assert.Equal("complete",complete.Status);Assert.Equal(3,complete.Result!.GameIds.Length);Assert.Equal(2,complete.Result.FirstWins);Assert.Equal(1,complete.Result.SecondWins);
        Assert.Null(NativeCompetitionEngine.Normalize(binding,a,b,2,first,second with{GameIds=["one","three"]},"native-a","native-b").Result);
        Assert.Null(NativeCompetitionEngine.Normalize(binding,a,b,2,first with{Status="sideboarding"},second,"native-a","native-b").Result);
        var draw=first with{Scores=[new("native-a","A",1),new("native-b","B",1)]};Assert.Equal("review",NativeCompetitionEngine.Normalize(binding,a,b,2,draw,draw with{SessionId="second-session"},"native-a","native-b").Status);
    }
    [Fact] public async Task BestOfThreeLiveScoresCannotAdvanceTheEliminationBracket(){
        using var f=new Fixture();await f.Prepared("elimination");f.Event.WinsNeeded=2;
        foreach(var name in new[]{"Third","Fourth"}){var player=f.Add(name);await f.Service.Join(player,new(Guid.NewGuid(),1,f.Event.Invite),default);await f.Submit(player);await f.Command(player,"check-in");}
        await f.Command(f.Owner,"start");var semis=f.Event.Pairings.ToArray();f.Engine.Progress[semis[0].Binding!.TableId]=new("playing",null,null,1,1,3,"playing");await f.Service.Refresh(default);Assert.Empty(f.Event.Results);Assert.Equal("playing",f.Event.Status);Assert.False((await f.Command(f.Owner,"next-round")).Accepted);
        foreach(var pair in semis){var binding=pair.Binding!;f.Engine.Progress[binding.TableId]=new("complete",new(Guid.NewGuid().ToString(),binding.TableId,binding.NativeTableId,binding.Generation,binding.SessionId,[Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),Guid.NewGuid().ToString()],pair.First,pair.Second!.Value,2,1,pair.First,"Unit fake 2-1 result"));}
        await f.Service.Refresh(default);Assert.Equal("between-rounds",f.Event.Status);Assert.Equal(2,f.Event.Results.Count);await f.Command(f.Owner,"next-round");var final=f.Event.Pairings.Single(p=>p.Round==2);Assert.Equal(semis[0].First,final.First);Assert.Equal(semis[1].First,final.Second);Assert.Null(final.Winner);Assert.Equal(3,f.Engine.Starts);
    }
    [Fact] public async Task BestOfThreeSwissStandingsUseOneAcceptedMatchAndItsNativeGameScore(){
        using var f=new Fixture();await f.Prepared();f.Event.WinsNeeded=2;await f.Command(f.Owner,"start");var pair=f.Event.Pairings.Single();var binding=pair.Binding!;
        f.Engine.Progress[binding.TableId]=new("complete",new(Guid.NewGuid().ToString(),binding.TableId,binding.NativeTableId,binding.Generation,binding.SessionId,["unit-game-one","unit-game-two","unit-game-three"],pair.First,pair.Second!.Value,2,1,pair.First,"Unit fake structured best-of-three result"));
        await f.Service.Refresh(default);await f.Service.Refresh(default);
        Assert.Single(f.Event.Results);Assert.Equal("between-rounds",f.Event.Status);var rows=CompetitionService.Standings(f.Event);var winner=rows.Single(r=>r.AccountId==pair.First);var loser=rows.Single(r=>r.AccountId==pair.Second);
        Assert.Equal(3,winner.Points);Assert.Equal(1,winner.Wins);Assert.Equal(2,winner.GameWins);Assert.Equal(1,winner.GameLosses);Assert.Equal(0,loser.Points);Assert.Equal(1,loser.Losses);Assert.Equal(1,loser.GameWins);Assert.Equal(2,loser.GameLosses);
    }
    [Fact] public void PublicFramesRejectPlayerContextPrivateZonesAndHiddenMetadataAndDelayNeverReleasesEarly(){
        var game=Guid.NewGuid();var snapshot=JsonSerializer.Deserialize<GameSnapshot>(JsonSerializer.Serialize(new{gameId=game.ToString(),sequence=1,scenario="public",turn=1,phase="MAIN",activePlayer="a",connection="connected",players=Array.Empty<object>(),cards=Array.Empty<object>(),zones=Array.Empty<object>(),stack=Array.Empty<object>(),actions=Array.Empty<object>(),log=Array.Empty<object>()}),ServiceState.Json)!;var frame=new NativePublicFrame(snapshot,[]);
        Assert.True(CompetitionSpectators.Safe(frame,game));var secret=new Card("hidden","Secret name","a","a","hand",true,false);Assert.False(CompetitionSpectators.Safe(frame with{Snapshot=snapshot with{Cards=[secret]}},game));Assert.False(CompetitionSpectators.Safe(frame with{Snapshot=snapshot with{Cards=[secret with{Zone="battlefield",Visible=false}]}},game));
        var buffer=new PublicDelayBuffer();buffer.Add(frame);Assert.Null(buffer.Release(5));Assert.NotNull(buffer.Release(0));var at=buffer.Release(0)!.CapturedAt;buffer.Add(frame);Assert.Equal(at,buffer.Release(0)!.CapturedAt);buffer.Add(frame with{Snapshot=snapshot with{GameId=Guid.NewGuid().ToString()}});Assert.Null(buffer.Release(5));
    }
    private static MatchInfo Match(string session)=>new(true,session,1,"finished",["Modern"],[],"native-table",1,["game-one"],"Native result",null,null,1,null,[new("native-a","A",1),new("native-b","B",0)],[],[]);
    private sealed class Fixture:IDisposable{
        public string Root {get;}=Path.Combine(Path.GetTempPath(),"mtgonext-m39-"+Guid.NewGuid().ToString("N"));public string Run=>Path.Combine(Root,"run-one");public string Store=>Path.Combine(Root,"accounts");public ServiceState State{get;}public FakeEngine Engine{get;}=new();public CompetitionService Service{get;}public PlayerLease Owner{get;}public PlayerLease Second{get;}public PlayerLease Outside{get;}public CompetitionRecord Event=>State.Database.Competitions.Single();
        public Fixture(){State=new(Run,Store);Owner=Add("Owner");Second=Add("Second");Outside=Add("Outside");Service=new(State,Engine);}
        public PlayerLease Add(string name){var id=Guid.NewGuid();State.Database.Accounts.Add(new(){Id=id,UserName=name,NormalizedUserName=name.ToUpperInvariant(),DisplayName=name});var p=new PlayerLease{Id=id,AccountId=id,DisplayName=name,ExpiresUtc=DateTimeOffset.UtcNow.AddHours(1)};State.Database.Players.Add(p);return p;}
        public async Task<CompetitionView> Create(string structure="swiss",int rounds=2,string format="Modern",int maximum=4,int wins=1){var r=await Service.Create(Owner,new(Guid.NewGuid(),1,"Weekly","",format,structure,maximum,rounds,wins,false),default);await Command(Owner,"register");return Service.Get(Owner,r.Event!.Id);}
        public Task<CompetitionResponse> Join()=>Service.Join(Second,new(Guid.NewGuid(),1,Event.Invite),default);
        public Task<CompetitionResponse> Submit(PlayerLease p)=>Service.Deck(p,new(Guid.NewGuid(),1,Event.Id,Event.Revision,new(Guid.NewGuid(),1,[new("Island","M10","234",60,false)])),default);
        public Task<CompetitionResponse> Command(PlayerLease p,string op,Guid? subject=null,string reason="",bool confirmed=false)=>Service.Control(p,new(Guid.NewGuid(),1,Event.Id,Event.Revision,op,subject,reason,confirmed),default);
        public async Task Prepared(string structure="swiss",int rounds=2){await Create(structure,rounds);await Join();await Submit(Owner);await Submit(Second);await Command(Owner,"check-in");await Command(Second,"check-in");}
        public void Dispose(){var root=Path.GetFullPath(Root);if(!root.StartsWith(Path.GetFullPath(Path.GetTempPath()),StringComparison.OrdinalIgnoreCase)||!Path.GetFileName(root).StartsWith("mtgonext-m39-"))throw new IOException();Directory.Delete(root,true);}
    }
    private sealed class FakeEngine:ICompetitionEngine{
        public bool Valid=true,FailStart,ReadError;public int Starts,PairCalls,LastWinsNeeded;public string? LastFormat;public List<int> PairSizes=[],PairHistoryCounts=[];public Dictionary<Guid,CompetitionNativeProgress> Progress=[];
        public Task<NativeDeckValidation> ValidateAsync(MultiplayerDeck d,string f,CancellationToken ct){LastFormat=f;return Task.FromResult(new NativeDeckValidation(Valid,Valid?"":"native rejection"));}
        public Task<NativeSwissResult> PairSwissAsync(NativeSwissRequest r,CancellationToken ct){PairCalls++;PairSizes.Add(r.Players.Length);PairHistoryCounts.Add(r.History.Length);return Task.FromResult(new NativeSwissResult(r.Players.Chunk(2).Where(c=>c.Length==2).Select(c=>c.Select(x=>x.Id).ToArray()).ToArray(),r.Players.Length%2==1?[r.Players.Last().Id]:[],"unit scheduling fixture; not native pairing evidence"));}
        public Task<CompetitionNativeBinding> StartAsync(CompetitionNativeStart r,CancellationToken ct){Starts++;LastFormat=r.Format;LastWinsNeeded=r.WinsNeeded;if(FailStart)throw new IOException();return Task.FromResult(new CompetitionNativeBinding(r.PairingId,"session","native-table","generation","second"));}
        public Task<CompetitionNativeProgress> ReadAsync(CompetitionNativeBinding b,Guid a,Guid z,int wins,CancellationToken ct)=>Task.FromResult(ReadError?new("review",null,"native unavailable"):Progress.GetValueOrDefault(b.TableId)??new CompetitionNativeProgress("playing",null));
        public Task CloseAsync(CompetitionNativeBinding b,CancellationToken ct)=>Task.CompletedTask;
        public void Complete(CompetitionPairRecord pair,Guid a,Guid b,int wins=1){var binding=pair.Binding!;Progress[binding.TableId]=new("complete",new(Guid.NewGuid().ToString(),binding.TableId,binding.NativeTableId,binding.Generation,binding.SessionId,[Guid.NewGuid().ToString()],a,b,wins,0,a,"unit fake outcome"));}
    }
}
