using System.Text.Json;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

public record BroadcastReceipt(Guid Actor,Guid Id,string Digest,string State,bool Accepted,string? Error,Guid? SessionId);
public record BroadcastEnvelope(NativeBroadcastFrame Frame,string MatchName,int Round);
public record BroadcastMetadata(CompetitionPairView[] Matches,Guid? Featured);
public sealed record DelayedBroadcast<T>(DateTimeOffset CapturedAt,T Value);

/// <summary>Bounded monotonic server delay. Re-polling a version never refreshes its capture time.</summary>
public sealed class BroadcastBuffer<T>(TimeProvider? time=null) {
 private readonly TimeProvider clock=time??TimeProvider.System;private readonly Queue<(long Tick,int Bytes,DelayedBroadcast<T> Value)> rows=[];private string? version;private int size;
 public void Clear(){rows.Clear();version=null;size=0;}
 public void Add(string key,T value){if(key==version)return;var bytes=JsonSerializer.SerializeToUtf8Bytes(value,ServiceState.Json).Length;if(bytes>2097152){Clear();return;}version=key;rows.Enqueue((clock.GetTimestamp(),bytes,new(clock.GetUtcNow(),value)));size+=bytes;while(rows.Count>96||size>8388608){size-=rows.Dequeue().Bytes;}}
 public DelayedBroadcast<T>? Release(int seconds)=>rows.LastOrDefault(row=>clock.GetElapsedTime(row.Tick).TotalSeconds>=seconds).Value;
}

