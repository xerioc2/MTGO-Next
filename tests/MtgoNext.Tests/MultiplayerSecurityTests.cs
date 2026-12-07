using System.Text.Json;
using MtgoNext.Sdk.Multiplayer;
using MtgoNext.Multiplayer.Server;
using MtgoNext.Host.Security;
using Xunit;
using MtgoNext.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;

namespace MtgoNext.Tests;
public sealed class MultiplayerSecurityTests
{
    [Fact] public void PlayerConnectionRetainsVerifiedEndpointAndRedactsItsString(){
        var token=PlayerConnection.NewToken();var pin=new string('a',64);var code=PlayerConnection.Encode(new("https://127.0.0.1:5443/"),pin,token);var parsed=PlayerConnection.Parse(code);
        Assert.Equal(token,parsed.PairingCode);Assert.Equal(pin,parsed.Fingerprint);Assert.Equal("https",parsed.Address.Scheme);Assert.DoesNotContain(token,parsed.ToString());Assert.DoesNotContain(code,parsed.ToString());
    }
    [Theory][InlineData("http://127.0.0.1:5443/")][InlineData("https://example.com/")][InlineData("https://127.0.0.1:5443/?code=secret")][InlineData("https://user:pass@127.0.0.1:5443/")]
    public void PrototypeRejectsUnprotectedExternalAndAmbiguousConnectionTargets(string address){Assert.Throws<ArgumentException>(()=>PlayerConnection.Parse(PlayerConnection.Encode(new(address),new string('a',64),PlayerConnection.NewToken())));}
    [Fact] public void IndependentCapabilitiesExpireAndPairingCodesWorkOnce(){
        using var fixture=new RegistryFixture();var s=fixture.State;var code=s.IssueCode(600);var a=s.Redeem(code,"Same display name");Assert.Throws<UnauthorizedAccessException>(()=>s.Redeem(code,"Other"));var b=s.Redeem(s.IssueCode(600),"Same display name");
        Assert.NotEqual(a.Player.Id,b.Player.Id);Assert.NotEqual(a.Token,b.Token);Assert.Same(a.Player,s.Authenticate(a.Token));Assert.Same(b.Player,s.Authenticate(b.Token));Assert.Null(s.Authenticate(a.Player.Id.ToString()));a.Player.ExpiresUtc=DateTimeOffset.UtcNow.AddSeconds(-1);Assert.Null(s.Authenticate(a.Token));Assert.NotNull(s.Authenticate(b.Token));
        var expired=s.IssueCode(5);s.Database.PairingCodes[PlayerConnection.Digest(expired)]=DateTimeOffset.UtcNow.AddSeconds(-1);Assert.Throws<UnauthorizedAccessException>(()=>s.Redeem(expired,"Expired"));
    }
    [Fact] public void PublicLobbyOmitsPrivilegedCredentialsAndProtectsPrivateAdmission(){
        using var fixture=new RegistryFixture();var s=fixture.State;var a=s.Redeem(s.IssueCode(600),"Owner");var b=s.Redeem(s.IssueCode(600),"Guest");var outsider=s.Redeem(s.IssueCode(600),"Outside");var t=new PrivateTable{OwnerId=a.Player.Id,Members=[a.Player.Id,b.Player.Id],Status="lobby"};s.Database.Tables.Add(t);a.Player.TableId=b.Player.TableId=t.Id;a.Player.Native=new(){Token=PlayerConnection.NewToken(),SessionId=Guid.NewGuid().ToString()};
        var own=s.Lobby(a.Player);var guest=s.Lobby(b.Player);Assert.Equal(t.Invite,own.Table!.Invite);Assert.Null(guest.Table!.Invite);Assert.True(guest.Table.Players.Single(p=>p.PlayerId==b.Player.Id).You);Assert.False(guest.Table.Players.Single(p=>p.PlayerId==a.Player.Id).You);Assert.Throws<UnauthorizedAccessException>(()=>s.OwnedTable(outsider.Player,t.Id));
        var publicJson=JsonSerializer.Serialize(own,ServiceState.Json);foreach(var secret in new[]{s.Database.OperatorToken,a.Token,b.Token,t.Password,a.Player.Native.Token})Assert.DoesNotContain(secret,publicJson);
    }
    [Fact] public void GatewayRestartRetainsIdentityWithoutExtendingTheLease(){
        using var fixture=new RegistryFixture();var s=fixture.State;var a=s.Redeem(s.IssueCode(600),"Player");var expiry=a.Player.ExpiresUtc;s.Save();var reopened=new ServiceState(s.DirectoryPath);Assert.Equal(a.Player.Id,reopened.Authenticate(a.Token)!.Id);Assert.Equal(expiry,reopened.Authenticate(a.Token)!.ExpiresUtc);
    }
    [Fact] public async Task ExpiredInviteAndStaleReadinessCannotReachNativeOperations(){
        using var fixture=new RegistryFixture();var s=fixture.State;using var peers=new NativePeers(s,"unused-for-rejected-requests");var lobby=new LobbyService(s,peers);var owner=s.Redeem(s.IssueCode(600),"Owner").Player;var guest=s.Redeem(s.IssueCode(600),"Guest").Player;
        var table=new PrivateTable{OwnerId=owner.Id,Members=[owner.Id],Joined=[owner.Id],Status="lobby",InviteExpiresUtc=DateTimeOffset.UtcNow.AddSeconds(-1)};s.Database.Tables.Add(table);owner.TableId=table.Id;
        var deck=new MultiplayerDeck(Guid.NewGuid(),1,[new("Island","M10","234",60,false)]);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(()=>lobby.Join(guest,new(Guid.NewGuid(),1,table.Invite,deck),CancellationToken.None));Assert.Null(guest.TableId);Assert.Single(table.Members);
        var stale=await lobby.Control(owner,new(Guid.NewGuid(),1,table.Id,table.Revision-1,"ready"),CancellationToken.None);Assert.False(stale.Accepted);Assert.Empty(table.Ready);
    }
    [Fact] public async Task OwnerCannotOrphanAnotherHumansWaitingNativeSeat(){
        using var fixture=new RegistryFixture();var s=fixture.State;using var peers=new NativePeers(s,"unused-for-rejected-requests");var lobby=new LobbyService(s,peers);var owner=s.Redeem(s.IssueCode(600),"Owner").Player;var guest=s.Redeem(s.IssueCode(600),"Guest").Player;var table=new PrivateTable{OwnerId=owner.Id,Members=[owner.Id,guest.Id],Status="lobby"};s.Database.Tables.Add(table);owner.TableId=guest.TableId=table.Id;
        var rejected=await lobby.Control(owner,new(Guid.NewGuid(),1,table.Id,table.Revision,"leave"),CancellationToken.None);Assert.False(rejected.Accepted);Assert.Equal("lobby",table.Status);Assert.Equal(2,table.Members.Count);Assert.Equal(table.Id,guest.TableId);
    }
    [Fact] public async Task RealTlsRequiresThePinnedLeafAndRetainsItsIdentityAcrossGatewayReload(){
        using var fixture=new RegistryFixture();var material=ServiceCertificates.Load(Path.Combine(fixture.State.DirectoryPath,"tls"));using var leaf=material.Leaf;var again=ServiceCertificates.Load(Path.Combine(fixture.State.DirectoryPath,"tls"));using var reloaded=again.Leaf;Assert.Equal(leaf.RawData,reloaded.RawData);
        using var authority=X509Certificate2.CreateFromPem(material.AuthorityPem);using var chain=new X509Chain();chain.ChainPolicy.TrustMode=X509ChainTrustMode.CustomRootTrust;chain.ChainPolicy.CustomTrustStore.Add(authority);chain.ChainPolicy.RevocationMode=X509RevocationMode.NoCheck;Assert.True(chain.Build(leaf));
        var builder=WebApplication.CreateBuilder();builder.WebHost.ConfigureKestrel(o=>o.Listen(IPAddress.Loopback,0,l=>l.UseHttps(leaf)));await using var app=builder.Build();app.MapGet("/",()=>new{protocolVersion=1});await app.StartAsync();try{
            var address=new Uri(app.Urls.Single());using var correct=PlayerConnection.CreateClient(address,Convert.ToHexString(SHA256.HashData(leaf.RawData)));Assert.Contains("protocolVersion",await correct.GetStringAsync("/"));using var wrong=PlayerConnection.CreateClient(address,new string('0',64));await Assert.ThrowsAsync<HttpRequestException>(()=>wrong.GetStringAsync("/"));
        }finally{await app.StopAsync();}
    }
    [Fact] public void DynamicDesktopOriginsRemainExactAndDoNotBroadenOfflinePolicy(){
        Assert.True(LocalAccess.AllowedDesktop("localhost:51234","http://localhost:51234","same-origin","http://localhost:51234",50001));Assert.False(LocalAccess.AllowedDesktop("localhost:51235","http://localhost:51234","same-origin","http://localhost:51234",50001));Assert.False(LocalAccess.AllowedDesktop("localhost:51234","https://evil.example","cross-site","http://localhost:51234",50001));Assert.False(LocalAccess.Allowed("localhost:51234","http://localhost:51234","same-origin"));
    }
    private sealed class RegistryFixture:IDisposable{
        private readonly string root=Path.Combine(Path.GetTempPath(),"mtgonext-m34-"+Guid.NewGuid().ToString("N"));public ServiceState State {get;}
        public RegistryFixture(){State=new(root);}
        public void Dispose(){var temp=Path.TrimEndingDirectorySeparator(Path.GetFullPath(Path.GetTempPath()))+Path.DirectorySeparatorChar;var absolute=Path.GetFullPath(root);if(!absolute.StartsWith(temp,StringComparison.OrdinalIgnoreCase)||!Path.GetFileName(absolute).StartsWith("mtgonext-m34-",StringComparison.Ordinal))throw new IOException("Unexpected test cleanup target");Directory.Delete(absolute,true);}
    }
}
