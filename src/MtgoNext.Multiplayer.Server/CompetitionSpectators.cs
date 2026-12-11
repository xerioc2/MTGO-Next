using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Net.Http.Json;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

/// <summary>A separate native watcher and bounded, server-held public delay buffers. No player bridge views.</summary>
public sealed class CompetitionSpectators(ServiceState state,NativePeers peers,string assets) : IDisposable
{
    public static (Guid PairId,Guid Owner,CompetitionNativeBinding Binding)[] TrackedMatches(ServiceDatabase database)=>database.Competitions.SelectMany(e=>e.Pairings.Where(p=>p.Round==e.CurrentRound&&p.Status is "playing" or "complete"&&p.Binding?.Generation==database.Generation)).OrderBy(p=>p.Status=="playing"?0:1).Take(4).Select(p=>(p.Id,p.First,p.Binding!)).ToArray();
    private HttpClient? client;private readonly SemaphoreSlim gate=new(1);private readonly Dictionary<Guid,PublicDelayBuffer> buffers=[];private string connection="starting";private DateTimeOffset retryAfter;
    private async Task<HttpClient> Client(CancellationToken ct){
        if(client is not null)return client;
        if(DateTimeOffset.UtcNow<retryAfter)throw new IOException("Public watcher is waiting before a bounded connection retry.");
        var binding=state.Database.Observer;
        if(binding is not null){
            try{using var p=Process.GetProcessById(binding.Pid);if(!string.Equals(p.MainModule?.FileName,Path.Combine(assets,"java","bin","java.exe"),StringComparison.OrdinalIgnoreCase)||Math.Abs((p.StartTime.ToUniversalTime()-binding.StartedUtc.UtcDateTime).TotalSeconds)>1)throw new IOException();}
            catch(Exception ex)when(ex is ArgumentException or InvalidOperationException or IOException){binding=null;}
        }
        if(binding is null){
            var listener=new TcpListener(IPAddress.Loopback,0);listener.Start();var port=((IPEndPoint)listener.LocalEndpoint).Port;listener.Stop();
            binding=new(){Port=port,Token=PlayerConnection.NewToken(),SessionId=Guid.NewGuid().ToString()};
            var info=new ProcessStartInfo(Path.Combine(assets,"java","bin","java.exe")){WorkingDirectory=Path.Combine(Path.GetDirectoryName(state.DirectoryPath)!,"engine","1.4.63-V2"),UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
            foreach(var key in info.Environment.Keys.Where(k=>k.StartsWith("MTGONEXT_",StringComparison.OrdinalIgnoreCase)||k is "JAVA_TOOL_OPTIONS" or "_JAVA_OPTIONS" or "JDK_JAVA_OPTIONS").ToArray())info.Environment.Remove(key);
            foreach(var arg in new[]{"--add-opens=java.base/java.io=ALL-UNNAMED","-Djava.awt.headless=true","-Dfile.encoding=UTF-8","-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216","-Dorg.apache.commons.collections.enableUnsafeSerialization=false","-Dh2.bindAddress=127.0.0.1","-Dsun.net.httpserver.maxReqTime=10","-Dsun.net.httpserver.maxRspTime=30","-Djdk.httpserver.maxConnections=16","-cp",Path.Combine(assets,"bridge","mtgonext-bridge.jar")+";"+Path.Combine(info.WorkingDirectory,"lib","*"),"ObserverBridge"})info.ArgumentList.Add(arg);
            info.Environment["MTGONEXT_BRIDGE_TOKEN"]=binding.Token;info.Environment["MTGONEXT_BRIDGE_HTTP_PORT"]=port.ToString();
            var child=Process.Start(info)??throw new IOException("Public watcher did not start.");binding.Pid=child.Id;binding.StartedUtc=child.StartTime.ToUniversalTime();child.OutputDataReceived+=(_,_)=>{};child.ErrorDataReceived+=(_,_)=>{};child.BeginOutputReadLine();child.BeginErrorReadLine();lock(state.Gate){state.Database.Observer=binding;state.Save();}
        }
        var next=new HttpClient{BaseAddress=new Uri($"http://127.0.0.1:{binding.Port}/"),Timeout=TimeSpan.FromSeconds(5)};next.DefaultRequestHeaders.Authorization=new("Bearer",binding.Token);
        try{var until=Stopwatch.StartNew();while(true){using var process=Process.GetProcessById(binding.Pid);if(process.HasExited)throw new IOException("The owned public watcher stopped during startup.");try{using var response=await next.GetAsync("health",ct);if(response.IsSuccessStatusCode)break;}catch(HttpRequestException){}if(until.Elapsed>TimeSpan.FromSeconds(40))throw new IOException("Public watcher is unavailable.");await Task.Delay(200,ct);}client=next;connection="connected";return next;}catch(Exception failure){next.Dispose();connection="unavailable";retryAfter=DateTimeOffset.UtcNow.AddSeconds(30);if(failure is ArgumentException)throw new IOException("The owned public watcher is no longer running.");throw;}
    }
    public async Task Refresh(CancellationToken ct){
        if(!await gate.WaitAsync(0,ct))return;
        try{
            (Guid PairId,Guid Owner,CompetitionNativeBinding Binding)[] matches;
            if(!await state.Mutations.WaitAsync(0,ct))return;
            try{lock(state.Gate)matches=TrackedMatches(state.Database);}finally{state.Mutations.Release();}
            if(matches.Length==0&&client is null)return;
            var http=await Client(ct);var desired=new Dictionary<Guid,Guid>();
            foreach(var match in matches){try{var owner=state.Database.Players.Single(p=>p.Id==match.Owner);var native=await(await peers.GetAsync(owner,ct)).Adapter.ReadMatchAsync(ct);if(native.TableId==match.Binding.NativeTableId&&native.GameIds.LastOrDefault() is { } id&&Guid.TryParse(id,out var game))desired[match.PairId]=game;}catch(Exception ex)when(ex is IOException or HttpRequestException or OperationCanceledException){}}
            using(var watch=await http.PostAsJsonAsync("watch",new{gameIds=desired.Values.Distinct()},ct))watch.EnsureSuccessStatusCode();
            foreach(var (pair,game) in desired){
                using var response=await http.GetAsync("view/"+game,ct);if(response.StatusCode==HttpStatusCode.NotFound)continue;response.EnsureSuccessStatusCode();
                var frame=await response.Content.ReadFromJsonAsync<NativePublicFrame>(ServiceState.Json,ct);if(frame is null||!Safe(frame,game))throw new InvalidDataException("Public watcher projection was rejected.");
                lock(buffers){if(!buffers.TryGetValue(pair,out var buffer)){buffer=new();buffers[pair]=buffer;}buffer.Add(frame);}
            }
            lock(buffers){foreach(var id in buffers.Keys.Where(id=>!matches.Any(m=>m.PairId==id)).ToArray())buffers.Remove(id);}
        }catch(HttpRequestException){client?.Dispose();client=null;connection="unavailable";retryAfter=DateTimeOffset.UtcNow.AddSeconds(5);throw;}finally{gate.Release();}
    }
    public static bool Safe(NativePublicFrame frame,Guid game)=>ZonePresentation.IsValid(frame.Snapshot)&&frame.Snapshot.GameId==game.ToString()&&frame.Snapshot.Engine is null&&frame.Snapshot.Actions.IsEmpty&&frame.Snapshot.Cards.All(c=>c.Zone is "battlefield" or "graveyard" or "exile" or "command" or "stack" or "revealed")&&frame.Snapshot.Cards.All(c=>c.Visible||c.Name is null&&c.PrintingId is null&&(c.Rules is null||c.Rules.Value.IsDefaultOrEmpty)&&c.ManaCost is null);
    public CompetitionSpectatorView View(PlayerLease player,Guid eventId,Guid pairId){
        lock(state.Gate){
            var e=state.Database.Competitions.SingleOrDefault(e=>e.Id==eventId&&(e.Organizer==player.Id||e.Entries.Any(x=>x.AccountId==player.Id)||e.Spectators.Contains(player.Id)||e.Broadcasters.Contains(player.Id)))??throw new UnauthorizedAccessException();if(player.AccountId!=player.Id)throw new UnauthorizedAccessException();
            var pair=e.Pairings.SingleOrDefault(p=>p.Id==pairId&&!p.Bye)??throw new UnauthorizedAccessException();
            PublicDelayFrame? released;lock(buffers)released=buffers.GetValueOrDefault(pair.Id)?.Release(e.BroadcastDelaySeconds);
            return new(1,e.Id,pair.Id,e.Name,$"Round {pair.Round} · {e.Entries.Single(x=>x.AccountId==pair.First).Name} vs {e.Entries.Single(x=>x.AccountId==pair.Second).Name}",released is null?"buffering":"public frame",e.Broadcasters.Contains(player.Id),e.BroadcastDelaySeconds,released?.CapturedAt,released?.Frame,$"Public watcher {connection}. Public battlefield feed only. Event standings and pairing schedules are live and are not spoiler-delayed. Hands are count-only; private-hand broadcasting is unavailable. No game commands can be submitted from this view.");
        }
    }
    public void Map(WebApplication app)=>app.MapGet("/v1/competitions/{eventId:guid}/watch/{pairId:guid}",(Guid eventId,Guid pairId,HttpContext c)=>CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(View(p,eventId,pairId))));
    public void Dispose(){client?.Dispose();gate.Dispose();}
}
public sealed record PublicDelayFrame(long Tick,DateTimeOffset CapturedAt,NativePublicFrame Frame);
public sealed class PublicDelayBuffer
{
    private readonly Queue<PublicDelayFrame> frames=new();private long size;private string? game;private long lastSequence=-1;
    public void Add(NativePublicFrame frame){
        // A new game invalidates the prior game's public cache. A repeated poll cannot reset its capture time.
        if(game!=frame.Snapshot.GameId){frames.Clear();size=0;game=frame.Snapshot.GameId;lastSequence=-1;}
        if(frame.Snapshot.Sequence<=lastSequence)return;lastSequence=frame.Snapshot.Sequence;
        var bytes=System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(frame,ServiceState.Json).Length;
        if(bytes>2097152){frames.Clear();size=0;return;}
        frames.Enqueue(new(Stopwatch.GetTimestamp(),DateTimeOffset.UtcNow,frame));size+=bytes;
        while(frames.Count>96||size>8388608){var old=frames.Dequeue();size-=System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(old.Frame,ServiceState.Json).Length;}
    }
    public PublicDelayFrame? Release(int seconds)=>frames.LastOrDefault(f=>Stopwatch.GetElapsedTime(f.Tick).TotalSeconds>=seconds);
}
public sealed class SpectatorWorker(CompetitionSpectators spectators) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct){using var timer=new PeriodicTimer(TimeSpan.FromSeconds(2));while(await timer.WaitForNextTickAsync(ct)){try{await spectators.Refresh(ct);}catch(Exception e)when(e is IOException or HttpRequestException or InvalidDataException or InvalidOperationException or System.Text.Json.JsonException or OperationCanceledException){/* No fallback to private player state. */}}}
}