/// <summary>Private hand authority is per broadcaster account session, native game and consenting human.</summary>
public sealed class CompetitionBroadcasts(ServiceState state,IBroadcastNative native,CompetitionSpectators publicViews,TimeProvider? time=null) : IAsyncDisposable {
 private readonly TimeProvider clock=time??TimeProvider.System;private readonly Dictionary<Guid,Session> sessions=[];private readonly Dictionary<Guid,BroadcastBuffer<BroadcastMetadata>> metadata=[];
 private sealed class Grant(Guid actorSession,string player,DateTimeOffset until){public Guid ActorSession=actorSession;public string Player=player;public DateTimeOffset Until=until;}
 private sealed class Session {public Guid Id=Guid.NewGuid(),Event,Pair,Viewer,ViewerSession;public string Game="",Generation="";public DateTimeOffset Expires,LastRead;public Dictionary<Guid,Guid> PlayerSessions=[];public Dictionary<Guid,string> Players=[];public Dictionary<Guid,Grant> Grants=[];public IPrivateWatcher Watcher=null!;public BroadcastBuffer<BroadcastEnvelope> Frames=null!;public bool Ready;}
 private CompetitionRecord Event(PlayerLease p,Guid id){if(p.AccountId!=p.Id||p.AccountSessionId is null)throw new UnauthorizedAccessException();return state.Database.Competitions.SingleOrDefault(e=>e.Id==id&&(e.Organizer==p.Id||e.Entries.Any(x=>x.AccountId==p.Id)||e.Spectators.Contains(p.Id)||e.Broadcasters.Contains(p.Id)))??throw new UnauthorizedAccessException();}
 private void Audit(CompetitionRecord e,Guid actor,string op,string reason,Guid? subject=null){e.Audit.Add(new(e.Audit.Count+1,clock.GetUtcNow(),actor,op,reason,subject));e.Revision++;state.Save();}
 private bool Live(Session s){var e=state.Database.Competitions.SingleOrDefault(e=>e.Id==s.Event);return e is not null&&e.Status is not("complete" or "cancelled")&&e.Broadcasters.Contains(s.Viewer)&&s.Generation==state.Database.Generation&&s.Expires>clock.GetUtcNow()&&clock.GetUtcNow()-s.LastRead<TimeSpan.FromSeconds(30)&&e.Pairings.Any(p=>p.Id==s.Pair&&p.Status=="playing")&&state.Database.Players.Any(p=>p.Id==s.Viewer&&p.AccountSessionId==s.ViewerSession&&p.ExpiresUtc>clock.GetUtcNow())&&s.PlayerSessions.All(row=>state.Database.Players.Any(p=>p.Id==row.Key&&p.AccountSessionId==row.Value&&p.ExpiresUtc>clock.GetUtcNow()))&&s.Grants.All(g=>g.Value.Until>clock.GetUtcNow());}
 private BroadcastSessionView Projection(Session s){var e=state.Database.Competitions.Single(e=>e.Id==s.Event);return new(s.Id,s.Viewer,state.Database.Accounts.Single(a=>a.Id==s.Viewer).DisplayName,s.Pair,s.Game,s.Players.Select(row=>new BroadcastConsentView(row.Key,e.Entries.Single(x=>x.AccountId==row.Key).Name,s.Grants.ContainsKey(row.Key),s.Grants.GetValueOrDefault(row.Key)?.Until)).ToArray(),s.Ready?"ready":"waiting for native update");}
 private async Task Close(Session s,Guid actor,string reason){if(!sessions.Remove(s.Id))return;s.Frames.Clear();s.Grants.Clear();var e=state.Database.Competitions.SingleOrDefault(e=>e.Id==s.Event);if(e is not null)Audit(e,actor,"broadcast-session-closed",reason,s.Id);await s.Watcher.DisposeAsync();}
 private async Task<BroadcastResponse> Mutate(PlayerLease p,Guid id,int version,object body,Func<Task<BroadcastResponse>> work,CancellationToken ct){
  if(p.AccountId!=p.Id||p.AccountSessionId is null||version!=1||id==Guid.Empty)throw new UnauthorizedAccessException();var digest=PlayerConnection.Digest(JsonSerializer.Serialize(body,ServiceState.Json));await state.Mutations.WaitAsync(ct);
  try{var old=state.Database.BroadcastReceipts.SingleOrDefault(r=>r.Actor==p.Id&&r.Id==id);if(old is not null)return new(old.Digest==digest&&old.State=="complete"&&old.Accepted,old.Digest!=digest?"Command identity reused.":old.State!="complete"?"Prior native consent is uncertain; it was not replayed.":old.Error,old.SessionId is {} sid&&sessions.TryGetValue(sid,out var existing)&&Live(existing)?Projection(existing):null);
   if(state.Database.BroadcastReceipts.Count>=8192)throw new InvalidOperationException("Broadcast receipt capacity reached; no receipt was discarded.");state.Database.BroadcastReceipts.Add(new(p.Id,id,digest,"pending",false,null,null));state.Save();
   try{var result=await work();var index=state.Database.BroadcastReceipts.FindIndex(r=>r.Actor==p.Id&&r.Id==id);state.Database.BroadcastReceipts[index]=new(p.Id,id,digest,"complete",result.Accepted,result.Error,result.Session?.Id);state.Save();return result;}
   catch{var index=state.Database.BroadcastReceipts.FindIndex(r=>r.Actor==p.Id&&r.Id==id);state.Database.BroadcastReceipts[index]=new(p.Id,id,digest,"unknown",false,null,null);state.Save();throw;}
  }finally{state.Mutations.Release();}
 }
 public Task<BroadcastResponse> Control(PlayerLease p,BroadcastCommand r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,async()=>{
  var e=Event(p,r.CompetitionId);if(!e.Broadcasters.Contains(p.Id))throw new UnauthorizedAccessException();
  var existing=sessions.Values.SingleOrDefault(s=>s.Event==e.Id&&s.Viewer==p.Id);
  if(r.Operation=="close"){if(existing is not null&&existing.Id==r.SessionId)await Close(existing,p.Id,"Broadcaster explicitly closed the private session and cleared both hands.");return new(true,null,null);}
  if(r.Operation!="open")throw new ArgumentException("Unsupported broadcast operation.");
  var pair=e.Pairings.SingleOrDefault(pair=>pair.Id==r.PairingId&&!pair.Bye&&pair.Status=="playing")??throw new InvalidOperationException("Select a current native match.");BroadcastNativeContext context;
  try{context=await native.Context(pair,ct);}catch(Exception pending)when(pending is InvalidOperationException or IOException or HttpRequestException){Audit(e,p.Id,"broadcast-context-not-ready",pending.GetType().Name+": owned native context unavailable before any watcher or hand request.",pair.Id);return new(false,"Both player seats must reach the same current native game. Prepare the current game after play begins; no game action was sent.",null);}
  if(existing is not null){if(Live(existing)&&existing.Pair==pair.Id&&existing.Game==context.GameId){existing.LastRead=clock.GetUtcNow();return new(true,null,Projection(existing));}await Close(existing,p.Id,"Feature switch or new game invalidated all earlier hand consent.");}
  if(sessions.Count>=2)throw new InvalidOperationException("This private alpha supports two independent private broadcaster sessions. Close another session first.");
  var players=new[]{pair.First,pair.Second!.Value};var ownerSessions=players.ToDictionary(id=>id,id=>state.Database.Players.Single(p=>p.Id==id&&p.AccountId==id&&p.ExpiresUtc>clock.GetUtcNow()).AccountSessionId??throw new UnauthorizedAccessException());
  Audit(e,p.Id,"broadcast-native-watch-starting","Verified both owned native seats in the same current game.",pair.Id);
  IPrivateWatcher watcher;try{watcher=await native.Open(context.GameId,ct);}catch(Exception failure)when(failure is IOException or HttpRequestException or OperationCanceledException){Audit(e,p.Id,"broadcast-native-watch-failed",failure is IOException?failure.Message:failure.GetType().Name+" at isolated watcher startup; no hand permission granted.",pair.Id);throw;}
  var s=new Session{Event=e.Id,Pair=pair.Id,Viewer=p.Id,ViewerSession=p.AccountSessionId!.Value,Game=context.GameId,Generation=state.Database.Generation,Expires=clock.GetUtcNow().AddMinutes(30),LastRead=clock.GetUtcNow(),PlayerSessions=ownerSessions,Players=new(){{pair.First,context.FirstPlayerId},{pair.Second.Value,context.SecondPlayerId}},Watcher=watcher,Frames=new(clock)};sessions.Add(s.Id,s);Audit(e,p.Id,"broadcast-session-opened","Independent native watcher; no hand consent inherited.",s.Id);return new(true,null,Projection(s));
 },ct);
 public Task<BroadcastResponse> Consent(PlayerLease p,BroadcastConsentCommand r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,async()=>{
  var e=Event(p,r.CompetitionId);if(!sessions.TryGetValue(r.SessionId,out var s)||s.Event!=e.Id||!s.Players.ContainsKey(p.Id))throw new UnauthorizedAccessException();
  if(!r.Allow){await Close(s,p.Id,"Player revoked hand consent. Private watcher, both hand scopes and all private delayed frames were destroyed.");return new(true,null,null);}
  if(!r.Confirmed||!Live(s)||r.GameId!=s.Game||!s.Ready||s.PlayerSessions[p.Id]!=p.AccountSessionId)return new(false,"Confirm consent for the current game and wait for a native watcher update.",Live(s)?Projection(s):null);
  var pair=e.Pairings.Single(x=>x.Id==s.Pair);var current=await native.Context(pair,ct);if(current.GameId!=s.Game)throw new InvalidOperationException("Game changed; new consent is required.");
  if(s.Grants.ContainsKey(p.Id))return new(true,null,Projection(s));
  await native.Consent(p,s.Game,s.Players[p.Id],s.Watcher,ct);ct.ThrowIfCancellationRequested();if(!Live(s))throw new UnauthorizedAccessException();
  s.Grants[p.Id]=new(p.AccountSessionId!.Value,s.Players[p.Id],s.Expires);s.Frames.Clear();
  try{await s.Watcher.Scope(s.Game,s.Grants.Values.Select(g=>g.Player).ToArray(),ct);}catch{await Close(s,p.Id,"Native hand scope outcome uncertain; no private frame retained.");throw;}
  Audit(e,p.Id,"broadcast-hand-consent","Explicit player consent for one broadcaster account session and this native game, expiring within 30 minutes.",s.Id);return new(true,null,Projection(s));
 },ct);
 public BroadcastStatus Status(PlayerLease p,Guid id){var e=Event(p,id);return new(e.Id,sessions.Values.Where(s=>s.Event==id&&Live(s)&&(e.Organizer==p.Id||s.Viewer==p.Id||s.Players.ContainsKey(p.Id))).Select(Projection).ToArray(),"Consent is per broadcaster session and current native game. Revoke closes both private hand views. New games, switches, account replacement, expiry and service restart require fresh consent.");}
 // Organizer authority and the shared mutation lock are held by CompetitionService.
 public async Task RetireViewer(Guid eventId,Guid viewer,Guid actor){foreach(var s in sessions.Values.Where(s=>s.Event==eventId&&s.Viewer==viewer).ToArray())await Close(s,actor,"Organizer revoked the viewer role; private watcher, consent and delayed frames retired before acknowledgment.");}
 public async Task RevokePlayer(Guid player,string game,CancellationToken ct){await state.Mutations.WaitAsync(ct);try{foreach(var s in sessions.Values.Where(s=>s.Game==game&&s.Players.ContainsKey(player)).ToArray())await Close(s,player,"Player used native hand-visibility revocation; private broadcast caches destroyed.");}finally{state.Mutations.Release();}}
 public static bool Safe(NativeBroadcastFrame frame,SessionScope scope){
  if(!CompetitionSpectators.Safe(frame.Public,Guid.Parse(scope.GameId))||frame.Hands.Length>2||frame.Hands.Select(h=>h.PlayerId).Distinct().Count()!=frame.Hands.Length)return false;
  return frame.Hands.All(h=>scope.Players.Contains(h.PlayerId)&&h.Cards.Length<=500&&h.Cards.Select(c=>c.Id).Distinct().Count()==h.Cards.Length&&h.Cards.All(c=>c.Visible&&c.Zone=="hand"&&c.Owner==h.PlayerId&&c.Controller==h.PlayerId&&c.Name is {Length:>0 and <=200}&&c.PrintingId is {Length:>0 and <=160} printing&&printing.StartsWith("xmage:",StringComparison.Ordinal)&&Guid.TryParse(c.Id,out _)));
 }
 public record SessionScope(string GameId,string[] Players);
 private BroadcastMetadata Metadata(CompetitionRecord e){string Name(Guid id)=>e.Entries.Single(p=>p.AccountId==id).Name;return new(e.Pairings.Where(p=>!p.Bye&&p.Status!="void").Select(p=>{var r=e.Results.SingleOrDefault(r=>r.Native.Key==p.ResultKey&&!r.Voided)?.Native;return new CompetitionPairView(p.Id,p.Round,p.Slot,p.First,Name(p.First),p.Second,p.Second is {} second?Name(second):null,p.Status,p.Winner,r?.FirstWins??p.LiveFirstWins,r?.SecondWins??p.LiveSecondWins,false,null,false,null,null,p.GameNumber,p.NativeStage);}).ToArray(),e.FeaturedPairingId);}
 public async Task Refresh(CancellationToken ct){
  if(!await state.Mutations.WaitAsync(0,ct))return;
  try{foreach(var e in state.Database.Competitions){if(!metadata.TryGetValue(e.Id,out var buffer)){buffer=new(clock);metadata[e.Id]=buffer;}buffer.Add(e.Revision.ToString(),Metadata(e));}
   foreach(var s in sessions.Values.ToArray()){
    if(!Live(s)){await Close(s,Guid.Empty,"Broadcast authorization, account, game, consent or idle lease ended; no private cache restored.");continue;}
    try{var e=state.Database.Competitions.Single(e=>e.Id==s.Event);var pair=e.Pairings.Single(p=>p.Id==s.Pair);var context=await native.Context(pair,ct);if(context.GameId!=s.Game){await Close(s,Guid.Empty,"Native game transition retired all hand consent.");continue;}
     var frame=await s.Watcher.Read(s.Game,ct);if(frame is null){if(s.Ready)throw new IOException("Previously current native watcher view was lost.");continue;}if(!Safe(frame,new(s.Game,s.Grants.Values.Select(g=>g.Player).ToArray())))throw new InvalidDataException("Native broadcast projection rejected.");s.Ready=true;
     var names=s.Players.ToDictionary(row=>row.Value,row=>e.Entries.Single(x=>x.AccountId==row.Key).Name);var displayed=frame with{Public=frame.Public with{Snapshot=frame.Public.Snapshot with{Players=[..frame.Public.Snapshot.Players.Select(p=>names.TryGetValue(p.Id,out var name)?p with{Name=name}:p)]}}};
     s.Frames.Add(frame.Public.Snapshot.Sequence+"/"+s.Grants.Count,new(displayed,$"Round {pair.Round} · {e.Entries.Single(x=>x.AccountId==pair.First).Name} vs {e.Entries.Single(x=>x.AccountId==pair.Second).Name}",pair.Round));
    }catch(Exception ex)when(ex is IOException or HttpRequestException or InvalidDataException or InvalidOperationException or OperationCanceledException){var kind=ex is HttpRequestException {StatusCode:{} code}?"HTTP "+(int)code:ex.GetType().Name;await Close(s,Guid.Empty,"Private native watcher or game unavailable ("+kind+"); private buffers cleared.");}
   }
  }finally{state.Mutations.Release();}
 }
 public async Task<BroadcastView> View(PlayerLease p,Guid eventId,Guid? pairId,CancellationToken ct){
  var e=Event(p,eventId);if(!e.Broadcasters.Contains(p.Id))throw new UnauthorizedAccessException();var meta=metadata.GetValueOrDefault(e.Id)?.Release(e.BroadcastDelaySeconds)?.Value;
  var s=sessions.Values.SingleOrDefault(s=>s.Event==e.Id&&s.Viewer==p.Id);if(s is not null&&(!Live(s)||s.ViewerSession!=p.AccountSessionId)){await Close(s,p.Id,"Authorization ended before private frame release.");s=null;}
  if(s is not null&&pairId==s.Pair){var selected=s;s.LastRead=clock.GetUtcNow();try{var current=await native.Context(e.Pairings.Single(x=>x.Id==selected.Pair),ct);if(current.GameId!=selected.Game){await Close(selected,Guid.Empty,"Native game transition retired consent before release.");s=null;}}catch(Exception ex)when(ex is InvalidOperationException or IOException or HttpRequestException){await Close(selected,Guid.Empty,"Native game unavailable before private frame release.");s=null;}}
  var released=s is not null&&s.Pair==pairId?s.Frames.Release(e.BroadcastDelaySeconds):null;
  var publicFrame=pairId is {} pair?publicViews.View(p,e.Id,pair):null;
  return new(e.Id,pairId,s?.Id,e.Name,released?.Value.MatchName??publicFrame?.MatchName??"Select a feature match",released?.Value.Round??0,e.WinsNeeded,e.BroadcastDelaySeconds,released?.CapturedAt??publicFrame?.CapturedAt,released?.Value.Frame.Public??publicFrame?.Frame,released?.Value.Frame.Hands??[],released is null?"Public view · private hands locked":"Authorized delayed view","Read-only native watcher. Player consent is per game and broadcaster session. Hands, stack, history, scores and match-list metadata are server delayed. Previously viewed information cannot be erased from recordings; this is not certified stream-sniping prevention.",meta?.Matches??[],meta?.Featured,1000);
 }
 public void Map(WebApplication app){
  app.MapGet("/v1/competitions/{id:guid}/broadcast/status",(Guid id,HttpContext c)=>CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(Status(p,id))));
  app.MapGet("/v1/competitions/{id:guid}/broadcast/view/{pair:guid}",(Guid id,Guid pair,HttpContext c)=>CompetitionRequests.Run(c,state,true,(p,ct)=>View(p,id,pair,ct)));
  app.MapGet("/v1/competitions/{id:guid}/broadcast/view",(Guid id,HttpContext c)=>CompetitionRequests.Run(c,state,true,(p,ct)=>View(p,id,null,ct)));
  app.MapPost("/v1/competitions/{id:guid}/broadcast/control",(Guid id,BroadcastCommand r,HttpContext c)=>{if(id!=r.CompetitionId)throw new ArgumentException();return CompetitionRequests.Run(c,state,false,(p,ct)=>Control(p,r,ct));});
  app.MapPost("/v1/competitions/{id:guid}/broadcast/consent",(Guid id,BroadcastConsentCommand r,HttpContext c)=>{if(id!=r.CompetitionId)throw new ArgumentException();return CompetitionRequests.Run(c,state,false,(p,ct)=>Consent(p,r,ct));});
 }
 public async ValueTask DisposeAsync(){foreach(var s in sessions.Values.ToArray()){sessions.Remove(s.Id);s.Frames.Clear();await s.Watcher.DisposeAsync();}}
}
public sealed class BroadcastWorker(CompetitionBroadcasts broadcasts) : BackgroundService {
 protected override async Task ExecuteAsync(CancellationToken ct){using var timer=new PeriodicTimer(TimeSpan.FromSeconds(1));while(await timer.WaitForNextTickAsync(ct))try{await broadcasts.Refresh(ct);}catch(Exception ex)when(ex is IOException or HttpRequestException or InvalidDataException or InvalidOperationException or OperationCanceledException){} }
}
