using System.Text.Json;
using System.Security.Cryptography;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

public sealed class ServiceDatabase
{
    public string OperatorToken {get;set;}=PlayerConnection.NewToken();
    public List<PlayerLease> Players {get;set;}=[];
    public Dictionary<string,DateTimeOffset> PairingCodes {get;set;}=[];
    public List<PrivateTable> Tables {get;set;}=[];
    public string Generation {get;set;}="";
    public List<PrivateAccount> Accounts {get;set;}=[];
    public List<LobbyReceipt> LobbyReceipts {get;set;}=[];
    public List<CompetitionRecord> Competitions {get;set;}=[];
    public List<CompetitionReceipt> CompetitionReceipts {get;set;}=[];
    public List<BroadcastReceipt> BroadcastReceipts {get;set;}=[];
    public NativeBinding? Observer {get;set;}
    public List<LeagueRecord> Leagues {get;set;}=[];
    public List<LeagueReceipt> LeagueReceipts {get;set;}=[];
    public List<PlayerProfileRecord> Profiles {get;set;}=[];
}
public sealed class PlayerLease
{
    public Guid Id {get;set;}=Guid.NewGuid();public string DisplayName {get;set;}="";
    public string AccessHash {get;set;}="";public DateTimeOffset ExpiresUtc {get;set;}
    public Guid? TableId {get;set;}public DateTimeOffset SeenUtc {get;set;}
    public NativeBinding? Native {get;set;}
    public Guid? AccountId {get;set;}public Guid? AccountSessionId {get;set;}
}
public sealed class NativeBinding
{
    public int Port {get;set;}public int Pid {get;set;}public DateTimeOffset StartedUtc {get;set;}
    public string Token {get;set;}="";public string SessionId {get;set;}="";
}
public sealed class PrivateTable
{
    public Guid Id {get;set;}=Guid.NewGuid();public long Revision {get;set;}=1;public Guid OwnerId {get;set;}
    public string Format {get;set;}="Modern";public int PlayerCount {get;set;}=2;
    public string Password {get;set;}=PlayerConnection.NewToken();public string Invite {get;set;}=PlayerConnection.NewToken();
    public DateTimeOffset InviteExpiresUtc {get;set;}=DateTimeOffset.UtcNow.AddMinutes(10);
    public string? NativeId {get;set;}public string Status {get;set;}="creating";public string? Result {get;set;}public string? Error {get;set;}
    public Guid CreationCommand {get;set;}public List<Guid> Members {get;set;}=[];public HashSet<Guid> Joined {get;set;}=[];public HashSet<Guid> Ready {get;set;}=[];
    public HashSet<Guid> Quitting {get;set;}=[];
    public bool Persistent {get;set;}public string Name {get;set;}="Private game";
    public string? LastResult {get;set;}
    public Dictionary<Guid,MultiplayerDeck> Decks {get;set;}=[];
    public Dictionary<Guid,string> DeckErrors {get;set;}=[];
    public Guid? CompetitionId {get;set;}public Guid? PairingId {get;set;}
    public Guid? LeagueId {get;set;}
}
public sealed class ServiceState
{
    public static readonly JsonSerializerOptions Json=new(JsonSerializerDefaults.Web);
    public ServiceDatabase Database {get;}public object Gate {get;}=new();public SemaphoreSlim Mutations {get;}=new(1);
    public string DirectoryPath {get;}public string PersistentPath {get;}private string FilePath=>Path.Combine(PersistentPath,"registry.json");
    public ServiceState(string root,string? persistentRoot=null){
        DirectoryPath=Path.GetFullPath(root);PersistentPath=Path.GetFullPath(persistentRoot??root);
        PrivateMultiplayerFiles.Secure(DirectoryPath);PrivateMultiplayerFiles.Secure(PersistentPath);PrivateMultiplayerFiles.NoLinks(FilePath);
        Database=File.Exists(FilePath)?JsonSerializer.Deserialize<ServiceDatabase>(File.ReadAllText(FilePath),Json)??throw new InvalidDataException("Invalid private service registry"):new();
        var generation=Path.GetFileName(DirectoryPath);
        for(var i=0;i<Database.BroadcastReceipts.Count;i++)if(Database.BroadcastReceipts[i].State=="pending")Database.BroadcastReceipts[i]=Database.BroadcastReceipts[i] with{State="unknown"};
        // A process restart never resubmits a pending external operation or silently requeues a player.
        foreach(var league in Database.Leagues){
            // Additive M4.0 migration: the existing season selector and every native/result ID stay intact.
            if(league.LeagueId==Guid.Empty)league.LeagueId=league.Id;
            if(league.SeasonState.Length==0)league.SeasonState=league.Status=="ended"||league.EndsAt<=DateTimeOffset.UtcNow?"closed":league.StartsAt<=DateTimeOffset.UtcNow?"active":league.RegistrationOpens<=DateTimeOffset.UtcNow?"registration":"planned";
            foreach(var course in league.Courses){course.QueuedAt=null;course.QueueExpiresUtc=null;}
            foreach(var match in league.Matches.Where(m=>m.Status=="offered")){match.Status="cancelled";match.Notice="Server restarted before both players accepted. Join the queue again.";}
            foreach(var match in league.Matches.Where(m=>m.Status=="starting")){match.Status="review";match.Notice="Server restarted during native preparation. The uncertain start was not repeated.";}
            league.Revision++;
        }
        for(var i=0;i<Database.LeagueReceipts.Count;i++)if(Database.LeagueReceipts[i].State=="pending")Database.LeagueReceipts[i]=Database.LeagueReceipts[i] with{State="unknown"};
        if(Database.Generation.Length>0&&Database.Generation!=generation){
            Database.OperatorToken=PlayerConnection.NewToken();Database.PairingCodes.Clear();
            Database.Observer=null;
            foreach(var league in Database.Leagues){
                foreach(var match in league.Matches.Where(m=>m.Status is "starting" or "playing")){match.Status="review";match.Notice="The rules-engine run ended. No game was restored and no result was awarded.";}
            }
            for(var i=0;i<Database.LobbyReceipts.Count;i++)if(Database.LobbyReceipts[i].Status=="pending")Database.LobbyReceipts[i]=Database.LobbyReceipts[i] with{Status="unknown"};
            for(var i=0;i<Database.CompetitionReceipts.Count;i++)if(Database.CompetitionReceipts[i].State=="pending")Database.CompetitionReceipts[i]=Database.CompetitionReceipts[i] with{State="unknown"};
            foreach(var e in Database.Competitions.Where(e=>e.Status is not("complete" or "cancelled"))){
                foreach(var pair in e.Pairings.Where(p=>p.Status is "starting" or "playing")){pair.Status="review";pair.Error="The rules-engine run ended. No game was restored and no winner was awarded.";}
                if(e.CurrentRound>0){e.Status="paused";e.NextRoundAt=null;e.Notice="Previous engine run ended. History and locked decks survive; interrupted matches require an audited replacement.";e.Revision++;}
            }
            foreach(var p in Database.Players){p.Native=null;p.AccessHash="";p.AccountSessionId=null;p.ExpiresUtc=DateTimeOffset.MinValue;p.SeenUtc=DateTimeOffset.MinValue;}
            foreach(var t in Database.Tables){
                if(t.Status is not("finished" or "terminated" or "failed" or "closed" or "lost")){
                    var waiting=t.Persistent&&t.Status=="lobby";
                    t.Status=waiting?"lobby":"lost";t.Error=waiting?null:"The previous rules-engine run ended. This match was lost; lobby membership is preserved, but no game was restored.";
                }
                t.NativeId=null;t.Joined.Clear();t.Ready.Clear();t.Decks.Clear();t.DeckErrors.Clear();t.Quitting.Clear();t.Invite=PlayerConnection.NewToken();t.InviteExpiresUtc=DateTimeOffset.MinValue;t.Revision++;
            }
        }
        Database.Generation=generation;Save();
    }
    public void Save(){lock(Gate)PrivateMultiplayerFiles.Write(FilePath,JsonSerializer.Serialize(Database,Json));}
    public bool Operator(string? bearer)=>PlayerConnection.Token(bearer)&&CryptographicOperations.FixedTimeEquals(System.Text.Encoding.ASCII.GetBytes(bearer!),System.Text.Encoding.ASCII.GetBytes(Database.OperatorToken));
    public PlayerLease? Authenticate(string? token){if(!PlayerConnection.Token(token))return null;var hash=PlayerConnection.Digest(token!);lock(Gate){var p=Database.Players.SingleOrDefault(p=>p.AccountId is null&&p.AccessHash==hash&&p.ExpiresUtc>DateTimeOffset.UtcNow);if(p is not null)p.SeenUtc=DateTimeOffset.UtcNow;return p;}}
    public (PlayerLease Player,string Token) Redeem(string code,string name){
        if(!PlayerConnection.Token(code)||string.IsNullOrWhiteSpace(name)||name.Length>32||name.Any(char.IsControl))throw new ArgumentException("Invalid player access code or display name");
        lock(Gate){var hash=PlayerConnection.Digest(code);if(!Database.PairingCodes.Remove(hash,out var expires)||expires<=DateTimeOffset.UtcNow)throw new UnauthorizedAccessException();if(Database.Players.Count(p=>p.AccountId is null&&p.ExpiresUtc>DateTimeOffset.UtcNow)>=8)throw new InvalidOperationException("This private service supports at most eight live guest identities");var token=PlayerConnection.NewToken();var p=new PlayerLease{DisplayName=name.Trim(),AccessHash=PlayerConnection.Digest(token),ExpiresUtc=DateTimeOffset.UtcNow.AddHours(8),SeenUtc=DateTimeOffset.UtcNow};Database.Players.Add(p);Save();return(p,token);}
    }
    public string IssueCode(int seconds){if(seconds<5||seconds>600)throw new ArgumentException("Access codes expire in 5–600 seconds");lock(Gate){foreach(var key in Database.PairingCodes.Where(x=>x.Value<=DateTimeOffset.UtcNow).Select(x=>x.Key).ToArray())Database.PairingCodes.Remove(key);if(Database.PairingCodes.Count>=32)throw new InvalidOperationException("Too many unredeemed access codes");var code=PlayerConnection.NewToken();Database.PairingCodes[PlayerConnection.Digest(code)]=DateTimeOffset.UtcNow.AddSeconds(seconds);Save();return code;}}
    public PrivateTable OwnedTable(PlayerLease p,Guid id){lock(Gate)return Database.Tables.SingleOrDefault(t=>t.Id==id&&t.Members.Contains(p.Id))??throw new UnauthorizedAccessException();}
    public MultiplayerIdentity Identity(PlayerLease p){lock(Gate)return new(1,p.Id,p.DisplayName,p.ExpiresUtc,Database.Generation,p.AccountId is not null,Database.Accounts.SingleOrDefault(a=>a.Id==p.AccountId)?.UserName);}
    public MultiplayerLobby Lobby(PlayerLease p){lock(Gate){var t=Database.Tables.SingleOrDefault(t=>t.Id==p.TableId&&t.Members.Contains(p.Id));var deck=t?.Decks.GetValueOrDefault(p.Id);var table=t is null?null:new MultiplayerTable(1,t.Id,t.Revision,t.Format,t.PlayerCount,t.OwnerId,t.Status,t.Members.Select(id=>{var member=Database.Players.Single(x=>x.Id==id);return new MultiplayerSlot(id,member.DisplayName,t.Ready.Contains(id),DateTimeOffset.UtcNow-member.SeenUtc<TimeSpan.FromSeconds(20),t.Persistent?t.Decks.ContainsKey(id):t.Joined.Contains(id),id==p.Id,t.Quitting.Contains(id));}).ToArray(),p.Id==t.OwnerId&&t.Status=="lobby"?t.Invite:null,p.Id==t.OwnerId?t.InviteExpiresUtc:null,t.Result??t.LastResult,t.Error,t.Name,t.Persistent,deck?.Id,deck?.Revision,t.DeckErrors.GetValueOrDefault(p.Id));return new(1,Identity(p),table,["Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander"],true,null,Database.Tables.Where(x=>x.Persistent&&x.Members.Contains(p.Id)&&x.Status!="closed").Select(x=>new PrivateLobbySummary(x.Id,x.Name,x.Format,x.PlayerCount,x.Members.Count,x.Status,x.OwnerId==p.Id,x.Result??x.LastResult)).ToArray());}}
}
public sealed record LobbyReceipt(Guid PlayerId,Guid Id,string Payload,string Status,bool Accepted,string? Error);
