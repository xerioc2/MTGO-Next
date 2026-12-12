using System.Threading.Channels;
using MtgoNext.Domain;
using MtgoNext.Mock;
using MtgoNext.XMage;
using MtgoNext.Data;
using MtgoNext.Host.Security;
using MtgoNext.Application;
using MtgoNext.Host.Multiplayer;
var builder = WebApplication.CreateBuilder(args);
var storage=new ApplicationStorage(builder.Environment.ContentRootPath,builder.Configuration["AppDataRoot"]);
var multiplayerClient=string.Equals(builder.Configuration["RemoteClient"],"true",StringComparison.OrdinalIgnoreCase);
var desktopOrigin=multiplayerClient?builder.Configuration["DesktopOrigin"]??throw new ArgumentException("Missing desktop origin"):"http://localhost:4200";
builder.WebHost.UseUrls(multiplayerClient?"http://127.0.0.1:0":"http://127.0.0.1:5274");
builder.Services.AddSingleton(new MultiplayerClient(Path.GetDirectoryName(storage.Resolve("library.sqlite"))!,multiplayerClient));
builder.Services.AddHostedService<MultiplayerPresence>();
builder.WebHost.ConfigureKestrel(options=>{options.Limits.MaxConcurrentConnections=64;options.Limits.MaxRequestBodySize=65536;options.Limits.RequestHeadersTimeout=TimeSpan.FromSeconds(10);options.Limits.KeepAliveTimeout=TimeSpan.FromSeconds(30);});
builder.Logging.ClearProviders(); builder.Logging.AddJsonConsole();
builder.Services.AddProblemDetails();
builder.Services.AddSingleton(new ReplayAdapter(Path.Combine(AppContext.BaseDirectory, "fixtures", "match.json"),
    builder.Configuration["DeckPath"] ?? storage.Resolve("deck.json")));
