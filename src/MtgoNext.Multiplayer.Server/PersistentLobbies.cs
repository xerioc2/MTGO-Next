using System.Text.Json;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

public sealed class PersistentLobbies(ServiceState state,NativePeers peers)
{
    private static readonly string[] Formats=["Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander"];
    public void Map(WebApplication app) {
        PlayerLease Player(HttpContext c)=>(PlayerLease)c.Items["player"]!;
        app.MapPost("/v1/lobbies/create",(PrivateLobbyCreate r,HttpContext c)=>Create(Player(c),r,c.RequestAborted));
        app.MapPost("/v1/lobbies/join",(PrivateLobbyJoin r,HttpContext c)=>Join(Player(c),r,c.RequestAborted));
        app.MapPost("/v1/lobbies/open",(PrivateLobbyOpen r,HttpContext c)=>Open(Player(c),r,c.RequestAborted));
        app.MapPost("/v1/lobbies/deck",(PrivateLobbyDeck r,HttpContext c)=>Deck(Player(c),r,c.RequestAborted));
    }
    private MultiplayerResult Result(PlayerLease p,bool accepted=true,string? error=null)=>new(accepted,error,state.Lobby(p));
    private bool Occupied(PlayerLease p,Guid? except=null)=>state.Database.Tables.Any(t=>t.Id!=except&&t.Members.Contains(p.Id)&&t.Status is "creating" or "starting" or "playing" or "unknown" or "disconnected");
    private async Task<MultiplayerResult> Mutate(PlayerLease p,Guid id,int version,object body,Func<Task<MultiplayerResult>> work,CancellationToken ct) {
        if(p.AccountId is null)throw new ArgumentException("Persistent lobbies require a private-server account. Guest games remain available separately.");
        if(id==Guid.Empty||version!=1)throw new ArgumentException("Invalid lobby command identity or version.");
        var digest=PlayerConnection.Digest(JsonSerializer.Serialize(body,ServiceState.Json));
        await state.Mutations.WaitAsync(ct);try {
            lock(state.Gate) {
                var old=state.Database.LobbyReceipts.SingleOrDefault(r=>r.PlayerId==p.Id&&r.Id==id);
                if(old is not null)return old.Payload!=digest?Result(p,false,"Command ID reused with different contents."):old.Status=="complete"?Result(p,old.Accepted,old.Error):Result(p,false,"This request has an uncertain outcome. Synchronize current state; it was not repeated.");
                state.Database.LobbyReceipts.Add(new(p.Id,id,digest,"pending",false,null));while(state.Database.LobbyReceipts.Count>512)state.Database.LobbyReceipts.RemoveAt(0);state.Save();
            }
            try {
                var result=await work();lock(state.Gate){var i=state.Database.LobbyReceipts.FindIndex(r=>r.PlayerId==p.Id&&r.Id==id);state.Database.LobbyReceipts[i]=new(p.Id,id,digest,"complete",result.Accepted,result.Error);while(state.Database.LobbyReceipts.Count>512)state.Database.LobbyReceipts.RemoveAt(0);state.Save();}return result;
            }catch {lock(state.Gate){var i=state.Database.LobbyReceipts.FindIndex(r=>r.PlayerId==p.Id&&r.Id==id);state.Database.LobbyReceipts[i]=new(p.Id,id,digest,"unknown",false,null);state.Save();}throw;}
        }finally{state.Mutations.Release();}
    }
    public Task<MultiplayerResult> Create(PlayerLease p,PrivateLobbyCreate r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        if(string.IsNullOrWhiteSpace(r.Name)||r.Name.Length>64||r.Name.Any(char.IsControl)||!Formats.Contains(r.Format)||!(r.PlayerCount==2||r.Format=="Commander"&&r.PlayerCount==4))throw new ArgumentException("Choose a lobby name, supported format and two seats (or four for Commander).");
        lock(state.Gate) {
            if(Occupied(p))return Task.FromResult(Result(p,false,"Finish or explicitly close your current native match first."));
            if(state.Database.Tables.Count(t=>t.Persistent&&t.Status!="closed")>=64)return Task.FromResult(Result(p,false,"This private server has reached its lobby limit. Close an old lobby first."));
            var t=new PrivateTable{Persistent=true,Name=r.Name.Trim(),OwnerId=p.Id,Format=r.Format,PlayerCount=r.PlayerCount,Status="lobby",Members=[p.Id]};state.Database.Tables.Add(t);p.TableId=t.Id;state.Save();return Task.FromResult(Result(p));
        }
    },ct);
    public Task<MultiplayerResult> Join(PlayerLease p,PrivateLobbyJoin r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        lock(state.Gate) {
            var t=state.Database.Tables.SingleOrDefault(t=>t.Persistent&&t.Invite==r.Invite&&PlayerConnection.Token(r.Invite)&&t.InviteExpiresUtc>DateTimeOffset.UtcNow&&t.Status=="lobby")??throw new UnauthorizedAccessException();
            if(Occupied(p,t.Id))return Task.FromResult(Result(p,false,"Finish your current native match before joining another lobby."));
            if(!t.Members.Contains(p.Id)&&t.Members.Count>=t.PlayerCount)return Task.FromResult(Result(p,false,"The private lobby is full."));
            if(!t.Members.Contains(p.Id)){t.Members.Add(p.Id);t.Revision++;}p.TableId=t.Id;state.Save();return Task.FromResult(Result(p));
        }
    },ct);
    public Task<MultiplayerResult> Open(PlayerLease p,PrivateLobbyOpen r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        lock(state.Gate){var t=state.OwnedTable(p,r.TableId);if(!t.Persistent||t.Status=="closed")throw new UnauthorizedAccessException();if(Occupied(p,t.Id))return Task.FromResult(Result(p,false,"Return to the current native match first."));p.TableId=t.Id;state.Save();return Task.FromResult(Result(p));}
    },ct);
    public Task<MultiplayerResult> Deck(PlayerLease p,PrivateLobbyDeck r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        lock(state.Gate) {
            var t=state.OwnedTable(p,r.TableId);if(!t.Persistent||p.TableId!=t.Id)throw new UnauthorizedAccessException();
            if(t.Status!="lobby"||t.Revision!=r.ExpectedRevision)return Task.FromResult(Result(p,false,"The lobby changed. Synchronize before selecting a deck."));
            if(r.Deck is null||r.Deck.Id==Guid.Empty||r.Deck.Revision<1||r.Deck.Entries is not{Length:>0 and <=512}||r.Deck.Entries.Any(e=>e is null||e.Name is not{Length:>0 and <=200}||e.Set is not{Length:<=20}||e.Number is not{Length:<=30}||e.Quantity<1||e.Quantity>1000))throw new ArgumentException("Invalid submitted deck. XMage validates legality at match start.");
            t.Decks[p.Id]=r.Deck;t.Ready.Remove(p.Id);t.DeckErrors.Remove(p.Id);t.Revision++;state.Save();return Task.FromResult(Result(p));
        }
    },ct);
    public Task<MultiplayerResult> Control(PlayerLease p,MultiplayerControl r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,async()=>{
        var t=state.OwnedTable(p,r.TableId);
        if(!t.Persistent||p.TableId!=t.Id||(t.CompetitionId is not null||t.LeagueId is not null))throw new UnauthorizedAccessException();
        if(t.Revision!=r.ExpectedRevision)return Result(p,false,"The lobby changed. Synchronize before another operation.");
        switch(r.Operation) {
            case "ready":case "notReady":
                if(t.Status!="lobby"||!t.Decks.ContainsKey(p.Id))return Result(p,false,"Select your own deck before readiness. Native legality is checked at start.");
                if(r.Operation=="ready")t.Ready.Add(p.Id);else t.Ready.Remove(p.Id);break;
            case "invite":case "revoke-invite":
                if(p.Id!=t.OwnerId||t.Status!="lobby")throw new UnauthorizedAccessException();t.Invite=PlayerConnection.NewToken();t.InviteExpiresUtc=r.Operation=="invite"?DateTimeOffset.UtcNow.AddMinutes(10):DateTimeOffset.MinValue;break;
            case "start":
                if(p.Id!=t.OwnerId||t.Status!="lobby"||t.Members.Count!=t.PlayerCount||t.Decks.Count!=t.PlayerCount||t.Ready.Count!=t.PlayerCount)return Result(p,false,"Only the owner can start after each human selects a deck and explicitly marks ready.");
                if(t.Members.Any(id=>state.Database.Players.Single(x=>x.Id==id).ExpiresUtc<=DateTimeOffset.UtcNow))return Result(p,false,"Every member needs a current signed-in session before starting.");
                if(t.Members.Any(id=>Occupied(state.Database.Players.Single(x=>x.Id==id),t.Id)))return Result(p,false,"A member still has another active native match. Finish it before starting this lobby.");
                t.Status="starting";t.Error=null;t.CreationCommand=Guid.NewGuid();t.Revision++;state.Save();
                try {
                    foreach(var id in t.Members.OrderBy(id=>id==p.Id?0:1)) {
                        var member=state.Database.Players.Single(x=>x.Id==id);var peer=await peers.GetAsync(member,ct);var deck=t.Decks[id];var command=id==p.Id?t.CreationCommand:Guid.NewGuid();
                        var fields=new Dictionary<string,object?>{{"id",command},{"protocolVersion",1},{"operation",id==p.Id?"create":"join"},{"format",t.Format},{"playerCount",t.PlayerCount},{"displayName",member.DisplayName},{"password",t.Password},{"deckId",deck.Id},{"deckRevision",deck.Revision},{"entries",deck.Entries}};
                        if(id!=p.Id)fields["tableId"]=t.NativeId;
                        var response=await peer.OperateAsync(fields,ct);
                        if(!response.GetProperty("accepted").GetBoolean()) {
                            t.DeckErrors[id]=response.TryGetProperty("error",out var detail)?detail.GetString()??"Native deck was rejected.":"Native deck was rejected.";
                            t.Status="failed";t.Error=$"XMage could not accept {member.DisplayName}'s private deck or seat. No match is claimed. Review that deck and close the waiting native seats before returning.";t.Revision++;state.Save();return Result(p,false,t.Error);
                        }
                        peer.Adapter.ExpectMatchStart(command);t.Joined.Add(id);
                        if(id==p.Id)t.NativeId=response.GetProperty("table").GetProperty("tableId").GetString();
                        t.Revision++;state.Save();
                    }
                    var owner=await peers.GetAsync(p,ct);var started=await owner.OperateAsync(new{id=Guid.NewGuid(),protocolVersion=1,operation="start",tableId=t.NativeId},ct);
                    if(!started.GetProperty("accepted").GetBoolean()){t.Status="unknown";t.Error="Native match start was not confirmed. Synchronize; no start or game action will be replayed.";t.Revision++;state.Save();return Result(p,false,t.Error);}
                }catch {t.Status="unknown";t.Error="Match preparation outcome is uncertain. Synchronize the living native service; no native action was replayed.";t.Revision++;state.Save();throw;}
                break;
            case "return":
                if(t.Status is not("finished" or "terminated" or "failed" or "lost"))return Result(p,false,"A native match result, acknowledged closure or lost-engine status is required first.");
                if(t.Status=="failed"&&!await CloseWaiting(t,ct))return Result(p,false,"Some native waiting seats did not confirm closure. This lobby cannot be reused yet.");
                t.LastResult=t.Result??t.LastResult;t.Result=null;t.Error=null;t.Status="lobby";t.NativeId=null;t.Joined.Clear();t.Ready.Clear();t.Quitting.Clear();t.Decks.Clear();t.DeckErrors.Clear();t.Password=PlayerConnection.NewToken();break;
            case "leave":case "close":
                if(t.Status is not("lobby" or "finished" or "terminated" or "lost"))return Result(p,false,"An active or uncertain match requires its native lifecycle, not a metadata closure.");
                if(r.Operation=="close") {if(p.Id!=t.OwnerId)throw new UnauthorizedAccessException();t.Status="closed";t.InviteExpiresUtc=DateTimeOffset.MinValue;foreach(var member in state.Database.Players.Where(x=>x.TableId==t.Id))member.TableId=null;}
                else {if(p.Id==t.OwnerId&&t.Members.Count>1)return Result(p,false,"The owner must close the lobby or wait for the other members to leave.");t.Members.Remove(p.Id);t.Decks.Remove(p.Id);t.Ready.Remove(p.Id);p.TableId=null;if(p.Id==t.OwnerId)t.Status="closed";}
                break;
            case "quit":
                if(!t.Joined.Contains(p.Id)||t.Status is not("playing" or "starting"))return Result(p,false,"No owned active native seat is available to quit.");
                if(!t.Quitting.Add(p.Id))return Result(p,false,"Native quit already requested; synchronize its authoritative result.");state.Save();
                var quitting=await peers.GetAsync(p,ct);var result=await quitting.OperateAsync(new{id=r.Id,protocolVersion=1,operation="quit",tableId=t.NativeId},ct);if(!result.GetProperty("accepted").GetBoolean())return Result(p,false,"Native quit was not confirmed. Do not replay it.");break;
            default:throw new ArgumentException("Unsupported private lobby operation.");
        }
        t.Revision++;state.Save();return Result(p);
    },ct);
    private async Task<bool> CloseWaiting(PrivateTable t,CancellationToken ct) {
        foreach(var id in t.Joined.OrderBy(id=>id==t.OwnerId?1:0).ToArray()) {
            var p=state.Database.Players.Single(x=>x.Id==id);var peer=await peers.GetAsync(p,ct);var response=await peer.OperateAsync(new{id=Guid.NewGuid(),protocolVersion=1,operation="leave",tableId=t.NativeId},ct);
            if(!response.GetProperty("accepted").GetBoolean())return false;t.Joined.Remove(id);state.Save();
        }
        return true;
    }
}
