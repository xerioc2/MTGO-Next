using System.Text.Json;
using MtgoNext.Sdk.Multiplayer;
using MtgoNext.Multiplayer.Server;
using MtgoNext.Host.Security;
using Xunit;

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
    [Fact] public void DynamicDesktopOriginsRemainExactAndDoNotBroadenOfflinePolicy(){
        Assert.True(LocalAccess.AllowedDesktop("localhost:51234","http://localhost:51234","same-origin","http://localhost:51234",50001));Assert.False(LocalAccess.AllowedDesktop("localhost:51235","http://localhost:51234","same-origin","http://localhost:51234",50001));Assert.False(LocalAccess.AllowedDesktop("localhost:51234","https://evil.example","cross-site","http://localhost:51234",50001));Assert.False(LocalAccess.Allowed("localhost:51234","http://localhost:51234","same-origin"));
    }
    private sealed class RegistryFixture:IDisposable{
        private readonly string root=Path.Combine(Path.GetTempPath(),"mtgonext-m34-"+Guid.NewGuid().ToString("N"));public ServiceState State {get;}
        public RegistryFixture(){State=new(root);}
        public void Dispose(){var temp=Path.TrimEndingDirectorySeparator(Path.GetFullPath(Path.GetTempPath()))+Path.DirectorySeparatorChar;var absolute=Path.GetFullPath(root);if(!absolute.StartsWith(temp,StringComparison.OrdinalIgnoreCase)||!Path.GetFileName(absolute).StartsWith("mtgonext-m34-",StringComparison.Ordinal))throw new IOException("Unexpected test cleanup target");Directory.Delete(absolute,true);}
    }
}
