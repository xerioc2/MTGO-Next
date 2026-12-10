using System.Collections.Concurrent;
using System.Collections.Immutable;
using System.Text.Json;
using MtgoNext.Domain;

namespace MtgoNext.Multiplayer.Server;

public static class EngineEndpoints
{
    public static void Map(WebApplication app,ServiceState state,NativePeers peers){
        var streams=new ConcurrentDictionary<Guid,SemaphoreSlim>();
        PlayerLease Player(HttpContext c)=>(PlayerLease)c.Items["player"]!;
        async Task<NativePeer> OwnPeer(HttpContext c)=>await peers.GetAsync(Player(c),c.RequestAborted);
        async Task<NativePeer> Peer(HttpContext c){var p=Player(c);if(p.TableId is not { } id)throw new UnauthorizedAccessException();var table=state.OwnedTable(p,id);if(!table.Joined.Contains(p.Id))throw new UnauthorizedAccessException();return await peers.GetAsync(p,c.RequestAborted);}
        // Explicit return blocks select the JSON route-handler overload. An
        // expression-bodied awaited call can bind as a response-less RequestDelegate.
        app.MapGet("/v1/engine/state",async(HttpContext c)=>{return await(await Peer(c)).Adapter.ReadAsync(c.RequestAborted);});
        app.MapGet("/v1/engine/match",async(HttpContext c)=>{return await(await OwnPeer(c)).Adapter.ReadMatchAsync(c.RequestAborted);});
        app.MapGet("/v1/engine/session",async(HttpContext c)=>{return (await OwnPeer(c)).Adapter.Status;});
        app.MapGet("/v1/engine/capabilities",async(HttpContext c)=>{return await(await OwnPeer(c)).Adapter.ReadCapabilitiesAsync(c.RequestAborted);});
        app.MapGet("/v1/engine/diagnostics",async(HttpContext c)=>{return await(await OwnPeer(c)).Adapter.ReadDiagnosticsAsync(c.RequestAborted);});
        app.MapGet("/v1/engine/limited",async(HttpContext c)=>{return await(await OwnPeer(c)).Adapter.ReadEventAsync(c.RequestAborted);});
        app.MapGet("/v1/engine/draft",async(HttpContext c)=>{return await(await OwnPeer(c)).Adapter.ReadDraftAsync(c.RequestAborted);});
        app.MapPost("/v1/engine/commands",async(GameCommand command,HttpContext c)=>{
            var p=Player(c);if(p.TableId is not { } id||state.OwnedTable(p,id).Quitting.Contains(p.Id))throw new UnauthorizedAccessException();
            var peer=await Peer(c);if(command.Engine?.SessionId!=peer.Binding.SessionId)throw new UnauthorizedAccessException();
            await peer.Adapter.ReadAsync(c.RequestAborted);return await peer.Adapter.DispatchAsync(command,c.RequestAborted);
        });
        app.MapPost("/v1/engine/sideboard",async(MatchDecision command,HttpContext c)=>{return await(await Peer(c)).Adapter.SubmitMatchDecisionAsync(command,c.RequestAborted);});
        app.MapPost("/v1/engine/match",async(MatchControl command,HttpContext c)=>{
            if(command.Operation!="concede")throw new ArgumentException("Use the private table lobby");return await(await Peer(c)).Adapter.ControlMatchAsync(command,[],c.RequestAborted);
        });
        app.MapPost("/v1/engine/choices",async(DecisionBrowse command,HttpContext c)=>{return await(await Peer(c)).Adapter.BrowseDecisionAsync(command,c.RequestAborted);});
        app.MapPost("/v1/engine/requests",async(EngineRequestReply command,HttpContext c)=>{return await(await Peer(c)).Adapter.ReplyToRequestAsync(command,c.RequestAborted);});
        app.MapPost("/v1/engine/privacy",async(HandPrivacyCommand command,HttpContext c)=>{var result=await(await Peer(c)).Adapter.RevokeHandPermissionsAsync(command,c.RequestAborted);if(result.Accepted&&command.AllowRequests is null)await app.Services.GetRequiredService<CompetitionBroadcasts>().RevokePlayer(Player(c).Id,command.GameId,c.RequestAborted);return result;});
        app.MapPost("/v1/engine/priority",async(PriorityControl command,HttpContext c)=>{return await(await Peer(c)).Adapter.ControlPriorityAsync(command,c.RequestAborted);});
        app.MapPost("/v1/engine/triggers",async(TriggerOrderControl command,HttpContext c)=>{return await(await Peer(c)).Adapter.ControlTriggerOrderAsync(command,c.RequestAborted);});
        app.MapGet("/v1/engine/events",async(HttpContext c)=>{
            var player=Player(c);var slots=streams.GetOrAdd(player.Id,_=>new(2));if(!slots.Wait(0)){c.Response.StatusCode=429;return;}
            var revoked=c.Items["revocation"] is CancellationToken r?r:CancellationToken.None;
            using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(c.RequestAborted,revoked);lifetime.CancelAfter(TimeSpan.FromSeconds(Math.Max(.1,Math.Min(30,(player.ExpiresUtc-DateTimeOffset.UtcNow).TotalSeconds))));
            try{await PlayerStreamRenewal.RunAsync(c,player.ExpiresUtc,lifetime.Token,async token=>{var peer=await Peer(c);c.Response.ContentType="text/event-stream";await foreach(var snapshot in peer.Adapter.WatchAsync(token)){token.ThrowIfCancellationRequested();await c.Response.WriteAsync("data: "+JsonSerializer.Serialize(snapshot,ServiceState.Json)+"\n\n",token);await c.Response.Body.FlushAsync(token);}});}finally{slots.Release();}
        });
    }
}
