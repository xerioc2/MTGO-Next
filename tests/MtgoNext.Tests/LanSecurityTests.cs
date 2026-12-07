using System.Net;
using MtgoNext.Sdk.Multiplayer;
using MtgoNext.Multiplayer.Server;
using MtgoNext.Host.Multiplayer;
using Xunit;

namespace MtgoNext.Tests;
public sealed class LanSecurityTests
{
    [Theory][InlineData("/control/code")][InlineData("/CONTROL/code")][InlineData("/Control/Status")][InlineData("/CoNtRoL/code")]
    public void OperatorAuthorizationClassifiesEveryAspNetCaseAlias(string path){Assert.True(ServiceRoutes.Operator(path));Assert.False(ServiceRoutes.Operator("/v1/control/code"));}
    [Fact] public async Task ChangingServerRequiresExplicitLocalIdentityRemovalAndPreservesOtherFiles(){using var root=new TempRoot();using var client=new MultiplayerClient(root.Path,true);var library=System.IO.Path.Combine(root.Path,"saved-library-sentinel.txt");File.WriteAllText(library,"unchanged");var file=System.IO.Path.Combine(root.Path,"multiplayer-private","player.json");File.WriteAllText(file,"private previous identity");Assert.Throws<ArgumentException>(()=>client.Forget(false));Assert.True(File.Exists(file));var lobby=client.Forget(true);Assert.Null(lobby.Identity);Assert.False(File.Exists(file));Assert.Equal("unchanged",File.ReadAllText(library));Assert.Null((await client.Lobby(default)).Identity);}
    [Theory][InlineData("127.0.0.1")][InlineData("10.20.30.40")][InlineData("172.16.0.2")][InlineData("172.31.255.2")][InlineData("192.168.1.12")]
    public void PrivateEndpointsRetainTlsAndExactPin(string ip){var p=PlayerConnection.Parse(PlayerConnection.Encode(new($"https://{ip}:5443/"),new string('b',64),PlayerConnection.NewToken()));Assert.Equal(ip,p.Address.Host);Assert.Equal("https",p.Address.Scheme);}
    [Theory][InlineData("https://8.8.8.8:5443/")][InlineData("https://0.0.0.0:5443/")][InlineData("https://172.32.0.1:5443/")][InlineData("https://169.254.1.2:5443/")][InlineData("https://example.com:5443/")][InlineData("https://[::1]:5443/")][InlineData("http://192.168.1.2:5443/")]
    public void PublicWildcardLinkLocalDnsIpv6AndPlaintextRemainUnavailable(string url){Assert.Throws<ArgumentException>(()=>LanPolicy.Address(url));}
    [Fact] public void LanPeersMustBeInTheSelectedPrivateSubnet(){var host=IPAddress.Parse("192.168.3.50");Assert.True(LanPolicy.SameSubnet(host,IPAddress.Parse("192.168.3.200"),24));Assert.False(LanPolicy.SameSubnet(host,IPAddress.Parse("192.168.4.50"),24));Assert.False(LanPolicy.SameSubnet(host,IPAddress.Parse("8.8.8.8"),24));Assert.False(LanPolicy.SameSubnet(host,host,0));}
    [Fact] public async Task RemotePairingRequiresExplicitReviewedAddressAndPinBeforeAnyConnection(){
        using var root=new TempRoot();using var client=new MultiplayerClient(root.Path,true);var code=PlayerConnection.Encode(new("https://192.168.250.250:5443/"),new string('b',64),PlayerConnection.NewToken());
        await Assert.ThrowsAsync<ArgumentException>(()=>client.Connect(code,"Player",default));
        await Assert.ThrowsAsync<ArgumentException>(()=>client.Connect(code,"Player",default,"https://192.168.250.250:5443/",new string('a',64),true));
        await Assert.ThrowsAsync<ArgumentException>(()=>client.Connect(code,"Player",default,"https://192.168.250.251:5443/",new string('b',64),true));
        Assert.False(File.Exists(System.IO.Path.Combine(root.Path,"multiplayer-private","player.json")));
    }
    [Fact] public void LanLeafContainsOnlyItsExactAddressesAndReloadsWithoutChangingThePin(){
        using var root=new TempRoot();var material=ServiceCertificates.Load(root.Path,IPAddress.Parse("192.168.50.20"));using var leaf=material.Leaf;Assert.True(leaf.MatchesHostname("127.0.0.1",false,false));Assert.True(leaf.MatchesHostname("192.168.50.20",false,false));Assert.False(leaf.MatchesHostname("192.168.50.21",false,false));var again=ServiceCertificates.Load(root.Path,IPAddress.Parse("192.168.50.20"));using var other=again.Leaf;Assert.Equal(leaf.RawData,other.RawData);Assert.Throws<ArgumentException>(()=>ServiceCertificates.Load(root.Path,IPAddress.Parse("8.8.8.8")));
    }
    private sealed class TempRoot:IDisposable{public string Path {get;}=System.IO.Path.Combine(System.IO.Path.GetTempPath(),"mtgonext-m35-"+Guid.NewGuid().ToString("N"));public void Dispose(){var target=System.IO.Path.GetFullPath(Path);var allowed=System.IO.Path.TrimEndingDirectorySeparator(System.IO.Path.GetFullPath(System.IO.Path.GetTempPath()))+System.IO.Path.DirectorySeparatorChar;if(!target.StartsWith(allowed,StringComparison.OrdinalIgnoreCase)||!System.IO.Path.GetFileName(target).StartsWith("mtgonext-m35-",StringComparison.Ordinal))throw new IOException("Unexpected cleanup path");if(Directory.Exists(target))Directory.Delete(target,true);}}
}
