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
}
public sealed class PlayerLease
{
    public Guid Id {get;set;}=Guid.NewGuid();public string DisplayName {get;set;}="";
    public string AccessHash {get;set;}="";public DateTimeOffset ExpiresUtc {get;set;}
    public Guid? TableId {get;set;}public DateTimeOffset SeenUtc {get;set;}
    public NativeBinding? Native {get;set;}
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
}
public sealed class ServiceState
{
    public static readonly JsonSerializerOptions Json=new(JsonSerializerDefaults.Web);
    public ServiceDatabase Database {get;}public object Gate {get;}=new();public SemaphoreSlim Mutations {get;}=new(1);
    public string DirectoryPath {get;}private string FilePath=>Path.Combine(DirectoryPath,"registry.json");
    public ServiceState(string root){DirectoryPath=Path.GetFullPath(root);PrivateMultiplayerFiles.Secure(DirectoryPath);PrivateMultiplayerFiles.NoLinks(FilePath);Database=File.Exists(FilePath)?JsonSerializer.Deserialize<ServiceDatabase>(File.ReadAllText(FilePath),Json)??throw new InvalidDataException("Invalid private service registry"):new();Save();}
    public void Save(){lock(Gate)PrivateMultiplayerFiles.Write(FilePath,JsonSerializer.Serialize(Database,Json));}
    public bool Operator(string? bearer)=>PlayerConnection.Token(bearer)&&CryptographicOperations.FixedTimeEquals(System.Text.Encoding.ASCII.GetBytes(bearer!),System.Text.Encoding.ASCII.GetBytes(Database.OperatorToken));
    public PlayerLease? Authenticate(string? token){if(!PlayerConnection.Token(token))return null;var hash=PlayerConnection.Digest(token!);lock(Gate){var p=Database.Players.SingleOrDefault(p=>p.AccessHash==hash&&p.ExpiresUtc>DateTimeOffset.UtcNow);if(p is not null)p.SeenUtc=DateTimeOffset.UtcNow;return p;}}
    public (PlayerLease Player,string Token) Redeem(string code,string name){
        if(!PlayerConnection.Token(code)||string.IsNullOrWhiteSpace(name)||name.Length>32||name.Any(char.IsControl))throw new ArgumentException("Invalid player access code or display name");
        lock(Gate){var hash=PlayerConnection.Digest(code);if(!Database.PairingCodes.Remove(hash,out var expires)||expires<=DateTimeOffset.UtcNow)throw new UnauthorizedAccessException();if(Database.Players.Count>=8)throw new InvalidOperationException("This controlled service supports at most eight player identities per run");var token=PlayerConnection.NewToken();var p=new PlayerLease{DisplayName=name.Trim(),AccessHash=PlayerConnection.Digest(token),ExpiresUtc=DateTimeOffset.UtcNow.AddHours(8),SeenUtc=DateTimeOffset.UtcNow};Database.Players.Add(p);Save();return(p,token);}
    }
    public string IssueCode(int seconds){if(seconds<5||seconds>600)throw new ArgumentException("Access codes expire in 5–600 seconds");lock(Gate){foreach(var key in Database.PairingCodes.Where(x=>x.Value<=DateTimeOffset.UtcNow).Select(x=>x.Key).ToArray())Database.PairingCodes.Remove(key);if(Database.PairingCodes.Count>=32)throw new InvalidOperationException("Too many unredeemed access codes");var code=PlayerConnection.NewToken();Database.PairingCodes[PlayerConnection.Digest(code)]=DateTimeOffset.UtcNow.AddSeconds(seconds);Save();return code;}}
    public PrivateTable OwnedTable(PlayerLease p,Guid id){lock(Gate)return Database.Tables.SingleOrDefault(t=>t.Id==id&&t.Members.Contains(p.Id))??throw new UnauthorizedAccessException();}
    public MultiplayerLobby Lobby(PlayerLease p){lock(Gate){var t=Database.Tables.SingleOrDefault(t=>t.Id==p.TableId&&t.Members.Contains(p.Id));var table=t is null?null:new MultiplayerTable(1,t.Id,t.Revision,t.Format,t.PlayerCount,t.OwnerId,t.Status,t.Members.Select(id=>{var member=Database.Players.Single(x=>x.Id==id);return new MultiplayerSlot(id,member.DisplayName,t.Ready.Contains(id),DateTimeOffset.UtcNow-member.SeenUtc<TimeSpan.FromSeconds(20),t.Joined.Contains(id),id==p.Id,t.Quitting.Contains(id));}).ToArray(),p.Id==t.OwnerId&&t.Status=="lobby"?t.Invite:null,p.Id==t.OwnerId?t.InviteExpiresUtc:null,t.Result,t.Error);return new(1,new(1,p.Id,p.DisplayName,p.ExpiresUtc,Path.GetFileName(DirectoryPath)),table,["Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander"],true);}}
}
