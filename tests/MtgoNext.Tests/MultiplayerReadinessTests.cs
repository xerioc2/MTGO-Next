using System.Net;
using System.Net.Security;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MtgoNext.Host.Multiplayer;
using MtgoNext.Multiplayer.Server;
using MtgoNext.Sdk.Multiplayer;
using Xunit;

namespace MtgoNext.Tests;
public sealed class MultiplayerReadinessTests
{
    [Theory][InlineData(1024)][InlineData(5443)][InlineData(15443)][InlineData(65535)]
    public void SelectedLanPortAcceptsOnlyExplicitUnreservedIntegers(int value)=>Assert.Equal(value,LanPolicy.Port(value));
    [Theory][InlineData(0)][InlineData(443)][InlineData(65536)][InlineData(4200)][InlineData(5274)][InlineData(5280)][InlineData(17181)][InlineData(17182)]
    public void NativeAndOfflinePortsCannotBeChosenForLan(int value)=>Assert.Throws<ArgumentException>(()=>LanPolicy.Port(value));
    [Fact]public void CertificateDiagnosticsNeverTurnVerificationFailuresIntoAcceptance(){using var root=new TestRoot();var material=ServiceCertificates.Load(root.Path);using var cert=material.Leaf;var pin=SHA256.HashData(cert.RawData);Assert.Null(PlayerConnection.CertificateError(cert,SslPolicyErrors.RemoteCertificateChainErrors,pin,DateTime.UtcNow));Assert.Equal("certificate_pin_mismatch",PlayerConnection.CertificateError(cert,SslPolicyErrors.None,new byte[32],DateTime.UtcNow));Assert.Equal("certificate_name_mismatch",PlayerConnection.CertificateError(cert,SslPolicyErrors.RemoteCertificateNameMismatch,pin,DateTime.UtcNow));Assert.Equal("certificate_expired",PlayerConnection.CertificateError(cert,SslPolicyErrors.None,pin,cert.NotAfter.ToUniversalTime().AddSeconds(1)));Assert.Equal("certificate_not_yet_valid",PlayerConnection.CertificateError(cert,SslPolicyErrors.None,pin,cert.NotBefore.ToUniversalTime().AddSeconds(-1)));Assert.Equal("certificate_missing",PlayerConnection.CertificateError(null,SslPolicyErrors.RemoteCertificateNotAvailable,pin,DateTime.UtcNow));}
    [Fact]public async Task DiagnosisUsesVerifiedTlsButNeverRedeemsCodesWritesCredentialsOrChangesIdentity(){
        using var root=new TestRoot();var material=ServiceCertificates.Load(root.Path);using var cert=material.Leaf;var builder=WebApplication.CreateBuilder();builder.Logging.ClearProviders();builder.WebHost.ConfigureKestrel(k=>k.Listen(IPAddress.Loopback,0,l=>l.UseHttps(cert)));await using var app=builder.Build();var healthCalls=0;var redemptionCalls=0;var validShape=true;
        app.MapGet("/v1/health",()=>{healthCalls++;return validShape?(object)new{protocolVersion=1,serviceRunId="test-run"}:new{protocolVersion="invalid"};});app.MapPost("/v1/session",()=>{redemptionCalls++;return new{error="Never redeem in a diagnostic"};});await app.StartAsync();
        try{var address=new Uri(app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single());var pin=Convert.ToHexString(SHA256.HashData(cert.RawData));var code=PlayerConnection.Encode(address,pin,PlayerConnection.NewToken());using var client=new MultiplayerClient(System.IO.Path.Combine(root.Path,"client"),true);var result=await client.Diagnose(code,default);Assert.True(result.Succeeded);Assert.Equal("verified",result.Code);Assert.Equal("test-run",result.ServiceRunId);Assert.Null(client.Connection);Assert.Null((await client.Lobby(default)).Identity);Assert.False(File.Exists(System.IO.Path.Combine(root.Path,"client","multiplayer-private","player.json")));Assert.Equal(0,redemptionCalls);
            var wrong=await client.Diagnose(PlayerConnection.Encode(address,new string('a',64),PlayerConnection.NewToken()),default);Assert.False(wrong.Succeeded);Assert.Equal("certificate_pin_mismatch",wrong.Code);Assert.Equal(1,healthCalls);validShape=false;Assert.Equal("version_mismatch",(await client.Diagnose(code,default)).Code);Assert.Equal(0,redemptionCalls);
        }finally{await app.StopAsync();}
    }
    [Fact]public async Task DiagnosisCannotContactLanUntilTrustWasExplicitlyConfirmed(){using var root=new TestRoot();using var client=new MultiplayerClient(root.Path,true);var code=PlayerConnection.Encode(new("https://192.168.250.250:15443/"),new string('b',64),PlayerConnection.NewToken());await Assert.ThrowsAsync<ArgumentException>(()=>client.Diagnose(code,default));Assert.Null(client.Connection);}
    private sealed class TestRoot:IDisposable{public string Path{get;}=System.IO.Path.Combine(System.IO.Path.GetTempPath(),"mtgonext-m36-"+Guid.NewGuid().ToString("N"));public void Dispose(){var full=System.IO.Path.GetFullPath(Path);var allowed=System.IO.Path.TrimEndingDirectorySeparator(System.IO.Path.GetFullPath(System.IO.Path.GetTempPath()))+System.IO.Path.DirectorySeparatorChar;if(!full.StartsWith(allowed,StringComparison.OrdinalIgnoreCase)||!System.IO.Path.GetFileName(full).StartsWith("mtgonext-m36-",StringComparison.Ordinal))throw new IOException("Invalid test cleanup scope");if(Directory.Exists(full))Directory.Delete(full,true);}}
}
