using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

public record BroadcastNativeContext(string GameId,string FirstPlayerId,string SecondPlayerId);
public interface IPrivateWatcher : IAsyncDisposable {
 string Name {get;}
 Task<bool> RequestHand(string game,string player,CancellationToken ct);
 Task Scope(string game,string[] players,CancellationToken ct);
 Task<NativeBroadcastFrame?> Read(string game,CancellationToken ct);
}
public interface IBroadcastNative {
 Task<BroadcastNativeContext> Context(CompetitionPairRecord pair,CancellationToken ct);
 Task<IPrivateWatcher> Open(string game,CancellationToken ct);
 Task Consent(PlayerLease player,string game,string nativePlayer,IPrivateWatcher watcher,CancellationToken ct);
}

/// <summary>Only the owning player's explicit application consent may answer the exact native watcher request.</summary>
public sealed class NativeBroadcasts(ServiceState state,NativePeers peers,string assets) : IBroadcastNative {
 public async Task<BroadcastNativeContext> Context(CompetitionPairRecord pair,CancellationToken ct){
  var binding=pair.Binding??throw new InvalidOperationException("No native match.");
  if(binding.Generation!=state.Database.Generation||pair.Status!="playing")throw new InvalidOperationException("The native match is no longer active.");
  var a=state.Database.Players.Single(p=>p.Id==pair.First);var b=state.Database.Players.Single(p=>p.Id==pair.Second);
  if(a.Native?.SessionId!=binding.SessionId||b.Native?.SessionId!=binding.SecondSessionId)throw new InvalidOperationException("Native seat binding changed.");
  var ap=await peers.GetAsync(a,ct);var bp=await peers.GetAsync(b,ct);var am=await ap.Adapter.ReadMatchAsync(ct);var bm=await bp.Adapter.ReadMatchAsync(ct);
  if(am.Status!="playing"||bm.Status!="playing"||am.TableId!=binding.NativeTableId||bm.TableId!=binding.NativeTableId||am.GameIds.IsDefaultOrEmpty||!am.GameIds.SequenceEqual(bm.GameIds))throw new InvalidOperationException("Wait for both native seats in the current game. Sideboarding has no broadcast hand grant.");
  var av=await ap.Adapter.ReadAsync(ct);var bv=await bp.Adapter.ReadAsync(ct);var game=am.GameIds.Last();
  if(av.GameId!=game||bv.GameId!=game||av.Engine?.SessionId!=binding.SessionId||bv.Engine?.SessionId!=binding.SecondSessionId||av.Engine.PlayerId==bv.Engine.PlayerId)throw new InvalidOperationException("Native viewer identity changed.");
  return new(game,av.Engine.PlayerId,bv.Engine.PlayerId);
 }
 public Task<IPrivateWatcher> Open(string game,CancellationToken ct)=>PrivateWatcher.Start(state,assets,game,ct);
 public async Task Consent(PlayerLease player,string game,string nativePlayer,IPrivateWatcher watcher,CancellationToken ct){
  var peer=await peers.GetAsync(player,ct);var view=await peer.Adapter.ReadAsync(ct);
  void Bound(GameSnapshot value){if(value.GameId!=game||value.Engine?.PlayerId!=nativePlayer||value.Engine.SessionId!=player.Native?.SessionId)throw new InvalidOperationException("The owned native game changed; no consent was replayed.");}
  Bound(view);var e=view.Engine!;
  // This explicit per-watcher consent authorizes preparation of the corresponding native hand request.
  var prepared=await peer.Adapter.RevokeHandPermissionsAsync(new(Guid.NewGuid(),1,e.SessionId,game,nativePlayer,view.Sequence,true),ct);
  if(!prepared.Accepted)throw new InvalidOperationException("Native request preparation changed; review before a fresh consent.");
  await Task.Delay(250,ct);
  if(!await watcher.RequestHand(game,nativePlayer,ct))throw new IOException("Native watcher request was not delivered. No answer was sent.");
  var deadline=Stopwatch.StartNew();
  while(deadline.Elapsed<TimeSpan.FromSeconds(6)){
   ct.ThrowIfCancellationRequested();view=await peer.Adapter.ReadAsync(ct);Bound(view);
   var request=view.Engine!.Requests?.SingleOrDefault(r=>r.Kind=="handPermission"&&r.Status=="open"&&r.RelatedUserName==watcher.Name&&r.HandGrantChoiceId is not null);
   if(request is not null){var response=await peer.Adapter.ReplyToRequestAsync(new(Guid.NewGuid(),1,e.SessionId,game,nativePlayer,request.Id,view.Sequence,request.HandGrantChoiceId!),ct);if(!response.Accepted)throw new InvalidOperationException("Native hand request changed. No uncertain response was replayed.");return;}
   await Task.Delay(100,ct);
  }
  throw new IOException("The exact native watcher hand request did not arrive. No other request was answered.");
 }
}