builder.Services.AddSingleton<SnapshotBus>();
builder.Services.AddSingleton(services=>{
    var path=builder.Configuration["LibraryPath"]??storage.Resolve("library.sqlite");
    var store=new LocalStore(path);store.Seed(MockCatalog.Cards);
    var nativeCatalog=Path.Combine(AppContext.BaseDirectory,"catalog","xmage.ndjson");if(File.Exists(nativeCatalog))store.ImportEngineCatalog(nativeCatalog);
    store.MigrateLegacy(builder.Configuration["DeckPath"]??storage.Resolve("deck.json"));
    store.SeedPlayableDecks();store.SeedReliabilityDecks();return store;
});
var bridgeCredentialPath=storage.Resolve("xmage-private/credentials.json");
var traceDirectory=storage.Trace(builder.Configuration["DecisionTracePath"]);
builder.Services.AddSingleton<IDecisionTrace>(new BoundedDecisionTrace(traceDirectory));
builder.Services.AddSingleton(services=>new XMageAdapter(new HttpClient { BaseAddress = new Uri("http://127.0.0.1:5280/"), Timeout = Timeout.InfiniteTimeSpan }, () => BridgeCredentials.Load(bridgeCredentialPath),services.GetRequiredService<IDecisionTrace>()));
var app = builder.Build();
using var access = new LocalAccess();
var accessDirectory=storage.Resolve("app-private");
app.Lifetime.ApplicationStarted.Register(()=>access.Publish(accessDirectory,app.Urls.Single()));
var streams=new SemaphoreSlim(8);
app.Use(async (context, next) =>
{
    if(!context.Request.Path.StartsWithSegments("/api")){await next(context);return;}
    context.Response.Headers.CacheControl="no-store";
    var bodyLimit=context.Request.Path.StartsWithSegments("/api/xmage")?8192L:65536L;
    if(context.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>() is {IsReadOnly:false} size)size.MaxRequestBodySize=bodyLimit;
    if(context.Request.ContentLength>bodyLimit){context.Response.StatusCode=413;return;}
    var origin=context.Request.Headers.Origin.Count==0?null:context.Request.Headers.Origin.ToString();
    if(!(multiplayerClient?LocalAccess.AllowedDesktop(context.Request.Host.Value,origin,context.Request.Headers["Sec-Fetch-Site"],desktopOrigin,context.Connection.LocalPort):LocalAccess.Allowed(context.Request.Host.Value,origin,context.Request.Headers["Sec-Fetch-Site"]))||context.Request.QueryString.HasValue){context.Response.StatusCode=403;return;}
    var automation=access.Automation(context.Request.Headers.Authorization);
    var remoteClient=context.RequestServices.GetRequiredService<MtgoNext.Host.Multiplayer.MultiplayerClient>();
    if(context.Request.Path=="/api/auth/broadcast"){
        if(!automation||context.Request.Method!="POST"||!context.Request.HasJsonContentType()){context.Response.StatusCode=403;return;}
        var requested=await context.Request.ReadFromJsonAsync<BroadcastWindowGrant>(context.RequestAborted)??throw new ArgumentException();
        try{await remoteClient.Get<BroadcastView>($"v1/competitions/{requested.CompetitionId}/broadcast/view",context.RequestAborted);}catch(Exception ex)when(ex is HttpRequestException or ArgumentException or InvalidOperationException){context.Response.StatusCode=403;return;}
        await context.Response.WriteAsJsonAsync(new{cookie=access.IssueBroadcast(requested.CompetitionId,remoteClient.AccessEpoch)});return;
    }
    if(context.Request.Path=="/api/auth/broadcast/close"){
        if(!automation||context.Request.Method!="POST"||!context.Request.HasJsonContentType()){context.Response.StatusCode=403;return;}
        var requested=await context.Request.ReadFromJsonAsync<BroadcastWindowClose>(context.RequestAborted)??throw new ArgumentException();
        if(access.RevokeBroadcast(requested.Cookie,remoteClient.AccessEpoch) is {} eventId)try{var view=await remoteClient.Get<BroadcastView>($"v1/competitions/{eventId}/broadcast/view",context.RequestAborted);if(view.SessionId is {} sid)await remoteClient.Post<BroadcastResponse>($"v1/competitions/{eventId}/broadcast/control",new BroadcastCommand(Guid.NewGuid(),1,eventId,Guid.Empty,"close",sid),context.RequestAborted);}catch(Exception ex)when(ex is HttpRequestException or ArgumentException or InvalidOperationException){}
        context.Response.StatusCode=204;return;
    }
    if(context.Request.Path=="/api/auth/pair"){
        if(context.Request.Method!="POST"||!context.Request.HasJsonContentType()||origin is null){context.Response.StatusCode=403;return;}
        var cookie=access.Pair(context.Request.Headers["X-MTGO-Pairing"],context.Request.Cookies[LocalAccess.CookieName]);
        if(cookie is null){context.Response.StatusCode=401;await context.Response.WriteAsJsonAsync(new{code="pairing_required",error="Browser pairing grant is invalid or expired. Run scripts/Open-Client.ps1."});return;}
        context.Response.Cookies.Append(LocalAccess.CookieName,cookie,new CookieOptions{HttpOnly=true,SameSite=SameSiteMode.Strict,Path="/api",MaxAge=TimeSpan.FromHours(8),IsEssential=true});
        await context.Response.WriteAsJsonAsync(new {paired=true});return;
    }
    if(context.Request.Path=="/api/auth/grant"){
        if(!automation){context.Response.StatusCode=401;return;}
        if(context.Request.Method!="POST"||!context.Request.HasJsonContentType()){context.Response.StatusCode=405;return;}
        await context.Response.WriteAsJsonAsync(new {pairingCode=access.IssueGrant()});return;
    }
    var session=context.Request.Cookies[LocalAccess.CookieName];
    if(!automation&&!access.Browser(session)&&!access.Broadcast(session,context.Request.Method,context.Request.Path.Value??"",remoteClient.AccessEpoch)){context.Response.StatusCode=401;await context.Response.WriteAsJsonAsync(new {code=string.IsNullOrEmpty(session)?"pairing_required":"authentication_expired",error="Local session requires pairing. Run scripts/Open-Client.ps1."});return;}
    if(!automation&&context.Request.Method!="GET"&&origin is null){context.Response.StatusCode=403;return;}
    if(context.Request.Path=="/api/auth/logout"){
        if(context.Request.Method!="POST"||!context.Request.HasJsonContentType()){context.Response.StatusCode=405;return;}
        access.Revoke(session);context.Response.Cookies.Delete(LocalAccess.CookieName,new CookieOptions{Path="/api"});context.Response.StatusCode=204;return;
    }
    var stream=context.Request.Path.Value?.EndsWith("/events",StringComparison.Ordinal)==true;
    if(stream&&!streams.Wait(0)){context.Response.StatusCode=429;return;}
    var browserAborted=context.RequestAborted;using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(browserAborted,app.Lifetime.ApplicationStopping);
    if(stream){lifetime.CancelAfter(TimeSpan.FromSeconds(30));context.RequestAborted=lifetime.Token;}
    try{await next(context);}catch(OperationCanceledException)when(lifetime.IsCancellationRequested){}finally{context.RequestAborted=browserAborted;try{if(stream&&context.Request.Path=="/api/xmage/events"&&lifetime.IsCancellationRequested)await SseRotation.RenewAsync(context,browserAborted,app.Lifetime.ApplicationStopping,true,access.Automation(context.Request.Headers.Authorization)||access.Browser(session));}finally{if(stream)streams.Release();}}
});
app.UseExceptionHandler();
app.Use(async (context, next) =>
{
    try { await next(context); }
    catch (Exception error) when (context.Request.Path.StartsWithSegments("/api/xmage") &&
        error is HttpRequestException or IOException or InvalidDataException or System.Text.Json.JsonException or OperationCanceledException)
    {
        if(context.Request.Path=="/api/xmage/state"&&error is HttpRequestException{StatusCode:System.Net.HttpStatusCode.NotFound}&&!context.Response.HasStarted){
            context.Response.StatusCode=404;await context.Response.WriteAsJsonAsync(new{code="game_not_started",error="No active XMage game. The local match lobby is available separately."});return;
        }
        app.Logger.LogWarning("Local XMage bridge unavailable or invalid ({ErrorType})",error.GetType().Name);
        if (!context.Response.HasStarted && !context.RequestAborted.IsCancellationRequested)
        {
            context.Response.StatusCode = 503;
            var message="XMage bridge unavailable. Start the isolated server and bridge; mock mode remains available.";
            try{var path=Path.Combine(Path.GetDirectoryName(bridgeCredentialPath)!,"lifecycle.json");if(File.Exists(path)&&new FileInfo(path).Length<4096){using var status=System.Text.Json.JsonDocument.Parse(File.ReadAllText(path));if(status.RootElement.GetProperty("reason").GetString()=="engineLost"&&DateTimeOffset.TryParse(status.RootElement.GetProperty("utc").GetString(),out var ended)&&DateTimeOffset.UtcNow-ended<TimeSpan.FromMinutes(10))message="The XMage rules-engine process terminated. The active match was lost. Start a new local session; UI snapshots cannot restore the engine.";}}catch(IOException){}catch(System.Text.Json.JsonException){}catch(KeyNotFoundException){}
            await context.Response.WriteAsJsonAsync(new { code="engine_unavailable",error = message });
        }
    }
});
// Mutations are same-origin JSON only. No credentials, CORS grants or remote bindings.
app.Use(async (context, next) =>
{
    if (context.Request.Method == "POST" && (!context.Request.HasJsonContentType() || (context.Request.Headers.Origin.Count > 0 && !(multiplayerClient?LocalAccess.AllowedDesktop(context.Request.Host.Value,context.Request.Headers.Origin,context.Request.Headers["Sec-Fetch-Site"],desktopOrigin,context.Connection.LocalPort):LocalAccess.Allowed(context.Request.Host.Value,context.Request.Headers.Origin,context.Request.Headers["Sec-Fetch-Site"]))))) { context.Response.StatusCode = 403; return; }
    await next(context);
});
app.Use(async(context,next)=>{
    try{if(multiplayerClient&&context.Request.Path.StartsWithSegments("/api/xmage")){await context.RequestServices.GetRequiredService<MultiplayerClient>().ForwardEngine(context);return;}await next(context);}
    catch(Exception error)when((context.Request.Path.StartsWithSegments("/api/multiplayer")||context.Request.Path.StartsWithSegments("/api/competitions")||context.Request.Path.StartsWithSegments("/api/leagues")||context.Request.Path.StartsWithSegments("/api/profiles"))&&error is ArgumentException or InvalidOperationException or HttpRequestException or IOException){if(!context.Response.HasStarted){context.Response.StatusCode=error is ArgumentException?400:503;await context.Response.WriteAsJsonAsync(new{error=error is ArgumentException or InvalidOperationException?error.Message:"Private service unavailable. Reconnect without replaying uncertain commands."});}}
});
MultiplayerClientEndpoints.Map(app);
app.MapGet("/api/state", (ReplayAdapter a) => a.Snapshot);
app.MapGet("/api/session", (ReplayAdapter a) => a.Status);
app.MapGet("/api/collection", (ReplayAdapter a) => a.Collection);
app.MapGet("/api/deck", (ReplayAdapter a) => a.ReadDeck());
app.MapGet("/api/decks",(LocalStore store)=>store.ReadLibrary());
app.MapPost("/api/cards/search",(CatalogQuery query,LocalStore store)=>{
    try{return Results.Ok(store.Search(query));}catch(ArgumentException error){return Results.BadRequest(new{error=error.Message});}
});
app.MapGet("/api/cards/status",(LocalStore store)=>store.Status());
app.MapGet("/api/constructed-formats",()=>ConstructedFormats.Names);
app.MapPost("/api/cards/inspect",(CardLookup lookup,LocalStore store)=>{
    var card=store.Get(lookup.Id);return card is null?Results.NotFound():Results.Ok(card);
});
app.MapGet("/api/decks/{id:guid}",(Guid id,LocalStore store)=>{
    var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==id);if(deck is null)return Results.NotFound();
    return Results.Ok(new{deck,cards=deck.Entries.Select(e=>{var stored=store.Get(e.CardId)!;var c=stored.Source=="mock"?store.FindName(stored.Name)??stored:stored;return new{e.CardId,c.Name,c.ManaCost,c.TypeLine,c.OracleText,c.Colors,c.ColorIdentity,stored.SetCode,stored.CollectorNumber,e.Quantity,e.Sideboard,e.Role};})});
});
app.MapPost("/api/decks/create",(DeckCreate input,LocalStore store)=>{
    try{return Results.Ok(store.CreateWithEntries(input.Name,ConstructedFormats.Require(input.Format),"",[]));}catch(ArgumentException error){return Results.BadRequest(new{error=error.Message});}
});
app.MapPost("/api/decks/review",(DeckImport input,LocalStore store)=>Results.Ok(DeckText.Review(input.Text,store,input.Syntax)));
app.MapPost("/api/decks/validate",async(DeckPreflightRequest request,LocalStore store,XMageAdapter adapter,CancellationToken ct)=>{
    if(!ConstructedFormats.Names.Contains(request.Format))return Results.BadRequest(new{error="Unsupported format. Choose an available constructed or Commander workflow."});
    var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==request.DeckId);
    if(deck is null||deck.Revision!=request.DeckRevision)return Results.Conflict(new{error="This saved deck changed. Reload and check its current revision."});
    try{
        var entries=deck.Entries.Select(e=>{var c=store.Get(e.CardId)??throw new ArgumentException("A saved printing is missing. Replace that entry from the installed catalog.");return new EngineDeckEntry(c.Name,c.SetCode,c.CollectorNumber,e.Quantity,e.Sideboard,DeckRoles.Region(e));}).ToArray();
        var validation=await adapter.ValidateDeckAsync(request.Format,entries,ct);
        if(store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==request.DeckId)?.Revision!=request.DeckRevision)return Results.Conflict(new{error="The deck changed during validation. Check the new saved revision."});
        return Results.Ok(new{deckId=deck.Id,deckRevision=deck.Revision,validation});
    }catch(ArgumentException e){return Results.BadRequest(new{error=e.Message});}
    catch(Exception e)when(e is HttpRequestException or InvalidDataException or OperationCanceledException){return Results.Json(new{error="The native deck check could not finish. Check the local engine connection and try again explicitly. No game was started or action retried."},statusCode:503);}
});
app.MapPost("/api/decks/import",(DeckImport input,LocalStore store)=>{
    try{var entries=DeckText.Parse(input.Text,store,input.Syntax);return Results.Ok(store.CreateWithEntries(input.Name,ConstructedFormats.Require(input.Format),"Imported list",entries));}
    catch(ArgumentException error){return Results.BadRequest(new{error=error.Message});}
});
app.MapPost("/api/decks/from-draft",(Deck input,LocalStore store)=>{
    try{if(input.Entries.IsDefault)throw new ArgumentException("Missing deck entries");var draft=new LibraryDeck(Guid.NewGuid(),input.Name,"Modern","Copied from the current editor; original draft preserved.",false,input.Entries.ToArray(),1,DateTimeOffset.UtcNow.ToString("O"));
        // Validate all referenced identities before creating a saved deck.
        if(draft.Entries.Any(e=>e.Quantity<1||store.Get(e.CardId) is null))throw new ArgumentException("Unknown card or quantity");
        return Results.Ok(store.CreateWithEntries(draft.Name,draft.Format,draft.Description,draft.Entries));
    }catch(ArgumentException error){return Results.BadRequest(new{error=error.Message});}
});
app.MapPost("/api/decks/{id:guid}",(Guid id,LibraryDeck deck,LocalStore store)=>{
    if(id!=deck.Id)return Results.BadRequest(new{error="Deck ID mismatch"});
    try{return Results.Ok(store.Save(deck));}catch(MtgoNext.Application.RevisionConflictException error){return Results.Conflict(new{error=error.Message});}catch(ArgumentException error){return Results.BadRequest(new{error=error.Message});}
});
app.MapGet("/api/decks/{id:guid}/export",(Guid id,LocalStore store)=>{
    var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==id);return deck is null?Results.NotFound():Results.Ok(new{text=DeckText.Export(deck,store,true)});
});
app.MapPost("/api/decks/{id:guid}/duplicate",(Guid id,LocalStore store)=>{
    try{return Results.Ok(store.Duplicate(id));}catch(KeyNotFoundException error){return Results.NotFound(new{error=error.Message});}
});
app.MapPost("/api/decks/{id:guid}/active",(Guid id,LocalStore store)=>{
    try{store.SetActive(id);return Results.Ok(new{activeId=id});}catch(KeyNotFoundException error){return Results.NotFound(new{error=error.Message});}
});
app.MapPost("/api/decks/{id:guid}/delete",(Guid id,DeckDelete input,LocalStore store)=>{
    try{store.Delete(id,input.Revision);return Results.Ok(new{deleted=true});}catch(RevisionConflictException error){return Results.Conflict(new{error=error.Message});}
});
app.MapGet("/api/xmage/match",(XMageAdapter adapter,CancellationToken ct)=>adapter.ReadMatchAsync(ct));
app.MapGet("/api/xmage/limited",(XMageAdapter adapter,CancellationToken ct)=>adapter.ReadEventAsync(ct));
app.MapGet("/api/xmage/draft",(XMageAdapter adapter,CancellationToken ct)=>adapter.ReadDraftAsync(ct));
app.MapPost("/api/xmage/draft",(DraftPickCommand command,XMageAdapter adapter,CancellationToken ct)=>adapter.PickDraftCardAsync(command,ct));
app.MapGet("/api/limited-decks",(LocalStore store)=>store.ReadLimitedDecks());
app.MapPost("/api/limited-decks",async(ArchiveLimitedDeck command,XMageAdapter adapter,LocalStore store,CancellationToken ct)=>{
    try{return Results.Ok(store.SaveLimitedDeck(LimitedDeckCopies.Create(command,await adapter.ReadEventAsync(ct),DateTimeOffset.UtcNow)));}
    catch(ArgumentException error){return Results.BadRequest(new{error=error.Message});}
});
app.MapPost("/api/xmage/limited",(LimitedCommand command,XMageAdapter adapter,CancellationToken ct)=>adapter.ControlEventAsync(command,ct));
app.MapGet("/api/xmage/capabilities",(XMageAdapter adapter,CancellationToken ct)=>adapter.ReadCapabilitiesAsync(ct));
app.MapPost("/api/xmage/sideboard",(MatchDecision decision,XMageAdapter adapter,CancellationToken ct)=>adapter.SubmitMatchDecisionAsync(decision,ct));
app.MapPost("/api/xmage/recover",(EngineRecoveryRequest request,XMageAdapter adapter,CancellationToken ct)=>adapter.RequestRecoveryAsync(request,ct));
app.MapGet("/api/xmage/diagnostics",async(XMageAdapter adapter,IDecisionTrace trace,CancellationToken ct)=>{
    var bridge=await adapter.ReadDiagnosticsAsync(ct);using var process=System.Diagnostics.Process.GetCurrentProcess();
    return Results.Ok(new{bridge,api=new{managedBytes=GC.GetTotalMemory(false),privateBytes=process.PrivateMemorySize64,workingSetBytes=process.WorkingSet64,
        gen0Collections=GC.CollectionCount(0),gen1Collections=GC.CollectionCount(1),gen2Collections=GC.CollectionCount(2),subscriptions=8-streams.CurrentCount,decisionTracing=trace.Enabled,traceErrors=(trace as BoundedDecisionTrace)?.WriteErrors??0}});
});
app.MapPost("/api/xmage/match",async(MatchControl control,LocalStore store,XMageAdapter adapter,CancellationToken ct)=>{
    EngineDeckEntry[] entries=[];
    if(control.Operation=="start"){
        if(!ConstructedFormats.Names.Contains(control.Format))return Results.BadRequest(new{error="Unsupported format workflow"});
        if(control.PlayerCount is not (2 or 4)||control.Format!="Commander"&&control.PlayerCount!=2)return Results.BadRequest(new{error="This workflow supports two players, or two/four players for Commander."});
        var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==control.DeckId);
        if(deck is null||deck.Revision!=control.DeckRevision)return Results.Conflict(new{error="Saved deck changed or is unavailable. Reload the library."});
        entries=deck.Entries.Select(e=>{var c=store.Get(e.CardId)??throw new InvalidDataException("Saved printing missing");return new EngineDeckEntry(c.Name,c.SetCode,c.CollectorNumber,e.Quantity,e.Sideboard,DeckRoles.Region(e));}).ToArray();
    }
    return Results.Ok(await adapter.ControlMatchAsync(control,entries,ct));
});
app.MapGet("/api/xmage/state", (XMageAdapter adapter, CancellationToken ct) => adapter.ReadAsync(ct));
app.MapPost("/api/xmage/commands", (GameCommand command, XMageAdapter adapter, CancellationToken ct) => adapter.DispatchAsync(command, ct));
app.MapPost("/api/xmage/choices",(DecisionBrowse query,XMageAdapter adapter,CancellationToken ct)=>adapter.BrowseDecisionAsync(query,ct));
app.MapPost("/api/xmage/requests",(EngineRequestReply reply,XMageAdapter adapter,CancellationToken ct)=>adapter.ReplyToRequestAsync(reply,ct));
app.MapPost("/api/xmage/privacy",(HandPrivacyCommand command,XMageAdapter adapter,CancellationToken ct)=>adapter.RevokeHandPermissionsAsync(command,ct));
app.MapPost("/api/xmage/priority",(PriorityControl command,XMageAdapter adapter,CancellationToken ct)=>adapter.ControlPriorityAsync(command,ct));
app.MapPost("/api/xmage/triggers",(TriggerOrderControl command,XMageAdapter adapter,CancellationToken ct)=>adapter.ControlTriggerOrderAsync(command,ct));
app.MapGet("/api/xmage/events", async (HttpContext context, XMageAdapter adapter) =>
{
    context.Response.ContentType = "text/event-stream";
    context.Response.Headers.CacheControl = "no-cache";
    await foreach (var state in adapter.WatchAsync(context.RequestAborted))
    {
        await context.Response.WriteAsync("data: " + System.Text.Json.JsonSerializer.Serialize(state, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)) + "\n\n", context.RequestAborted);
        await context.Response.Body.FlushAsync(context.RequestAborted);
        adapter.Trace("api.sse_published",state,"written");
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
