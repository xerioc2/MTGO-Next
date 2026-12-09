using System.Text.Json;
using MtgoNext.Domain;
namespace MtgoNext.Multiplayer.Server;

public sealed class LobbyService(ServiceState state,NativePeers peers)
{
    public async Task Refresh(PlayerLease player,CancellationToken ct){
        await state.Mutations.WaitAsync(ct);try{await RefreshCore(player,ct);}finally{state.Mutations.Release();}
    }
    private async Task RefreshCore(PlayerLease player,CancellationToken ct){
        PrivateTable? table;lock(state.Gate)table=state.Database.Tables.SingleOrDefault(t=>t.Id==player.TableId);
        if(table is null||table.Status is "finished" or "terminated" or "failed" or "closed" or "lost"||table.Persistent&&table.NativeId is null)return;
        PlayerLease owner;lock(state.Gate)owner=state.Database.Players.Single(p=>p.Id==table.OwnerId);var peer=await peers.GetAsync(owner,ct);var native=await peer.TableAsync(ct);var match=native.GetProperty("match");
        lock(state.Gate){
            var status=match.GetProperty("status").GetString();var changed=false;
            if(table.NativeId is null&&status=="lobby"&&match.GetProperty("startCommandId").GetString()==table.CreationCommand.ToString()){peer.Adapter.ExpectMatchStart(table.CreationCommand);table.NativeId=native.GetProperty("tableId").GetString();table.Joined.Add(owner.Id);changed=true;}
            if(status is "playing" or "sideboarding" or "waitingForNextGame" or "finished" or "terminated" or "unknown" or "disconnected" or "failed"){
                var next=status is "sideboarding" or "waitingForNextGame"?"playing":status!;
                if(table.Status!=next){table.Status=next;changed=true;}
                if(status=="finished"){table.Result=match.GetProperty("result").GetString();table.Error=null;}
            }else if(status=="lobby"&&table.NativeId is not null&&table.Status=="creating"){table.Status="lobby";changed=true;}
            if(changed){table.Revision++;state.Save();}
        }
    }
    private void CheckVersion(Guid id,int version){if(id==Guid.Empty||version!=1)throw new ArgumentException("Invalid multiplayer protocol or command ID");}
    private object DeckRequest(PlayerLease p,PrivateTable t,MultiplayerDeck deck,Guid id,string operation)=>new{id,protocolVersion=1,operation,format=t.Format,playerCount=t.PlayerCount,displayName=p.DisplayName,password=t.Password,deckId=deck.Id,deckRevision=deck.Revision,entries=deck.Entries};
    private static void CheckDeck(MultiplayerDeck deck){if(deck is null||deck.Id==Guid.Empty||deck.Revision<1||deck.Entries is not {Length:>0 and <=512}||deck.Entries.Any(e=>e is null||e.Name is not {Length:>0 and <=200}||e.Set is not {Length:<=20}||e.Number is not {Length:<=30}||e.Quantity<1||e.Quantity>1000))throw new ArgumentException("Invalid submitted deck. Native XMage decides its legality.");}
    public async Task<MultiplayerResult> Create(PlayerLease p,MultiplayerCreate request,CancellationToken ct){
        CheckVersion(request.Id,request.ProtocolVersion);CheckDeck(request.Deck);if(!new[]{"Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander"}.Contains(request.Format)||!(request.PlayerCount==2||request.Format=="Commander"&&request.PlayerCount==4))throw new ArgumentException("Unsupported private format/player count");
        await state.Mutations.WaitAsync(ct);try{
            var previous=state.Database.Tables.SingleOrDefault(t=>t.Id==p.TableId);if(previous is not null&&previous.Status is not("finished" or "terminated" or "failed"))return new(false,"Leave the current table before creating another",state.Lobby(p));
            if(state.Database.Tables.Count>=64)throw new InvalidOperationException("This bounded service run has reached its table limit");
            var peer=await peers.GetAsync(p,ct);var table=new PrivateTable{OwnerId=p.Id,Format=request.Format,PlayerCount=request.PlayerCount,CreationCommand=request.Id,Members=[p.Id]};lock(state.Gate){state.Database.Tables.Add(table);p.TableId=table.Id;state.Save();}
            var response=await peer.OperateAsync(DeckRequest(p,table,request.Deck,request.Id,"create"),ct);var accepted=response.GetProperty("accepted").GetBoolean();
            if(accepted)peer.Adapter.ExpectMatchStart(request.Id);
            lock(state.Gate){if(accepted){table.NativeId=response.GetProperty("table").GetProperty("tableId").GetString();table.Joined.Add(p.Id);table.Status="lobby";}else{table.Status="failed";table.Error=response.GetProperty("error").GetString();}
            table.Revision++;state.Save();return new(accepted,table.Error,state.Lobby(p));}
        }finally{state.Mutations.Release();}
    }
    public async Task<MultiplayerResult> Join(PlayerLease p,MultiplayerJoin request,CancellationToken ct){
        CheckVersion(request.Id,request.ProtocolVersion);CheckDeck(request.Deck);if(!MtgoNext.Sdk.Multiplayer.PlayerConnection.Token(request.Invite))throw new UnauthorizedAccessException();
        await state.Mutations.WaitAsync(ct);try{
            var table=state.Database.Tables.SingleOrDefault(t=>t.Invite==request.Invite&&t.InviteExpiresUtc>DateTimeOffset.UtcNow&&t.Status=="lobby")??throw new UnauthorizedAccessException();
            if(table.Persistent)throw new ArgumentException("This invitation belongs to a persistent account lobby. Sign in and use its account lobby workflow.");
            if(p.TableId is { } previous&&previous!=table.Id&&state.Database.Tables.Any(t=>t.Id==previous&&t.Status is not("finished" or "terminated" or "failed")))return new(false,"Leave your current table first",state.Lobby(p));
            if(!table.Members.Contains(p.Id)&&table.Members.Count>=table.PlayerCount)return new(false,"The private table is full",null);
            if(table.Joined.Contains(p.Id))return new(false,"Your deck is already submitted; readiness is separate",state.Lobby(p));
            var peer=await peers.GetAsync(p,ct);lock(state.Gate){if(!table.Members.Contains(p.Id))table.Members.Add(p.Id);p.TableId=table.Id;table.Revision++;state.Save();}
            var body=JsonSerializer.SerializeToElement(DeckRequest(p,table,request.Deck,request.Id,"join"),ServiceState.Json);var fields=body.Deserialize<Dictionary<string,JsonElement>>(ServiceState.Json)!;fields["tableId"]=JsonSerializer.SerializeToElement(table.NativeId);
            var response=await peer.OperateAsync(fields,ct);var accepted=response.GetProperty("accepted").GetBoolean();if(accepted)peer.Adapter.ExpectMatchStart(request.Id);lock(state.Gate){if(accepted)table.Joined.Add(p.Id);table.Revision++;state.Save();return new(accepted,accepted?null:response.GetProperty("error").GetString(),state.Lobby(p));}
        }finally{state.Mutations.Release();}
    }
    public async Task<MultiplayerResult> Control(PlayerLease p,MultiplayerControl request,CancellationToken ct){
        CheckVersion(request.Id,request.ProtocolVersion);await state.Mutations.WaitAsync(ct);try{
            var t=state.OwnedTable(p,request.TableId);if((t.CompetitionId is not null||t.LeagueId is not null))throw new UnauthorizedAccessException();if(p.TableId!=t.Id||t.Revision!=request.ExpectedRevision)return new(false,"The table changed. Refresh before another operation.",state.Lobby(p));
            if(request.Operation is "ready" or "notReady"){
                if(t.Status!="lobby"||!t.Joined.Contains(p.Id))return new(false,"Submit your own native-valid deck before readiness",state.Lobby(p));
                lock(state.Gate){if(request.Operation=="ready")t.Ready.Add(p.Id);else t.Ready.Remove(p.Id);}
            }else if(request.Operation=="start"){
                if(p.Id!=t.OwnerId||t.Status!="lobby"||t.Members.Count!=t.PlayerCount||t.Joined.Count!=t.PlayerCount||t.Ready.Count!=t.PlayerCount)return new(false,"Only the owner can start after every human submits a deck and marks ready",state.Lobby(p));
                var peer=await peers.GetAsync(p,ct);var response=await peer.OperateAsync(new{id=request.Id,protocolVersion=1,operation="start",tableId=t.NativeId},ct);if(!response.GetProperty("accepted").GetBoolean())return new(false,response.GetProperty("error").GetString(),state.Lobby(p));t.Status="starting";
            }else if(request.Operation is "leave" or "quit"){
                if(request.Operation=="leave"&&t.Status!="lobby")return new(false,"A live match requires explicit native quit or concession",state.Lobby(p));
                if(request.Operation=="leave"&&p.Id==t.OwnerId&&t.Members.Count>1)return new(false,"Other players must leave their seats before the owner closes this waiting table.",state.Lobby(p));
                if(request.Operation=="quit")lock(state.Gate){if(!t.Quitting.Add(p.Id))return new(false,"Native quit already requested. Wait for the authoritative result.",state.Lobby(p));state.Save();}
                var peer=await peers.GetAsync(p,ct);var response=await peer.OperateAsync(new{id=request.Id,protocolVersion=1,operation=request.Operation,tableId=t.NativeId},ct);if(!response.GetProperty("accepted").GetBoolean())return new(false,"Native leave/quit was not confirmed",state.Lobby(p));
                if(request.Operation=="leave")lock(state.Gate){if(p.Id==t.OwnerId)t.Status="terminated";else{t.Members.Remove(p.Id);t.Joined.Remove(p.Id);t.Ready.Remove(p.Id);}p.TableId=null;}
            }else if(request.Operation=="invite"){
                if(p.Id!=t.OwnerId||t.Status!="lobby")throw new UnauthorizedAccessException();t.Invite=MtgoNext.Sdk.Multiplayer.PlayerConnection.NewToken();t.InviteExpiresUtc=DateTimeOffset.UtcNow.AddMinutes(10);
            }else throw new ArgumentException("Unsupported multiplayer control");
            t.Revision++;state.Save();return new(true,null,state.Lobby(p));
        }finally{state.Mutations.Release();}
    }
}
