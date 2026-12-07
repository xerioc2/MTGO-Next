using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Net.Http.Json;
using System.Text.Json;
using System.Collections.Concurrent;
using MtgoNext.Sdk.Multiplayer;
using MtgoNext.XMage;

namespace MtgoNext.Multiplayer.Server;

public sealed class NativePeer : IDisposable
{
    public Process? OwnedProcess {get;init;}
    public NativeBinding Binding {get;}public HttpClient Client {get;}public XMageAdapter Adapter {get;}
    public NativePeer(NativeBinding binding){Binding=binding;Client=new(){BaseAddress=new Uri($"http://127.0.0.1:{binding.Port}/"),Timeout=Timeout.InfiniteTimeSpan};Client.DefaultRequestHeaders.Authorization=new("Bearer",binding.Token);Adapter=new(Client,()=>new(binding.Token,binding.SessionId));}
    public async Task<JsonElement> TableAsync(CancellationToken ct){using var response=await Client.GetAsync("multiplayer",ct);response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<JsonElement>(ct);}
    public async Task<JsonElement> OperateAsync(object body,CancellationToken ct){using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(15));using var response=await Client.PostAsJsonAsync("multiplayer",body,timeout.Token);response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<JsonElement>(timeout.Token);}
    public void Dispose(){Adapter.Dispose();Client.Dispose();}
}
public sealed class NativePeers(ServiceState state,string assets) : IDisposable
{
    private readonly ConcurrentDictionary<Guid,NativePeer> peers=new();
    private readonly ConcurrentDictionary<Guid,SemaphoreSlim> starts=new();
    private readonly SemaphoreSlim creation=new(1);
    public async Task<NativePeer> GetAsync(PlayerLease player,CancellationToken ct){
        if(peers.TryGetValue(player.Id,out var ready))return ready;
        var admission=starts.GetOrAdd(player.Id,_=>new(1));await admission.WaitAsync(ct);try{await creation.WaitAsync(ct);try{return await StartOrRestore(player,ct);}finally{creation.Release();}}finally{admission.Release();}
    }
    private async Task<NativePeer> StartOrRestore(PlayerLease player,CancellationToken ct){
        if(peers.TryGetValue(player.Id,out var existing))return existing;
        if(player.Native is { } binding){
            using var process=Process.GetProcessById(binding.Pid);var executable=Path.Combine(assets,"java","bin","java.exe");
            if(!string.Equals(process.MainModule?.FileName,executable,StringComparison.OrdinalIgnoreCase)||Math.Abs((process.StartTime.ToUniversalTime()-binding.StartedUtc.UtcDateTime).TotalSeconds)>1)throw new IOException("The owned native player process was lost. No game was recreated.");
            var restored=new NativePeer(binding);using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));using var response=await restored.Client.GetAsync("match",timeout.Token);response.EnsureSuccessStatusCode();var match=await response.Content.ReadFromJsonAsync<JsonElement>(timeout.Token);if(match.GetProperty("sessionId").GetString()!=binding.SessionId)throw new InvalidDataException("Native player session identity mismatch");return peers.GetOrAdd(player.Id,restored);
        }
        lock(state.Gate)if(state.Database.Players.Count(p=>p.Native is not null)>=8)throw new IOException("This private engine run supports eight native human sessions. Finish play and restart the owned server before connecting additional seats; persistent accounts and lobby membership are retained.");
        var listener=new TcpListener(IPAddress.Loopback,0);listener.Start();var port=((IPEndPoint)listener.LocalEndpoint).Port;listener.Stop();
        binding=new NativeBinding{Port=port,Token=PlayerConnection.NewToken(),SessionId=Guid.NewGuid().ToString()};
        var info=new ProcessStartInfo(Path.Combine(assets,"java","bin","java.exe")){WorkingDirectory=Path.Combine(Path.GetDirectoryName(state.DirectoryPath)!,"engine","1.4.63-V2"),UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
        foreach(var key in info.Environment.Keys.Where(k=>k.StartsWith("MTGONEXT_",StringComparison.OrdinalIgnoreCase)||k is "JAVA_TOOL_OPTIONS" or "_JAVA_OPTIONS" or "JDK_JAVA_OPTIONS").ToArray())info.Environment.Remove(key);
        foreach(var arg in new[]{"--add-opens=java.base/java.io=ALL-UNNAMED","-Djava.awt.headless=true","-Dfile.encoding=UTF-8","-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216","-Dorg.apache.commons.collections.enableUnsafeSerialization=false","-Dh2.bindAddress=127.0.0.1","-Dsun.net.httpserver.maxReqTime=10","-Dsun.net.httpserver.maxRspTime=30","-Djdk.httpserver.maxConnections=32","-cp",Path.Combine(assets,"bridge","mtgonext-bridge.jar")+";"+Path.Combine(info.WorkingDirectory,"lib","*"),"HeadlessBridge"})info.ArgumentList.Add(arg);
        foreach(var pair in new Dictionary<string,string>{{"MTGONEXT_BRIDGE_TOKEN",binding.Token},{"MTGONEXT_BRIDGE_SESSION",binding.SessionId},{"MTGONEXT_BRIDGE_HTTP_PORT",port.ToString()},{"MTGONEXT_MULTIPLAYER_PLAYER","1"},{"MTGONEXT_BRIDGE_SCENARIO","play"},{"MTGONEXT_PLAYER_MODE","1"},{"MTGONEXT_TEST_CONTROL","0"},{"MTGONEXT_MANAGED_RECOVERY","0"}})info.Environment[pair.Key]=pair.Value;
        var child=Process.Start(info)??throw new IOException("Native player startup failed");binding.Pid=child.Id;binding.StartedUtc=child.StartTime.ToUniversalTime();child.OutputDataReceived+=(_,_)=>{};child.ErrorDataReceived+=(_,_)=>{};child.BeginOutputReadLine();child.BeginErrorReadLine();
        // Descendants inherit the service supervisor's job. A gateway restart leaves them alive;
        // closing the independent service supervisor releases the whole owned process tree.
        player.Native=binding;state.Save();var peer=new NativePeer(binding){OwnedProcess=child};var until=Stopwatch.StartNew();
        while(true){ct.ThrowIfCancellationRequested();if(child.HasExited||until.Elapsed>TimeSpan.FromSeconds(60))throw new IOException("The native player did not become ready");try{using var ready=await peer.Client.GetAsync("match",ct);if(ready.IsSuccessStatusCode)break;}catch(HttpRequestException){}await Task.Delay(100,ct);}
        return peers.GetOrAdd(player.Id,peer);
    }
    public void Dispose(){foreach(var p in peers.Values)p.Dispose();}
}
