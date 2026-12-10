using System.Diagnostics;
using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

/// <summary>Scheduling uses pinned native Swiss pairing; every game and score uses owned native seats.</summary>
public sealed class NativeCompetitionEngine(ServiceState state,NativePeers peers,string assets) : ICompetitionEngine
{
    private static readonly string[] LegalityJars=["lib/mage-1.4.63.jar","lib/mage-common-1.4.63.jar","lib/mage-sets-1.4.63.jar","plugins/mage-deck-constructed-1.4.63.jar"];
    private static readonly string[] M40LegalityHashes=["ac6cc8b6ff75a1d67b2371396a7ab142787742c3f3e0456af165cd6bcae8a3fe","8e581de84ccec48c69ce63e3a4dc653b4152e0aa83a2d82f75f91256dacc4772","029e6e185c5528c8a4575d68d7386e04122bd838596dc9bf4809a7cfc33837a4","b9a29524aa12b8b348d17fe5b2e625922974e0ede3aa23f2a38f022f53cfd2dd"];
    private string[]? legalityHashes;
    private string[] LegalityHashes=>legalityHashes??=LegalityJars.Select(path=>Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(Path.Combine(Path.GetDirectoryName(state.DirectoryPath)!,"engine","1.4.63-V2",path))))).ToArray();
    private readonly object policyGate=new();private DateTime policyDate;private string? policyStamp;
    private string PolicyStamp {get{lock(policyGate){
        // Native Standard/Pioneer/Modern set lists can depend on the host's calendar. Ask XMage;
        // do not duplicate its release/rotation rules. Refresh on its local calendar boundary.
        var today=DateTime.Today;if(policyStamp is null||policyDate!=today){var policies=Tool<Dictionary<string,string[]>>(new{operation="legality"},CancellationToken.None).GetAwaiter().GetResult();
            if(!LeagueService.AvailableFormats.SequenceEqual(policies.Keys)||policies.Values.Any(v=>v is null))throw new InvalidDataException("Native legality metadata is incomplete.");
            policyStamp=Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(policies,ServiceState.Json)));policyDate=today;
        }return policyStamp;
    }}}
    public string LegalityVersion=>"XMage-1.4.63-V2/"+Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.ASCII.GetBytes(string.Join("/",LegalityHashes))))+"/sets/"+PolicyStamp;
    // M4.0 did not store a stamp. Its exact shipped binaries and Dec 8 effective set lists are known.
    public bool LegacyLeagueLegalityCompatible=>LegalityHashes.SequenceEqual(M40LegalityHashes)&&PolicyStamp=="0c0b4313cc42ede5d8848eebe246e277b6cfab3f8023e0bcf2fd7c592007e9cb";
    private async Task<T> Tool<T>(object body,CancellationToken ct) {
        var cwd=Path.Combine(Path.GetDirectoryName(state.DirectoryPath)!,"engine","1.4.63-V2");
        var info=new ProcessStartInfo(Path.Combine(assets,"java","bin","java.exe")){WorkingDirectory=cwd,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true};
        foreach(var key in info.Environment.Keys.Where(k=>k.StartsWith("MTGONEXT_",StringComparison.OrdinalIgnoreCase)||k is "JAVA_TOOL_OPTIONS" or "_JAVA_OPTIONS" or "JDK_JAVA_OPTIONS").ToArray())info.Environment.Remove(key);
        foreach(var arg in new[]{"-Djava.awt.headless=true","-Dfile.encoding=UTF-8","-Dh2.bindAddress=127.0.0.1","-cp",Path.Combine(assets,"bridge","mtgonext-bridge.jar")+";"+Path.Combine(cwd,"lib","*")+";"+Path.Combine(cwd,"plugins","*"),"CompetitionTool"})info.ArgumentList.Add(arg);
        using var child=Process.Start(info)??throw new IOException("Native competition tool did not start.");
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(45));
        // Never emit native stderr (it may contain engine/session details).
        child.ErrorDataReceived+=(_,_)=>{};child.BeginErrorReadLine();
        try {
            await child.StandardInput.WriteLineAsync(JsonSerializer.Serialize(body,ServiceState.Json));child.StandardInput.Close();
            string? result=null;var count=0;
            while(await child.StandardOutput.ReadLineAsync(timeout.Token) is { } line){count+=line.Length;if(count>1048576)throw new IOException("Native competition output exceeded its bound.");if(line.StartsWith("MTGONEXT_COMPETITION ",StringComparison.Ordinal))result=line[21..];}
            await child.WaitForExitAsync(timeout.Token);
            if(child.ExitCode!=0||result is null)throw new IOException("The pinned native competition operation failed. No pairing or validation was invented.");
            return JsonSerializer.Deserialize<T>(result,ServiceState.Json)??throw new InvalidDataException("Missing native competition result.");
        }finally{if(!child.HasExited){child.Kill(true);await child.WaitForExitAsync(CancellationToken.None);}}
    }
    public Task<NativeDeckValidation> ValidateAsync(MultiplayerDeck deck,string format,CancellationToken ct)=>Tool<NativeDeckValidation>(new{operation="validate",format,entries=deck.Entries},ct);
    public Task<NativeSwissResult> PairSwissAsync(NativeSwissRequest r,CancellationToken ct)=>Tool<NativeSwissResult>(new{operation="swiss",r.Players,r.History,r.LastRound},ct);
    public async Task<CompetitionNativeBinding> StartAsync(CompetitionNativeStart r,CancellationToken ct) {
        PlayerLease first,second;PrivateTable t;
        lock(state.Gate){
            first=state.Database.Players.Single(p=>p.Id==r.First&&p.AccountId==r.First);second=state.Database.Players.Single(p=>p.Id==r.Second&&p.AccountId==r.Second);
            foreach(var p in new[]{first,second})if(p.ExpiresUtc<=DateTimeOffset.UtcNow||state.Database.Tables.Any(t=>t.Members.Contains(p.Id)&&t.Status is "creating" or "lobby" or "starting" or "playing" or "unknown" or "disconnected"))throw new IOException("Each player must be signed in and free of an unfinished table.");
            var competition=state.Database.Competitions.SingleOrDefault(e=>e.Pairings.Any(p=>p.Id==r.PairingId));
            var league=state.Database.Leagues.SingleOrDefault(e=>e.Matches.Any(m=>m.Id==r.PairingId&&m.First==r.First&&m.Second==r.Second&&m.Status=="starting"));
            if((competition is null)==(league is null))throw new InvalidDataException("One competition must own this native match.");
            t=new(){OwnerId=first.Id,Format=r.Format,PlayerCount=2,Name=competition?.Name??league!.Name,Status="starting",Members=[first.Id,second.Id],CompetitionId=competition?.Id,LeagueId=league?.Id,PairingId=r.PairingId,CreationCommand=Guid.NewGuid()};
            state.Database.Tables.Add(t);first.TableId=t.Id;second.TableId=t.Id;state.Save();
        }
        try {
            foreach(var p in new[]{first,second}){
                var peer=await peers.GetAsync(p,ct);var deck=p.Id==first.Id?r.FirstDeck:r.SecondDeck;var id=p.Id==first.Id?t.CreationCommand:Guid.NewGuid();
                var fields=new Dictionary<string,object?>{{"id",id},{"protocolVersion",1},{"operation",p.Id==first.Id?"create":"join"},{"format",r.Format},{"playerCount",2},{"displayName",p.DisplayName},{"password",t.Password},{"deckId",deck.Id},{"deckRevision",deck.Revision},{"entries",deck.Entries},{"winsNeeded",r.WinsNeeded},{"allowSpectators",t.CompetitionId is not null}};
                if(p.Id!=first.Id)fields["tableId"]=t.NativeId;
                var response=await peer.OperateAsync(fields,ct);
                if(!response.GetProperty("accepted").GetBoolean())throw new IOException("XMage rejected the locked deck or seat; this pairing needs review.");
                peer.Adapter.ExpectMatchStart(id);lock(state.Gate){t.Joined.Add(p.Id);if(p.Id==first.Id)t.NativeId=response.GetProperty("table").GetProperty("tableId").GetString();state.Save();}
            }
            var owner=await peers.GetAsync(first,ct);var started=await owner.OperateAsync(new{id=Guid.NewGuid(),protocolVersion=1,operation="start",tableId=t.NativeId},ct);
            if(!started.GetProperty("accepted").GetBoolean())throw new IOException("Native start was not confirmed; it will not be repeated.");
            lock(state.Gate){t.Status="playing";t.Revision++;state.Save();}
            return new(t.Id,first.Native!.SessionId,t.NativeId!,state.Database.Generation,second.Native!.SessionId);
        }catch{lock(state.Gate){t.Status="unknown";t.Error="Native preparation outcome is uncertain. No start was replayed.";state.Save();}throw;}
    }
    public async Task<CompetitionNativeProgress> ReadAsync(CompetitionNativeBinding b,Guid first,Guid second,int winsNeeded,CancellationToken ct) {
        PlayerLease a,z;lock(state.Gate){
            if(b.Generation!=state.Database.Generation)return new("review",null,"Rules-engine generation ended. No winner was awarded.");
            a=state.Database.Players.Single(p=>p.Id==first);z=state.Database.Players.Single(p=>p.Id==second);
            if(a.Native?.SessionId!=b.SessionId||z.Native?.SessionId!=b.SecondSessionId)return new("review",null,"Native player session binding changed.");
        }
        NativePeer ap,zp;
        try{ap=await peers.GetAsync(a,ct);zp=await peers.GetAsync(z,ct);}catch(Exception ex)when(ex is ArgumentException or InvalidOperationException){return new("review",null,"An owned native player process is unavailable. No game was recreated and no winner was awarded.");}
        var am=await ap.Adapter.ReadMatchAsync(ct);var zm=await zp.Adapter.ReadMatchAsync(ct);
        if(am.TableId!=b.NativeTableId||zm.TableId!=b.NativeTableId)return new("review",null,"Native table identity changed; no result was accepted.");
        if(am.Status!="finished"||zm.Status!="finished"){
            if(am.Status is "failed" or "terminated" or "unknown"||zm.Status is "failed" or "terminated" or "unknown")return new("review",null,"A native result is missing or ambiguous. An audited replacement is required.");
            var leftView=await ap.Adapter.ReadAsync(ct);var rightView=await zp.Adapter.ReadAsync(ct);var left=am.Scores.SingleOrDefault(s=>s.PlayerId==leftView.Engine?.PlayerId);var right=am.Scores.SingleOrDefault(s=>s.PlayerId==rightView.Engine?.PlayerId);
            var agree=am.SessionId==b.SessionId&&zm.SessionId==b.SecondSessionId&&am.GameIds.SequenceEqual(zm.GameIds)&&left is not null&&right is not null&&am.Scores.Length==2&&zm.Scores.Length==2&&am.Scores.All(s=>zm.Scores.Any(t=>t.PlayerId==s.PlayerId&&t.Wins==s.Wins));
            return new("playing",null,null,agree?left!.Wins:null,agree?right!.Wins:null,am.GameNumber,am.Status);
        }
        var av=await ap.Adapter.ReadAsync(ct);var zv=await zp.Adapter.ReadAsync(ct);
        return Normalize(b,first,second,winsNeeded,am,zm,av.Engine?.PlayerId,zv.Engine?.PlayerId);
    }
    public static CompetitionNativeProgress Normalize(CompetitionNativeBinding b,Guid first,Guid second,int winsNeeded,MatchInfo a,MatchInfo z,string? ownA,string? ownZ){
        if(a.Status!="finished"||z.Status!="finished"||a.TableId!=b.NativeTableId||z.TableId!=b.NativeTableId||a.SessionId!=b.SessionId||z.SessionId!=b.SecondSessionId||string.IsNullOrEmpty(ownA)||string.IsNullOrEmpty(ownZ)||ownA==ownZ||a.GameIds.IsDefaultOrEmpty||!a.GameIds.SequenceEqual(z.GameIds)||a.Scores.Length!=2||z.Scores.Length!=2)return new("review",null,"Native completion or identity evidence is incomplete.");
        var left=a.Scores.SingleOrDefault(s=>s.PlayerId==ownA);var right=a.Scores.SingleOrDefault(s=>s.PlayerId==ownZ);
        if(left is null||right is null||!a.Scores.All(s=>z.Scores.Any(t=>t.PlayerId==s.PlayerId&&t.Wins==s.Wins))||left.Wins<0||right.Wins<0||Math.Max(left.Wins,right.Wins)!=winsNeeded||left.Wins==right.Wins)return new("review",null,"A unique native score winner was not verified. No result was awarded.");
        var key=PlayerConnection.Digest(string.Join('|',b.Generation,b.NativeTableId,b.SessionId,b.SecondSessionId,string.Join(',',a.GameIds)));
        // Per-game prose is retained as native history, never parsed to choose a winner.
        var games=a.Games.IsDefault?[]:a.Games.Where(g=>a.GameIds.Contains(g.GameId)).ToArray();
        return new("complete",new(key,b.TableId,b.NativeTableId,b.Generation,b.SessionId,a.GameIds.ToArray(),first,second,left.Wins,right.Wins,left.Wins>right.Wins?first:second,a.Result??"Native completed match",games));
    }
    public async Task CloseAsync(CompetitionNativeBinding b,CancellationToken ct){
        PrivateTable t;lock(state.Gate)t=state.Database.Tables.Single(t=>t.Id==b.TableId);
        if(b.Generation!=state.Database.Generation||t.Status is "finished" or "lost" or "terminated")return;
        foreach(var id in t.Joined.OrderBy(id=>id==t.OwnerId?1:0)){
            var p=state.Database.Players.Single(p=>p.Id==id);var peer=await peers.GetAsync(p,ct);var match=await peer.Adapter.ReadMatchAsync(ct);
            if(match.Status is "finished" or "terminated" or "failed")continue;
            if(match.Status!="lobby")throw new IOException("An active native game must finish or be explicitly conceded by its player. Administrative metadata cannot end it.");
            var response=await peer.OperateAsync(new{id=Guid.NewGuid(),protocolVersion=1,operation="leave",tableId=t.NativeId},ct);if(!response.GetProperty("accepted").GetBoolean())throw new IOException("Native waiting seat closure was not confirmed.");
        }
        lock(state.Gate){t.Status="terminated";t.Revision++;state.Save();}
    }
}
