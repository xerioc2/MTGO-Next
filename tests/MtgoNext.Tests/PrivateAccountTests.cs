using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using MtgoNext.Domain;
using MtgoNext.Multiplayer.Server;
using Xunit;

namespace MtgoNext.Tests;

public sealed class PrivateAccountTests
{
    [Fact] public async Task IdentityHashesPasswordsNormalizesNamesAndPersistsLockout() {
        using var f=new Fixture();using var services=Services(f.State);using var scope=services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<PrivateAccount>>();
        var a=new PrivateAccount{Id=Guid.NewGuid(),UserName="Private.Player",DisplayName="Human",LockoutEnabled=true};
        Assert.False((await users.CreateAsync(a,"short")).Succeeded);Assert.Empty(f.State.Database.Accounts);
        Assert.True((await users.CreateAsync(a,"a long private password")).Succeeded);Assert.NotEqual("a long private password",a.PasswordHash);
        Assert.True(await users.CheckPasswordAsync((await users.FindByNameAsync("PRIVATE.PLAYER"))!,"a long private password"));
        Assert.False((await users.CreateAsync(new(){Id=Guid.NewGuid(),UserName="private.player",DisplayName="Other"},"another long password")).Succeeded);
        for(var i=0;i<5;i++)Assert.True((await users.AccessFailedAsync(a)).Succeeded);
        var reopened=new ServiceState(f.Run,f.Store);Assert.NotNull(reopened.Database.Accounts.Single().LockoutEnd);
        using var after=Services(reopened);using var scoped=after.CreateScope();var reloaded=scoped.ServiceProvider.GetRequiredService<UserManager<PrivateAccount>>();Assert.True(await reloaded.IsLockedOutAsync((await reloaded.FindByNameAsync("private.player"))!));
    }
    [Fact] public async Task AccountReplacementRevokesOldSessionWithoutMovingTheNativeSeat() {
        using var f=new Fixture();var a=await Add(f.State,"Owner");var sessions=new AccountSessions(f.State);var first=sessions.Issue(a,false);var p=sessions.Authenticate(first)!;var table=Guid.NewGuid();p.TableId=table;p.Native=new(){SessionId=Guid.NewGuid().ToString()};f.State.Save();var native=p.Native;
        var cancellation=sessions.Revocation(Guid.Parse(first.FindFirstValue("sid")!));Assert.Throws<AccountConflictException>(()=>sessions.Issue(a,false));
        var replacement=sessions.Issue(a,true);Assert.True(cancellation.IsCancellationRequested);Assert.Null(sessions.Authenticate(first));Assert.Same(p,sessions.Authenticate(replacement));Assert.Same(native,p.Native);Assert.Equal(table,p.TableId);
        var forged=new ClaimsPrincipal(new ClaimsIdentity(replacement.Claims.Where(c=>c.Type!="sid").Append(new Claim("sid",Guid.NewGuid().ToString())),AccountSessions.Scheme));Assert.Null(sessions.Authenticate(forged));
        sessions.Revoke(p);Assert.Null(sessions.Authenticate(replacement));
    }
    [Fact] public async Task GatewayReloadRetainsSessionsButNewEngineRetainsOnlyIdentityAndLobbyMetadata() {
        using var f=new Fixture();var a=await Add(f.State,"Owner");var sessions=new AccountSessions(f.State);var principal=sessions.Issue(a,false);var p=sessions.Authenticate(principal)!;
        var waiting=new PrivateTable{Persistent=true,OwnerId=p.Id,Name="Weekly Modern",Status="lobby",Members=[p.Id],Ready=[p.Id]};var playing=new PrivateTable{Persistent=true,OwnerId=p.Id,Name="Lost match",Status="playing",Members=[p.Id],NativeId=Guid.NewGuid().ToString()};
        f.State.Database.Tables.AddRange([waiting,playing]);p.TableId=waiting.Id;p.Native=new(){Token="owned-native-secret"};f.State.Save();
        var same=new ServiceState(f.Run,f.Store);Assert.NotNull(new AccountSessions(same).Authenticate(principal));Assert.Equal("playing",same.Database.Tables[1].Status);
        var next=new ServiceState(Path.Combine(f.Root,"run-next"),f.Store);Assert.Null(new AccountSessions(next).Authenticate(principal));var player=next.Database.Players.Single();Assert.Equal(a.Id,player.Id);Assert.Null(player.Native);Assert.Equal(waiting.Id,player.TableId);Assert.Equal("lobby",next.Database.Tables[0].Status);Assert.Empty(next.Database.Tables[0].Ready);Assert.Equal("lost",next.Database.Tables[1].Status);Assert.Null(next.Database.Tables[1].Result);Assert.Null(next.Database.Tables[1].NativeId);
    }
    [Fact] public async Task MembershipDirectoryAndDeckProjectionArePrivateAndInvitationsExpire() {
        using var f=new Fixture();var a=await Add(f.State,"Owner");var b=await Add(f.State,"Guest");var outsider=await Add(f.State,"Outside");using var peers=new NativePeers(f.State,"unused");var lobbies=new PersistentLobbies(f.State,peers);var p=f.State.Database.Players.Single(p=>p.Id==a.Id);var guest=f.State.Database.Players.Single(p=>p.Id==b.Id);var other=f.State.Database.Players.Single(p=>p.Id==outsider.Id);
        var create=await lobbies.Create(p,new(Guid.NewGuid(),1,"Private weekly table","Modern",2),default);var t=f.State.Database.Tables.Single();Assert.True(create.Accepted);Assert.Empty(f.State.Lobby(other).AccessibleLobbies!);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>lobbies.Open(other,new(Guid.NewGuid(),1,t.Id),default));
        t.InviteExpiresUtc=DateTimeOffset.UtcNow.AddSeconds(-1);await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>lobbies.Join(guest,new(Guid.NewGuid(),1,t.Invite),default));t.InviteExpiresUtc=DateTimeOffset.UtcNow.AddMinutes(10);
        Assert.True((await lobbies.Join(guest,new(Guid.NewGuid(),1,t.Invite),default)).Accepted);
        var deck=new MultiplayerDeck(Guid.NewGuid(),4,[new("Lightning Bolt","M10","146",4,false)]);Assert.True((await lobbies.Deck(p,new(Guid.NewGuid(),1,t.Id,t.Revision,deck),default)).Accepted);
        var publicJson=JsonSerializer.Serialize(f.State.Lobby(guest),ServiceState.Json);Assert.DoesNotContain("Lightning Bolt",publicJson);Assert.DoesNotContain(deck.Id.ToString(),publicJson);Assert.DoesNotContain(t.Invite,publicJson);Assert.Null(f.State.Lobby(guest).Table!.OwnDeckId);Assert.Equal(deck.Id,f.State.Lobby(p).Table!.OwnDeckId);
    }
    [Fact] public async Task DuplicateLobbyCommandsReturnReceiptsAndChangedPayloadsNeverMutate() {
        using var f=new Fixture();var a=await Add(f.State,"Owner");var p=f.State.Database.Players.Single();using var peers=new NativePeers(f.State,"unused");var lobbies=new PersistentLobbies(f.State,peers);var r=new PrivateLobbyCreate(Guid.NewGuid(),1,"Weekly","Commander",4);
        Assert.True((await lobbies.Create(p,r,default)).Accepted);Assert.True((await lobbies.Create(p,r,default)).Accepted);Assert.Single(f.State.Database.Tables);
        Assert.False((await lobbies.Create(p,r with{Name="Other"},default)).Accepted);Assert.Equal("Weekly",f.State.Database.Tables.Single().Name);
        var table=f.State.Database.Tables.Single();var stale=await lobbies.Control(p,new(Guid.NewGuid(),1,table.Id,table.Revision-1,"ready"),default);Assert.False(stale.Accepted);Assert.Empty(table.Ready);
        var reopened=new ServiceState(Path.Combine(f.Root,"run-next"),f.Store);using var peers2=new NativePeers(reopened,"unused");Assert.True((await new PersistentLobbies(reopened,peers2).Create(reopened.Database.Players.Single(),r,default)).Accepted);Assert.Single(reopened.Database.Tables);
    }
    [Fact] public async Task ReturnRequiresAuthoritativeCompletionAndPreservesMembersAndLastResult() {
        using var f=new Fixture();await Add(f.State,"Owner");var p=f.State.Database.Players.Single();using var peers=new NativePeers(f.State,"unused");var lobbies=new PersistentLobbies(f.State,peers);await lobbies.Create(p,new(Guid.NewGuid(),1,"Weekly","Modern",2),default);var t=f.State.Database.Tables.Single();t.Status="playing";
        Assert.False((await lobbies.Control(p,new(Guid.NewGuid(),1,t.Id,t.Revision,"return"),default)).Accepted);Assert.Equal("playing",t.Status);
        t.Status="finished";t.Result="Native result";t.NativeId="native table";t.Joined.Add(p.Id);t.Ready.Add(p.Id);
        Assert.True((await lobbies.Control(p,new(Guid.NewGuid(),1,t.Id,t.Revision,"return"),default)).Accepted);Assert.Equal("lobby",t.Status);Assert.Equal("Native result",t.LastResult);Assert.Single(t.Members);Assert.Empty(t.Ready);Assert.Empty(t.Joined);Assert.Null(t.NativeId);
    }
    [Fact] public async Task LegacyGuestJoinCannotBypassPersistentLobbyAccountAdmission() {
        using var f=new Fixture();await Add(f.State,"Owner");var owner=f.State.Database.Players.Single();var guest=f.State.Redeem(f.State.IssueCode(600),"Guest").Player;var table=new PrivateTable{Persistent=true,OwnerId=owner.Id,Status="lobby",Members=[owner.Id]};f.State.Database.Tables.Add(table);using var peers=new NativePeers(f.State,"unused");
        var deck=new MultiplayerDeck(Guid.NewGuid(),1,[new("Island","M10","234",60,false)]);
        await Assert.ThrowsAsync<ArgumentException>(()=>new LobbyService(f.State,peers).Join(guest,new(Guid.NewGuid(),1,table.Invite,deck),default));Assert.Single(table.Members);Assert.Null(guest.TableId);Assert.Null(guest.Native);
    }
    [Fact] public async Task FailedRequestsKeepTheReceiptBoundAndCannotBeRepeatedAfterRestart() {
        using var f=new Fixture();await Add(f.State,"Owner");var p=f.State.Database.Players.Single();for(var i=0;i<512;i++)f.State.Database.LobbyReceipts.Add(new(p.Id,Guid.NewGuid(),"old","complete",true,null));using var peers=new NativePeers(f.State,"unused");var lobbies=new PersistentLobbies(f.State,peers);var invalid=new PrivateLobbyCreate(Guid.NewGuid(),1,"Private","Unsupported",2);
        await Assert.ThrowsAsync<ArgumentException>(()=>lobbies.Create(p,invalid,default));Assert.Equal(512,f.State.Database.LobbyReceipts.Count);Assert.Equal("unknown",f.State.Database.LobbyReceipts.Last().Status);
        var reopened=new ServiceState(Path.Combine(f.Root,"run-next"),f.Store);using var peers2=new NativePeers(reopened,"unused");var repeated=await new PersistentLobbies(reopened,peers2).Create(reopened.Database.Players.Single(),invalid,default);Assert.False(repeated.Accepted);Assert.Contains("uncertain",repeated.Error);Assert.Empty(reopened.Database.Tables);
    }
    [Fact] public async Task RegisteredAccountsDoNotConsumeGuestSlotsAndNativeSessionsRemainBounded() {
        using var f=new Fixture();for(var i=0;i<9;i++)await Add(f.State,"Player"+i);var issued=f.State.Redeem(f.State.IssueCode(600),"Guest");var guest=issued.Player;Assert.NotNull(f.State.Authenticate(issued.Token));
        foreach(var p in f.State.Database.Players.Take(8))p.Native=new(){SessionId=Guid.NewGuid().ToString()};using var peers=new NativePeers(f.State,"unused");var failure=await Assert.ThrowsAsync<IOException>(()=>peers.GetAsync(guest,default));Assert.Contains("eight native human sessions",failure.Message);Assert.Null(guest.Native);Assert.Equal(8,f.State.Database.Players.Count(p=>p.Native is not null));
    }
    private static ServiceProvider Services(ServiceState state) {var s=new ServiceCollection();s.AddLogging();s.AddSingleton(state);s.AddIdentityCore<PrivateAccount>(o=>{o.Password.RequiredLength=12;o.Password.RequireDigit=false;o.Password.RequireUppercase=false;o.Password.RequireLowercase=false;o.Password.RequireNonAlphanumeric=false;}).AddUserStore<PrivateUserStore>();return s.BuildServiceProvider();}
    private static async Task<PrivateAccount> Add(ServiceState state,string name) {using var s=Services(state);using var scope=s.CreateScope();var a=new PrivateAccount{Id=Guid.NewGuid(),UserName=name,DisplayName=name,LockoutEnabled=true};Assert.True((await scope.ServiceProvider.GetRequiredService<UserManager<PrivateAccount>>().CreateAsync(a,"a long private password")).Succeeded);return a;}
    private sealed class Fixture:IDisposable {
        public string Root {get;}=Path.Combine(Path.GetTempPath(),"mtgonext-m37-"+Guid.NewGuid().ToString("N"));public string Run=>Path.Combine(Root,"run-one");public string Store=>Path.Combine(Root,"accounts");public ServiceState State {get;}
        public Fixture(){State=new(Run,Store);}
        public void Dispose(){var full=Path.GetFullPath(Root);if(!full.StartsWith(Path.GetFullPath(Path.GetTempPath()),StringComparison.OrdinalIgnoreCase)||!Path.GetFileName(full).StartsWith("mtgonext-m37-"))throw new IOException();Directory.Delete(full,true);}
    }
}
