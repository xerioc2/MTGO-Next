using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Security.Authentication;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using MtgoNext.Domain;
using MtgoNext.Multiplayer.Server;
using MtgoNext.Sdk.Multiplayer;

var builder=WebApplication.CreateBuilder(args);builder.Logging.ClearProviders();
var data=Path.GetFullPath(builder.Configuration["data"]??throw new ArgumentException("Missing owned service run directory"));
var assets=Path.GetFullPath(builder.Configuration["assets"]??throw new ArgumentException("Missing runtime assets"));
var certificates=Path.GetFullPath(builder.Configuration["certificate-root"]??throw new ArgumentException("Missing private certificate directory"));
var lanText=builder.Configuration["lan-address"];var lan=string.IsNullOrEmpty(lanText)?null:LanPolicy.Select(lanText);var lanIp=lan is null?null:IPAddress.Parse(lan.Address);
var lanPort=LanPolicy.Port(builder.Configuration.GetValue<int?>("lan-port")??5443);
if(lan is not null)certificates=Path.Combine(certificates,"lan-"+lan.Address.Replace('.','-'));
var material=ServiceCertificates.Load(certificates,lanIp);using var certificate=material.Leaf;
var address=new Uri("https://127.0.0.1:5443/");var fingerprint=Convert.ToHexString(SHA256.HashData(certificate.RawData)).ToLowerInvariant();
var advertised=lan is null?address:new Uri($"https://{lan.Address}:{lanPort}/");
builder.WebHost.ConfigureKestrel(options=>{foreach(var bind in lanIp is null?new[]{(Address:IPAddress.Loopback,Port:5443)}:new[]{(Address:IPAddress.Loopback,Port:5443),(Address:lanIp,Port:lanPort)})options.Listen(bind.Address,bind.Port,listen=>listen.UseHttps(https=>{https.ServerCertificate=certificate;https.SslProtocols=SslProtocols.Tls12|SslProtocols.Tls13;}));options.Limits.MaxConcurrentConnections=64;options.Limits.MaxRequestBodySize=131072;options.Limits.MaxRequestHeadersTotalSize=16384;options.Limits.RequestHeadersTimeout=TimeSpan.FromSeconds(10);options.Limits.KeepAliveTimeout=TimeSpan.FromSeconds(30);});
builder.Services.ConfigureHttpJsonOptions(o=>{o.SerializerOptions.UnmappedMemberHandling=JsonUnmappedMemberHandling.Disallow;o.SerializerOptions.MaxDepth=32;});
builder.Services.AddRateLimiter(o=>{o.RejectionStatusCode=429;o.GlobalLimiter=PartitionedRateLimiter.Create<HttpContext,string>(_=>RateLimitPartition.GetFixedWindowLimiter("controlled-loopback",_=>new(){PermitLimit=200,Window=TimeSpan.FromSeconds(1),QueueLimit=0}));o.AddFixedWindowLimiter("bootstrap",x=>{x.PermitLimit=30;x.Window=TimeSpan.FromMinutes(1);x.QueueLimit=0;});});
var state=new ServiceState(data,builder.Configuration["persistent-root"]);
var keyRoot=Path.Combine(state.PersistentPath,"keys");PrivateMultiplayerFiles.Secure(keyRoot);
if(!OperatingSystem.IsWindows())throw new PlatformNotSupportedException("Private account keys require Windows DPAPI.");
builder.Services.AddDataProtection().SetApplicationName("MTGO Next private server accounts v1").PersistKeysToFileSystem(new DirectoryInfo(keyRoot)).ProtectKeysWithDpapi();
builder.Services.AddSingleton(state);builder.Services.AddSingleton<AccountSessions>();
builder.Services.AddIdentityCore<PrivateAccount>(o=>{o.User.AllowedUserNameCharacters="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-";o.Password.RequiredLength=12;o.Password.RequireDigit=false;o.Password.RequireLowercase=false;o.Password.RequireUppercase=false;o.Password.RequireNonAlphanumeric=false;o.Lockout.MaxFailedAccessAttempts=5;o.Lockout.DefaultLockoutTimeSpan=TimeSpan.FromMinutes(5);}).AddUserStore<PrivateUserStore>();
builder.Services.Configure<PasswordHasherOptions>(o=>o.IterationCount=210000);
builder.Services.AddAuthentication().AddBearerToken(AccountSessions.Scheme,o=>o.BearerTokenExpiration=TimeSpan.FromHours(8));
using var peers=new NativePeers(state,assets);var lobby=new LobbyService(state,peers);var persistentLobbies=new PersistentLobbies(state,peers);
builder.Services.AddSingleton(sp=>new CompetitionService(state,new NativeCompetitionEngine(state,peers,assets),sp.GetRequiredService<CompetitionBroadcasts>()));builder.Services.AddHostedService<CompetitionWorker>();
builder.Services.AddSingleton(new LeagueService(state,new NativeCompetitionEngine(state,peers,assets)));builder.Services.AddHostedService<LeagueWorker>();
builder.Services.AddSingleton(new CompetitionSpectators(state,peers,assets));builder.Services.AddHostedService<SpectatorWorker>();
builder.Services.AddSingleton<CompetitionBroadcasts>(services=>new(state,new NativeBroadcasts(state,peers,assets),services.GetRequiredService<CompetitionSpectators>()));builder.Services.AddHostedService<BroadcastWorker>();
var app=builder.Build();var sessions=app.Services.GetRequiredService<AccountSessions>();
var playerLimits=new System.Collections.Concurrent.ConcurrentDictionary<Guid,TokenBucketRateLimiter>();
app.Lifetime.ApplicationStarted.Register(()=>PrivateMultiplayerFiles.Write(Path.Combine(data,"control.json"),JsonSerializer.Serialize(new{api=address.AbsoluteUri,advertisedAddress=advertised.AbsoluteUri,lanInterface=lan,fingerprint,certificatePem=material.AuthorityPem,operatorToken=state.Database.OperatorToken,pid=Environment.ProcessId,protocolVersion=1})));
app.UseRateLimiter();
app.Use(async(context,next)=>{
    context.Response.Headers.CacheControl="no-store";context.Response.Headers["X-Content-Type-Options"]="nosniff";
    var local=IPAddress.IsLoopback(context.Connection.LocalIpAddress!);var correctHost=context.Request.Host.Value==(local?address:advertised).Authority;
    if(!context.Request.IsHttps||!correctHost||!local&&(lan is null||!lan.Contains(context.Connection.RemoteIpAddress))||context.Request.QueryString.HasValue||context.Request.Headers.ContainsKey("Origin")||context.Request.Headers.Authorization.Count>1){context.Response.StatusCode=403;return;}
    if(context.Request.Method!="GET"&&!context.Request.HasJsonContentType()){context.Response.StatusCode=415;return;}
    var path=context.Request.Path.Value??"";var auth=context.Request.Headers.Authorization.ToString();var token=auth.StartsWith("Bearer ",StringComparison.Ordinal)?auth[7..]:null;
    if(ServiceRoutes.Operator(path)){if(!local){context.Response.StatusCode=404;return;}if(!state.Operator(token)){context.Response.StatusCode=401;return;}}
    else if(!new[]{"/v1/session","/v1/health","/v1/accounts/register","/v1/accounts/sign-in"}.Contains(path.TrimEnd('/'),StringComparer.OrdinalIgnoreCase)){
        var authenticated=await context.AuthenticateAsync(AccountSessions.Scheme);var p=authenticated.Succeeded?sessions.Authenticate(authenticated.Principal!):state.Authenticate(token);if(p is null){context.Response.StatusCode=401;await context.Response.WriteAsJsonAsync(new{code="player_authentication_required",error="Player access is missing, revoked or expired. Sign in again with the same account to recover an owned living seat."});return;}using var admission=playerLimits.GetOrAdd(p.Id,_=>new(new TokenBucketRateLimiterOptions{TokenLimit=40,TokensPerPeriod=20,ReplenishmentPeriod=TimeSpan.FromSeconds(1),AutoReplenishment=true,QueueLimit=0})).AttemptAcquire();if(!admission.IsAcquired){context.Response.StatusCode=429;return;}context.Items["player"]=p;if(p.AccountSessionId is { } sid){context.Items["accountSession"]=sid;context.Items["revocation"]=sessions.Revocation(sid);}
    }
    try{await next(context);}catch(UnauthorizedAccessException){if(!context.Response.HasStarted)context.Response.StatusCode=404;}
    catch(HttpRequestException e)when(e.StatusCode==System.Net.HttpStatusCode.NotFound){if(!context.Response.HasStarted){context.Response.StatusCode=404;await context.Response.WriteAsJsonAsync(new{code="game_not_started",error="No authorized native game view is available yet"});}}
    catch(ArgumentException){if(!context.Response.HasStarted){context.Response.StatusCode=400;await context.Response.WriteAsJsonAsync(new{error="Invalid multiplayer request"});}}
    catch(Exception e)when(e is HttpRequestException or IOException or InvalidDataException or JsonException or InvalidOperationException or OperationCanceledException){if(!context.Response.HasStarted&&!context.RequestAborted.IsCancellationRequested){context.Response.StatusCode=503;await context.Response.WriteAsJsonAsync(new{error="Shared service or native player unavailable. Synchronize; no uncertain command was replayed."});}}
});
PlayerLease Player(HttpContext c)=>(PlayerLease)c.Items["player"]!;
app.MapGet("/v1/health",()=>new{protocolVersion=1,controlledLoopback=lan is null,privateLan=lan is not null,serviceRunId=Path.GetFileName(data),persistentAccounts=true,privateLobbies=true});
app.MapGet("/v1/presence",()=>new{connected=true});
app.MapPost("/control/code",(AccessCodeRequest request)=>new{connectionCode=PlayerConnection.Encode(advertised,fingerprint,state.IssueCode(request.Seconds)),expiresInSeconds=request.Seconds});
app.MapGet("/control/status",()=>new{protocolVersion=1,players=state.Database.Players.Count,tables=state.Database.Tables.Select(t=>new{t.Id,t.Status,t.Format,t.PlayerCount}),pid=Environment.ProcessId});
app.MapPost("/v1/session",async(PlayerAccess request,CancellationToken ct)=>{
    if(request.ProtocolVersion!=1)throw new ArgumentException();await state.Mutations.WaitAsync(ct);try{var issued=state.Redeem(request.Code,request.DisplayName);await peers.GetAsync(issued.Player,ct);return Results.Ok(new{protocolVersion=1,accessToken=issued.Token,identity=new MultiplayerIdentity(1,issued.Player.Id,issued.Player.DisplayName,issued.Player.ExpiresUtc,Path.GetFileName(data))});}finally{state.Mutations.Release();}
}).RequireRateLimiting("bootstrap");
app.MapGet("/v1/lobby",async(HttpContext c)=>{var p=Player(c);await lobby.Refresh(p,c.RequestAborted);return state.Lobby(p);});
app.MapGet("/v1/tables/{id:guid}",(Guid id,HttpContext c)=>{state.OwnedTable(Player(c),id);return state.Lobby(Player(c));});
app.MapPost("/v1/tables/create",(MultiplayerCreate request,HttpContext c)=>lobby.Create(Player(c),request,c.RequestAborted));
app.MapPost("/v1/tables/join",(MultiplayerJoin request,HttpContext c)=>lobby.Join(Player(c),request,c.RequestAborted));
app.MapPost("/v1/tables/preview",(MultiplayerPreviewRequest request)=>{if(request.ProtocolVersion!=1||!PlayerConnection.Token(request.Invite))throw new ArgumentException();lock(state.Gate){var t=state.Database.Tables.SingleOrDefault(t=>t.Invite==request.Invite&&t.InviteExpiresUtc>DateTimeOffset.UtcNow&&t.Status=="lobby")??throw new UnauthorizedAccessException();return new MultiplayerInvitePreview(1,t.Format,t.PlayerCount,Math.Max(0,t.PlayerCount-t.Members.Count),t.InviteExpiresUtc);}});
app.MapPost("/v1/tables/control",(MultiplayerControl request,HttpContext c)=>state.OwnedTable(Player(c),request.TableId).Persistent?persistentLobbies.Control(Player(c),request,c.RequestAborted):lobby.Control(Player(c),request,c.RequestAborted));
PrivateAccountEndpoints.Map(app,state,sessions);
persistentLobbies.Map(app);
app.Services.GetRequiredService<CompetitionService>().Map(app);
app.Services.GetRequiredService<LeagueService>().Map(app);
app.Services.GetRequiredService<CompetitionSpectators>().Map(app);
app.Services.GetRequiredService<CompetitionBroadcasts>().Map(app);
EngineEndpoints.Map(app,state,peers);
await app.RunAsync();
record AccessCodeRequest(int Seconds=600);
record PlayerAccess(int ProtocolVersion,string Code,string DisplayName);
