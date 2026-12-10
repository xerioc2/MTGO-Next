using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;
using MtgoNext.Domain;
using MtgoNext.Data;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Host.Multiplayer;

public sealed partial class MultiplayerClient : IDisposable
{
    public Guid AccessEpoch {get;private set;}=Guid.NewGuid();public bool ClientMode {get;}private readonly string file;private readonly object gate=new();private HttpClient? client;private PlayerCredential? credential;
    private static readonly JsonSerializerOptions Json=new(JsonSerializerDefaults.Web);
    public MultiplayerConnectionSummary? Connection{get{lock(gate)return credential is null?null:new(credential.Address,credential.Fingerprint,credential.Identity.ExpiresUtc,credential.Identity.ServiceRunId);}}
    private sealed record PlayerCredential(string Address,string Fingerprint,string AccessToken,MultiplayerIdentity Identity);
    public MultiplayerClient(string root,bool mode){ClientMode=mode;file=Path.Combine(root,"multiplayer-private","player.json");if(!mode)return;PrivateMultiplayerFiles.Secure(Path.GetDirectoryName(file)!);PrivateMultiplayerFiles.NoLinks(file);if(File.Exists(file)){var stored=ReadCredential();if(stored is not null&&stored.Identity.ExpiresUtc>DateTimeOffset.UtcNow)Install(stored);}}
    private void Install(PlayerCredential value){var address=LanPolicy.Address(value.Address);if(value.Fingerprint.Length!=64||!value.Fingerprint.All(Uri.IsHexDigit)||!(value.Identity.PersistentAccount?value.AccessToken is {Length:>43 and <=8192}&&value.AccessToken.All(c=>char.IsAsciiLetterOrDigit(c)||c is '-' or '_'):PlayerConnection.Token(value.AccessToken)))throw new InvalidDataException("Invalid stored player credential");var next=PlayerConnection.CreateClient(address,value.Fingerprint);next.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",value.AccessToken);lock(gate){client?.Dispose();credential=value;client=next;AccessEpoch=Guid.NewGuid();}}
    public async Task<MultiplayerLobby> Connect(string code,string name,CancellationToken ct,string? serverAddress=null,string? trustedFingerprint=null,bool trustConfirmed=false){
        var connection=Reviewed(code,serverAddress,trustedFingerprint,trustConfirmed);
        using var candidate=PlayerConnection.CreateClient(connection.Address,connection.Fingerprint);using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(90));HttpResponseMessage response;
        try{response=await candidate.PostAsJsonAsync("v1/session",new{protocolVersion=1,code=connection.PairingCode,displayName=name},timeout.Token);}catch(HttpRequestException){throw new InvalidOperationException("Cannot reach or verify this private TLS server. Use Check Connection to identify network or certificate problems. Certificate verification remains enabled.");}
        using var responseLease=response;if(!response.IsSuccessStatusCode)throw new InvalidOperationException(response.StatusCode switch{System.Net.HttpStatusCode.TooManyRequests=>"Too many connection attempts. Wait before a new explicit attempt.",System.Net.HttpStatusCode.ServiceUnavailable=>"The rules service could not prepare your player session. This personal code may already be used. Check the server and ask the host for a fresh code; no request was automatically retried.",_=>"Player access code was rejected, used, expired, or the private service is unavailable"});
        var result=await response.Content.ReadFromJsonAsync<PlayerAccessResult>(Json,timeout.Token)??throw new InvalidDataException();if(result.ProtocolVersion!=1||!PlayerConnection.Token(result.AccessToken)||result.Identity.ProtocolVersion!=1||result.Identity.PlayerId==Guid.Empty)throw new InvalidDataException("Invalid player identity");
        var saved=new PlayerCredential(connection.Address.AbsoluteUri,connection.Fingerprint,result.AccessToken,result.Identity);StoreCredential(saved,true);Install(saved);return await Lobby(ct);
    }
    private PlayerConnection Reviewed(string code,string? serverAddress,string? trustedFingerprint,bool trustConfirmed){
        if(!ClientMode)throw new ArgumentException("Open a Multiplayer desktop window first");var connection=PlayerConnection.Parse(code);
        if(!string.IsNullOrWhiteSpace(serverAddress)&&LanPolicy.Address(serverAddress)!=connection.Address)throw new ArgumentException("The entered server address does not match this personal player code.");
        if(connection.Address.Host!="127.0.0.1"&&(!trustConfirmed||!string.Equals(trustedFingerprint,connection.Fingerprint,StringComparison.OrdinalIgnoreCase)||string.IsNullOrWhiteSpace(serverAddress)))throw new ArgumentException("Review the LAN server address and verify its full fingerprint with the host before connecting.");
        return connection;
    }
    public async Task<MultiplayerConnectionCheck> Diagnose(string code,CancellationToken ct,string? serverAddress=null,string? trustedFingerprint=null,bool trustConfirmed=false){
        var connection=Reviewed(code,serverAddress,trustedFingerprint,trustConfirmed);string? certificateFailure=null;
        using var candidate=PlayerConnection.CreateClient(connection.Address,connection.Fingerprint,error=>certificateFailure=error);candidate.MaxResponseContentBufferSize=16384;using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(6));
        MultiplayerConnectionCheck Result(bool success,string kind,string message,string? run=null)=>new(1,success,kind,message,connection.Address.AbsoluteUri,run);
        try{using var response=await candidate.GetAsync("v1/health",timeout.Token);if(!response.IsSuccessStatusCode)return Result(false,"server_rejected","TLS identity was verified, but the server rejected the connection. Check its selected subnet and availability; no player code was redeemed.");var health=await response.Content.ReadFromJsonAsync<JsonElement>(Json,timeout.Token);if(health.ValueKind!=JsonValueKind.Object||!health.TryGetProperty("protocolVersion",out var version)||version.ValueKind!=JsonValueKind.Number||!version.TryGetInt32(out var protocol)||protocol!=1)return Result(false,"version_mismatch","The server protocol is incompatible with this client. No player code was redeemed.");return Result(true,"verified","Server address and TLS fingerprint verified. Your personal code and table membership are checked only when you connect.",health.TryGetProperty("serviceRunId",out var run)?run.GetString():null);}
        catch(OperationCanceledException)when(!ct.IsCancellationRequested){return Result(false,"timeout","The server did not respond within six seconds. Check the host, selected address/port and Private-network firewall. No code or game command was sent.");}
        catch(HttpRequestException e){if(certificateFailure is not null)return Result(false,certificateFailure,certificateFailure switch{"certificate_pin_mismatch"=>"The certificate differs from the fingerprint you reviewed. Verify the full fingerprint directly with the host; there is no bypass.","certificate_expired"=>"The host certificate expired. The host must renew its certificate; verify its new fingerprint before pairing.","certificate_not_yet_valid"=>"The certificate is not yet valid. Check both computers' clocks and the host's certificate.","certificate_name_mismatch"=>"The certificate does not identify this server address. Obtain the host's correct address and code.",_=>"The server certificate could not be verified. Verify its identity with the host; certificate checks remain enabled."});var socket=e.InnerException as System.Net.Sockets.SocketException;return Result(false,socket?.SocketErrorCode==System.Net.Sockets.SocketError.ConnectionRefused?"connection_refused":"unreachable",socket?.SocketErrorCode==System.Net.Sockets.SocketError.ConnectionRefused?"No service accepted this address and port. Start the host and confirm its displayed LAN endpoint.":"The private server is unreachable. Check the address/port, shared private network and host firewall. No code or game command was sent.");}
        catch(JsonException){return Result(false,"invalid_server","The verified endpoint returned an invalid health response. No player code was redeemed.");}
    }
    public async Task<MultiplayerLobby> Lobby(CancellationToken ct){
        HttpClient? active;lock(gate)active=client;if(active is null)return new(1,null,null,[],false,ClientMode?"Choose a private server and sign in, or use a personal guest code.":"Open a Multiplayer desktop window for shared play");
        try{using var response=await active.GetAsync("v1/lobby",ct);if(response.StatusCode==System.Net.HttpStatusCode.Unauthorized){
            using var health=await active.GetAsync("v1/health",ct);health.EnsureSuccessStatusCode();var current=await health.Content.ReadFromJsonAsync<JsonElement>(ct);string? previous;lock(gate)previous=credential?.Identity.ServiceRunId;
            var changed=current.TryGetProperty("serviceRunId",out var run)&&!string.IsNullOrEmpty(previous)&&run.GetString()!=previous;
            bool account;lock(gate)account=credential?.Identity.PersistentAccount==true;
            return new(1,null,null,[],false,account?changed?"The server restarted its engine. Sign in with the same account to recover lobby membership. Active matches from the previous engine run are lost.":"Your account session expired or was replaced. Sign in again with the same account; no decision will be replayed.":changed?"The shared service started a new rules-engine run. The previous match was lost; snapshots cannot restore it. A fresh personal code creates a new player identity.":"The player session expired. A new player code cannot impersonate the previous seat.");
        }response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<MultiplayerLobby>(Json,ct)??throw new InvalidDataException();}
        catch(Exception e)when(e is HttpRequestException or IOException or OperationCanceledException){MultiplayerIdentity? identity;lock(gate)identity=credential?.Identity;return new(1,identity,null,[],false,"Private service disconnected. Reconnect to the same living service; no action was replayed.");}
    }
    public async Task<T> Post<T>(string route,object body,CancellationToken ct){HttpClient active;lock(gate)active=client??throw new InvalidOperationException("Connect a player identity first");using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds((route.StartsWith("v1/competitions/",StringComparison.Ordinal)||route.StartsWith("v1/leagues/",StringComparison.Ordinal))?180:route=="v1/tables/control"?90:20));using var response=await active.PostAsJsonAsync(route,body,timeout.Token);if((route.StartsWith("v1/competitions/",StringComparison.Ordinal)||route.StartsWith("v1/leagues/",StringComparison.Ordinal))&&response.StatusCode==System.Net.HttpStatusCode.BadRequest)throw new ArgumentException("Invalid competition request. No operation was replayed.");if(response.StatusCode==System.Net.HttpStatusCode.NotFound)throw new ArgumentException("Private invitation or table access is invalid, expired, or unauthorized for this player.");if(response.StatusCode==System.Net.HttpStatusCode.Unauthorized)throw new InvalidOperationException("The authenticated player session expired. A fresh code cannot impersonate its old seat.");response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<T>(Json,timeout.Token)??throw new InvalidDataException();}
    public async Task Presence(CancellationToken ct){HttpClient? active;lock(gate)active=client;if(active is null)return;using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));using var response=await active.GetAsync("v1/presence",timeout.Token);}
    public async Task ForwardEngine(HttpContext context){
        var route=context.Request.Path.Value!["/api/xmage/".Length..];var reads=new[]{"state","match","session","events","capabilities","diagnostics","limited","draft"};var writes=new[]{"commands","match","sideboard","choices","requests","privacy","priority","triggers"};
        if(!(context.Request.Method=="GET"?reads:writes).Contains(route)){context.Response.StatusCode=404;return;}
        HttpClient? active;lock(gate)active=client;if(active is null){context.Response.StatusCode=404;await context.Response.WriteAsJsonAsync(new{code="game_not_started",error="Connect to a private service and join a table first"});return;}
        using var request=new HttpRequestMessage(new HttpMethod(context.Request.Method),"v1/engine/"+route);if(context.Request.Method=="POST"){using var memory=new MemoryStream();await context.Request.Body.CopyToAsync(memory,context.RequestAborted);request.Content=new ByteArrayContent(memory.ToArray());request.Content.Headers.ContentType=new("application/json");}
        using var response=await active.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,context.RequestAborted);context.Response.StatusCode=(int)response.StatusCode;context.Response.ContentType=response.Content.Headers.ContentType?.ToString()??"application/json";await response.Content.CopyToAsync(context.Response.Body,context.RequestAborted);
    }
    public MultiplayerLobby Forget(bool confirmed){if(!ClientMode||!confirmed)throw new ArgumentException("Explicitly acknowledge leaving this local player identity first.");lock(gate){PrivateMultiplayerFiles.NoLinks(file);if(File.Exists(file))File.Delete(file);client?.Dispose();client=null;credential=null;AccessEpoch=Guid.NewGuid();}return new(1,null,null,[],false,"This local connection was removed. Existing native games may continue; a new code cannot reclaim the previous seat. Your saved library is preserved.");}
    public void Dispose(){lock(gate)client?.Dispose();}
    private sealed record PlayerAccessResult(int ProtocolVersion,string AccessToken,MultiplayerIdentity Identity);
}
public record ConnectPlayer(int ProtocolVersion,string Code,string DisplayName,string? ServerAddress=null,string? TrustedFingerprint=null,bool TrustConfirmed=false);
public record ReviewPlayerCode(int ProtocolVersion,string Code);
public record ForgetPlayerConnection(int ProtocolVersion,bool Confirmed);
public record LocalPrivateCreate(Guid Id,int ProtocolVersion,string Format,int PlayerCount,Guid DeckId,long DeckRevision);
public record LocalPrivateJoin(Guid Id,int ProtocolVersion,string Invite,Guid DeckId,long DeckRevision);
public sealed class MultiplayerPresence(MultiplayerClient client) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken){using var timer=new PeriodicTimer(TimeSpan.FromSeconds(5));while(await timer.WaitForNextTickAsync(stoppingToken)){try{if(client.ClientMode)await client.Presence(stoppingToken);}catch(Exception e)when(e is HttpRequestException or IOException or OperationCanceledException or ObjectDisposedException){}}}
}
public static class MultiplayerClientEndpoints
{
    private static MultiplayerDeck Deck(LocalStore store,Guid id,long revision){var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==id&&d.Revision==revision)??throw new ArgumentException("The selected saved deck changed. Reload it before submitting.");return new(deck.Id,deck.Revision,deck.Entries.Select(e=>{var c=store.Get(e.CardId)??throw new InvalidDataException("Saved printing missing");return new EngineDeckEntry(c.Name,c.SetCode,c.CollectorNumber,e.Quantity,e.Sideboard,DeckRoles.Region(e));}).ToArray());}
    public static void Map(WebApplication app){
        app.MapGet("/api/multiplayer",async(MultiplayerClient remote,CancellationToken ct)=>new{clientMode=remote.ClientMode,connection=remote.Connection,lobby=await remote.Lobby(ct)});
        app.MapPost("/api/multiplayer/review",(ReviewPlayerCode request)=>{if(request.ProtocolVersion!=1)throw new ArgumentException("Unsupported player protocol");var code=PlayerConnection.Parse(request.Code);return new{protocolVersion=1,address=code.Address.AbsoluteUri,fingerprint=code.Fingerprint,requiresTrust=code.Address.Host!="127.0.0.1"};});
        app.MapPost("/api/multiplayer/connect",(ConnectPlayer request,MultiplayerClient remote,CancellationToken ct)=>{if(request.ProtocolVersion!=1)throw new ArgumentException("Unsupported player protocol");return remote.Connect(request.Code,request.DisplayName,ct,request.ServerAddress,request.TrustedFingerprint,request.TrustConfirmed);});
        app.MapPost("/api/multiplayer/diagnose",(ConnectPlayer request,MultiplayerClient remote,CancellationToken ct)=>{if(request.ProtocolVersion!=1)throw new ArgumentException("Unsupported player protocol");return remote.Diagnose(request.Code,ct,request.ServerAddress,request.TrustedFingerprint,request.TrustConfirmed);});
        app.MapPost("/api/multiplayer/forget",(ForgetPlayerConnection request,MultiplayerClient remote)=>{if(request.ProtocolVersion!=1)throw new ArgumentException("Unsupported player protocol");return remote.Forget(request.Confirmed);});
        app.MapPost("/api/multiplayer/create",(LocalPrivateCreate request,LocalStore store,MultiplayerClient remote,CancellationToken ct)=>remote.Post<MultiplayerResult>("v1/tables/create",new MultiplayerCreate(request.Id,request.ProtocolVersion,request.Format,request.PlayerCount,Deck(store,request.DeckId,request.DeckRevision)),ct));
        app.MapPost("/api/multiplayer/join",(LocalPrivateJoin request,LocalStore store,MultiplayerClient remote,CancellationToken ct)=>remote.Post<MultiplayerResult>("v1/tables/join",new MultiplayerJoin(request.Id,request.ProtocolVersion,request.Invite,Deck(store,request.DeckId,request.DeckRevision)),ct));
        app.MapPost("/api/multiplayer/preview",(MultiplayerPreviewRequest request,MultiplayerClient remote,CancellationToken ct)=>remote.Post<MultiplayerInvitePreview>("v1/tables/preview",request,ct));
        AccountClientEndpoints.Map(app);
        app.MapPost("/api/multiplayer/control",(MultiplayerControl request,MultiplayerClient remote,CancellationToken ct)=>remote.Post<MultiplayerResult>("v1/tables/control",request,ct));
    }
}