public sealed class PrivateWatcher : IPrivateWatcher {
 private readonly Process child;private readonly HttpClient client;private bool disposed;
 public string Name {get;private set;}="";
 private PrivateWatcher(Process child,HttpClient client){this.child=child;this.client=client;}
 public static async Task<IPrivateWatcher> Start(ServiceState state,string assets,string game,CancellationToken ct){
  var listener=new TcpListener(IPAddress.Loopback,0);listener.Start();var port=((IPEndPoint)listener.LocalEndpoint).Port;listener.Stop();
  var info=new ProcessStartInfo(Path.Combine(assets,"java","bin","java.exe")){WorkingDirectory=Path.Combine(Path.GetDirectoryName(state.DirectoryPath)!,"engine","1.4.63-V2"),UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
  foreach(var key in info.Environment.Keys.Where(k=>k.StartsWith("MTGONEXT_",StringComparison.OrdinalIgnoreCase)||k is "JAVA_TOOL_OPTIONS" or "_JAVA_OPTIONS" or "JDK_JAVA_OPTIONS").ToArray())info.Environment.Remove(key);
  foreach(var arg in new[]{"--add-opens=java.base/java.io=ALL-UNNAMED","-Djava.awt.headless=true","-Dfile.encoding=UTF-8","-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216","-Dorg.apache.commons.collections.enableUnsafeSerialization=false","-Dh2.bindAddress=127.0.0.1","-Dsun.net.httpserver.maxReqTime=10","-Dsun.net.httpserver.maxRspTime=30","-Djdk.httpserver.maxConnections=8","-cp",Path.Combine(assets,"bridge","mtgonext-bridge.jar")+";"+Path.Combine(info.WorkingDirectory,"lib","*"),"ObserverBridge"})info.ArgumentList.Add(arg);
  var token=PlayerConnection.NewToken();info.Environment["MTGONEXT_BRIDGE_TOKEN"]=token;info.Environment["MTGONEXT_BRIDGE_HTTP_PORT"]=port.ToString();info.Environment["MTGONEXT_PRIVATE_OBSERVER"]="1";
  var child=Process.Start(info)??throw new IOException("Private native watcher did not start.");child.OutputDataReceived+=(_,_)=>{};child.ErrorDataReceived+=(_,_)=>{};child.BeginOutputReadLine();child.BeginErrorReadLine();
  var client=new HttpClient{BaseAddress=new Uri($"http://127.0.0.1:{port}/"),Timeout=TimeSpan.FromSeconds(5)};client.DefaultRequestHeaders.Authorization=new("Bearer",token);var watcher=new PrivateWatcher(child,client);
  try{var deadline=Stopwatch.StartNew();while(true){ct.ThrowIfCancellationRequested();if(child.HasExited||deadline.Elapsed>TimeSpan.FromSeconds(40))throw new IOException("Private native watcher unavailable.");try{var health=await client.GetFromJsonAsync<System.Text.Json.JsonElement>("health",ct);if(health.GetProperty("connected").GetBoolean()){watcher.Name=health.GetProperty("userName").GetString()!;break;}}catch(HttpRequestException){}await Task.Delay(100,ct);}
   if(watcher.Name.Length is <3 or >14)throw new InvalidDataException("Invalid native watcher identity.");
   using var response=await client.PostAsJsonAsync("watch",new{gameIds=new[]{game}},ct);response.EnsureSuccessStatusCode();var value=await response.Content.ReadFromJsonAsync<System.Text.Json.JsonElement>(ct);if(!value.GetProperty("accepted").GetBoolean())throw new IOException("Native watch was rejected.");return watcher;
  }catch(Exception failure){var exited=child.HasExited;var code=exited?child.ExitCode:0;await watcher.DisposeAsync();throw new IOException("Private watcher startup failed ("+failure.GetType().Name+", exited="+exited+", code="+code+").",failure);}
 }
 public async Task<bool> RequestHand(string game,string player,CancellationToken ct){using var response=await client.PostAsJsonAsync("hand-request",new{gameId=game,playerId=player},ct);response.EnsureSuccessStatusCode();var value=await response.Content.ReadFromJsonAsync<System.Text.Json.JsonElement>(ct);return value.GetProperty("accepted").GetBoolean();}
 public async Task Scope(string game,string[] players,CancellationToken ct){using var response=await client.PostAsJsonAsync("hand-scope",new{gameId=game,playerIds=players},ct);response.EnsureSuccessStatusCode();}
 public Task<NativeBroadcastFrame?> Read(string game,CancellationToken ct)=>ReadView(client,game,ct);
 public static async Task<NativeBroadcastFrame?> ReadView(HttpClient client,string game,CancellationToken ct){
  using var response=await client.GetAsync("view/"+game,ct);
  if(response.StatusCode==HttpStatusCode.NotFound){var health=await client.GetFromJsonAsync<System.Text.Json.JsonElement>("health",ct);if(!health.GetProperty("connected").GetBoolean())throw new IOException("Private native watcher disconnected; no cached private frame is authorized.");return null;}
  response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<NativeBroadcastFrame>(ServiceState.Json,ct);
 }
 public async ValueTask DisposeAsync(){if(disposed)return;disposed=true;try{using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(2));using var response=await client.PostAsJsonAsync("shutdown",new{},timeout.Token);}catch(Exception ex)when(ex is HttpRequestException or OperationCanceledException){}finally{client.Dispose();if(!child.HasExited){using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(3));try{await child.WaitForExitAsync(timeout.Token);}catch(OperationCanceledException){child.Kill();}}child.Dispose();}}
}
