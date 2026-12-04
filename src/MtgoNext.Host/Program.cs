using System.Threading.Channels;
using MtgoNext.Domain;
using MtgoNext.Mock;
using MtgoNext.XMage;
using MtgoNext.Host.Security;
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls("http://127.0.0.1:5274");
builder.WebHost.ConfigureKestrel(options=>{options.Limits.MaxConcurrentConnections=64;options.Limits.MaxRequestBodySize=65536;options.Limits.RequestHeadersTimeout=TimeSpan.FromSeconds(10);options.Limits.KeepAliveTimeout=TimeSpan.FromSeconds(30);});
builder.Logging.ClearProviders(); builder.Logging.AddJsonConsole();
builder.Services.AddProblemDetails();
builder.Services.AddSingleton(new ReplayAdapter(Path.Combine(AppContext.BaseDirectory, "fixtures", "match.json"),
    builder.Configuration["DeckPath"] ?? Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "../../.local/deck.json"))));
builder.Services.AddSingleton<SnapshotBus>();
var bridgeCredentialPath = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "../../.local/xmage-private/credentials.json"));
builder.Services.AddSingleton(new XMageAdapter(new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5280/"), Timeout = Timeout.InfiniteTimeSpan }, () => BridgeCredentials.Load(bridgeCredentialPath)));
var app = builder.Build();
using var access = new LocalAccess();
var accessDirectory=Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath,"../../.local/app-private"));
app.Lifetime.ApplicationStarted.Register(()=>access.Publish(accessDirectory));
var streams=new SemaphoreSlim(8);
app.Use(async (context, next) =>
{
    if(!context.Request.Path.StartsWithSegments("/api")){await next(context);return;}
    context.Response.Headers.CacheControl="no-store";
    var bodyLimit=context.Request.Path.StartsWithSegments("/api/xmage")?8192L:65536L;
    if(context.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>() is {IsReadOnly:false} size)size.MaxRequestBodySize=bodyLimit;
    if(context.Request.ContentLength>bodyLimit){context.Response.StatusCode=413;return;}
    var origin=context.Request.Headers.Origin.Count==0?null:context.Request.Headers.Origin.ToString();
    if(!LocalAccess.Allowed(context.Request.Host.Value,origin,context.Request.Headers["Sec-Fetch-Site"])||context.Request.QueryString.HasValue){context.Response.StatusCode=403;return;}
    var automation=access.Automation(context.Request.Headers.Authorization);
    if(context.Request.Path=="/api/auth/pair"){
        if(context.Request.Method!="POST"||!context.Request.HasJsonContentType()||origin is null){context.Response.StatusCode=403;return;}
        var cookie=access.Pair(context.Request.Headers["X-MTGO-Pairing"],context.Request.Cookies[LocalAccess.CookieName]);
        if(cookie is null){context.Response.StatusCode=401;return;}
        context.Response.Cookies.Append(LocalAccess.CookieName,cookie,new CookieOptions{HttpOnly=true,SameSite=SameSiteMode.Strict,Path="/api",MaxAge=TimeSpan.FromHours(8),IsEssential=true});
        await context.Response.WriteAsJsonAsync(new {paired=true});return;
    }
    if(context.Request.Path=="/api/auth/grant"){
        if(!automation){context.Response.StatusCode=401;return;}
        if(context.Request.Method!="POST"||!context.Request.HasJsonContentType()){context.Response.StatusCode=405;return;}
        await context.Response.WriteAsJsonAsync(new {pairingCode=access.IssueGrant()});return;
    }
    var session=context.Request.Cookies[LocalAccess.CookieName];
    if(!automation&&!access.Browser(session)){context.Response.StatusCode=401;await context.Response.WriteAsJsonAsync(new {error="Local session requires pairing. Run scripts/Open-Client.ps1."});return;}
    if(!automation&&context.Request.Method!="GET"&&origin is null){context.Response.StatusCode=403;return;}
    if(context.Request.Path=="/api/auth/logout"){
        if(context.Request.Method!="POST"||!context.Request.HasJsonContentType()){context.Response.StatusCode=405;return;}
        access.Revoke(session);context.Response.Cookies.Delete(LocalAccess.CookieName,new CookieOptions{Path="/api"});context.Response.StatusCode=204;return;
    }
    var stream=context.Request.Path.Value?.EndsWith("/events",StringComparison.Ordinal)==true;
    if(stream&&!streams.Wait(0)){context.Response.StatusCode=429;return;}
    using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted,app.Lifetime.ApplicationStopping);
    if(stream){lifetime.CancelAfter(TimeSpan.FromSeconds(30));context.RequestAborted=lifetime.Token;}
    try{await next(context);}catch(OperationCanceledException)when(lifetime.IsCancellationRequested){}finally{if(stream)streams.Release();}
});
app.UseExceptionHandler();
app.Use(async (context, next) =>
{
    try { await next(context); }
    catch (Exception error) when (context.Request.Path.StartsWithSegments("/api/xmage") &&
        error is HttpRequestException or InvalidDataException or System.Text.Json.JsonException or OperationCanceledException)
    {
        app.Logger.LogWarning("Local XMage bridge unavailable or invalid ({ErrorType})",error.GetType().Name);
        if (!context.Response.HasStarted && !context.RequestAborted.IsCancellationRequested)
        {
            context.Response.StatusCode = 503;
            await context.Response.WriteAsJsonAsync(new { error = "XMage bridge unavailable. Start the isolated server and bridge; mock mode remains available." });
        }
    }
});
// Mutations are same-origin JSON only. No credentials, CORS grants or remote bindings.
app.Use(async (context, next) =>
{
    if (context.Request.Method == "POST" && (!context.Request.HasJsonContentType() || (context.Request.Headers.Origin.Count > 0 && context.Request.Headers.Origin != "http://localhost:4200" && context.Request.Headers.Origin != "http://127.0.0.1:5274"))) { context.Response.StatusCode = 403; return; }
    await next(context);
});
app.MapGet("/api/state", (ReplayAdapter a) => a.Snapshot);
app.MapGet("/api/session", (ReplayAdapter a) => a.Status);
app.MapGet("/api/collection", (ReplayAdapter a) => a.Collection);
app.MapGet("/api/deck", (ReplayAdapter a) => a.ReadDeck());
app.MapGet("/api/xmage/state", (XMageAdapter adapter, CancellationToken ct) => adapter.ReadAsync(ct));
app.MapPost("/api/xmage/commands", (GameCommand command, XMageAdapter adapter, CancellationToken ct) => adapter.DispatchAsync(command, ct));
app.MapGet("/api/xmage/events", async (HttpContext context, XMageAdapter adapter) =>
{
    context.Response.ContentType = "text/event-stream";
    context.Response.Headers.CacheControl = "no-cache";
    await foreach (var state in adapter.WatchAsync(context.RequestAborted))
    {
        await context.Response.WriteAsync("data: " + System.Text.Json.JsonSerializer.Serialize(state, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)) + "\n\n", context.RequestAborted);
        await context.Response.Body.FlushAsync(context.RequestAborted);
    }
});
app.MapPost("/api/deck", (Deck d, ReplayAdapter a) => { try { return Results.Ok(a.SaveDeck(d)); } catch (ArgumentException e) { return Results.BadRequest(new { error = e.Message }); } });
app.MapPost("/api/commands", async (GameCommand command, ReplayAdapter a, SnapshotBus bus, ILogger<Program> log, CancellationToken ct) =>
{
    var result = await a.DispatchAsync(command, ct);
    log.LogInformation("Mock command {CommandId} accepted={Accepted} sequence={Sequence}", command.Id, result.Accepted, result.Snapshot.Sequence);
    if (result.Accepted) bus.Publish(result.Snapshot);
    return Results.Ok(result);
});
app.MapGet("/api/events", async (HttpContext context, ReplayAdapter a, SnapshotBus bus) =>
{
    context.Response.ContentType = "text/event-stream"; context.Response.Headers.CacheControl = "no-cache";
    var (id, reader) = bus.Subscribe();
    try
    {
        await Send(a.Snapshot);
        await foreach (var state in reader.ReadAllAsync(context.RequestAborted)) await Send(state);
    }
    finally { bus.Unsubscribe(id); }
    async Task Send(GameSnapshot s) { await context.Response.WriteAsync("data: " + System.Text.Json.JsonSerializer.Serialize(s, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)) + "\n\n", context.RequestAborted); await context.Response.Body.FlushAsync(context.RequestAborted); }
});
app.Run();
sealed class SnapshotBus
{
    private readonly object gate = new(); private readonly Dictionary<Guid, Channel<GameSnapshot>> subscribers = new();
    private long publishedSequence = -1;
    public (Guid, ChannelReader<GameSnapshot>) Subscribe() { lock (gate) { var id = Guid.NewGuid(); var channel = Channel.CreateBounded<GameSnapshot>(new BoundedChannelOptions(1) { FullMode = BoundedChannelFullMode.DropOldest }); subscribers.Add(id, channel); return (id, channel.Reader); } }
    public void Unsubscribe(Guid id) { lock (gate) { if (subscribers.Remove(id, out var c)) c.Writer.TryComplete(); } }
    public void Publish(GameSnapshot state)
    {
        lock (gate)
        {
            // Concurrent requests and duplicate receipts may finish out of order.
            if (state.Sequence <= publishedSequence) return;
            publishedSequence = state.Sequence;
            foreach (var channel in subscribers.Values) channel.Writer.TryWrite(state);
        }
    }
}
