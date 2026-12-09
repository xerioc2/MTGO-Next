using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection;
using MtgoNext.Data;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Host.Multiplayer;

public sealed record AccountServer(int ProtocolVersion,string Address,string Fingerprint,bool TrustConfirmed=false);
public sealed record RememberedServer(string Address,string Fingerprint,string UserName);
public sealed record LocalAccountRegister(int ProtocolVersion,string Address,string Fingerprint,bool TrustConfirmed,string Code,string UserName,string DisplayName,string Password) {public override string ToString()=>"[private account registration]";}
public sealed record LocalAccountSignIn(int ProtocolVersion,string Address,string Fingerprint,bool TrustConfirmed,string UserName,string Password,bool RememberAccount=false,bool ReplaceExistingSession=false) {public override string ToString()=>"[private account sign-in]";}
public sealed record LocalLobbyDeck(Guid Id,int ProtocolVersion,Guid TableId,long ExpectedRevision,Guid DeckId,long DeckRevision);

public sealed partial class MultiplayerClient
{
    private IDataProtector Protector() {
        if(!OperatingSystem.IsWindows())throw new PlatformNotSupportedException("Remembered accounts require Windows protected storage.");
        var root=Path.Combine(Path.GetDirectoryName(file)!,"keys");PrivateMultiplayerFiles.Secure(root);
        return DataProtectionProvider.Create(new DirectoryInfo(root),b=>{if(!OperatingSystem.IsWindows())throw new PlatformNotSupportedException();b.SetApplicationName("MTGO Next desktop credentials v1").ProtectKeysWithDpapi();}).CreateProtector("player credential");
    }
    private PlayerCredential? ReadCredential() {
        var text=File.ReadAllText(file);using var doc=JsonDocument.Parse(text);
        if(doc.RootElement.TryGetProperty("protected",out var secured))text=Protector().Unprotect(secured.GetString()!);
        return JsonSerializer.Deserialize<PlayerCredential>(text,Json);
    }
    private void StoreCredential(PlayerCredential saved,bool remember) {
        if(remember)PrivateMultiplayerFiles.Write(file,JsonSerializer.Serialize(new{ @protected=Protector().Protect(JsonSerializer.Serialize(saved,Json)) },Json));
        else {PrivateMultiplayerFiles.NoLinks(file);if(File.Exists(file))File.Delete(file);}
    }
    public RememberedServer[] RememberedServers() {
        if(!ClientMode)return [];
        var path=Path.Combine(Path.GetDirectoryName(file)!,"servers.json");PrivateMultiplayerFiles.NoLinks(path);
        return File.Exists(path)?JsonSerializer.Deserialize<RememberedServer[]>(File.ReadAllText(path),Json)??[]:[];
    }
    public object ReviewAccountServer(AccountServer r) {
        if(!ClientMode||r.ProtocolVersion!=1||r.Fingerprint is not{Length:64}||!r.Fingerprint.All(Uri.IsHexDigit))throw new ArgumentException("Enter the private server address and its full SHA-256 fingerprint.");
        var address=LanPolicy.Address(r.Address);return new{address=address.AbsoluteUri,fingerprint=r.Fingerprint.ToLowerInvariant(),requiresTrust=true};
    }
    private HttpClient AccountClient(AccountServer r) {
        ReviewAccountServer(r);if(!r.TrustConfirmed)throw new ArgumentException("Explicitly verify this server's full fingerprint before sending account credentials.");
        return PlayerConnection.CreateClient(LanPolicy.Address(r.Address),r.Fingerprint);
    }
    private static async Task<JsonElement> AccountPost(HttpClient candidate,string route,object body,CancellationToken ct) {
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(20));
        using var response=await candidate.PostAsJsonAsync(route,body,timeout.Token);
        var result=await response.Content.ReadFromJsonAsync<JsonElement>(timeout.Token);
        if(!response.IsSuccessStatusCode)throw new ArgumentException(result.TryGetProperty("error",out var error)?error.GetString():"Account request was rejected. No request was repeated.");
        return result;
    }
    public async Task<object> Register(LocalAccountRegister r,CancellationToken ct) {
        using var candidate=AccountClient(new(r.ProtocolVersion,r.Address,r.Fingerprint,r.TrustConfirmed));
        var code=PlayerConnection.Parse(r.Code);if(code.Address!=candidate.BaseAddress||!string.Equals(code.Fingerprint,r.Fingerprint,StringComparison.OrdinalIgnoreCase))throw new ArgumentException("The enrollment code belongs to a different server identity.");
        return await AccountPost(candidate,"v1/accounts/register",new{protocolVersion=1,code=code.PairingCode,userName=r.UserName,displayName=r.DisplayName,password=r.Password},ct);
    }
    public async Task<MultiplayerLobby> SignIn(LocalAccountSignIn r,CancellationToken ct) {
        using var candidate=AccountClient(new(r.ProtocolVersion,r.Address,r.Fingerprint,r.TrustConfirmed));
        var result=await AccountPost(candidate,"v1/accounts/sign-in",new{protocolVersion=1,userName=r.UserName,password=r.Password,replaceExistingSession=r.ReplaceExistingSession},ct);
        var token=result.GetProperty("accessToken").GetString()??throw new InvalidDataException();
        candidate.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",token);
        var lobby=await candidate.GetFromJsonAsync<MultiplayerLobby>("v1/lobby",ct)??throw new InvalidDataException();
        if(lobby.Identity?.PersistentAccount!=true||lobby.Identity.PlayerId==Guid.Empty)throw new InvalidDataException("Invalid signed-in account identity.");
        var saved=new PlayerCredential(candidate.BaseAddress!.AbsoluteUri,r.Fingerprint.ToLowerInvariant(),token,lobby.Identity);StoreCredential(saved,r.RememberAccount);Install(saved);
        if(r.RememberAccount){var servers=RememberedServers().Where(s=>s.Address!=saved.Address).Prepend(new RememberedServer(saved.Address,saved.Fingerprint,r.UserName)).Take(8).ToArray();PrivateMultiplayerFiles.Write(Path.Combine(Path.GetDirectoryName(file)!,"servers.json"),JsonSerializer.Serialize(servers,Json));}
        return lobby;
    }
    public async Task<MultiplayerLobby> SignOut(ForgetPlayerConnection r,CancellationToken ct) {
        if(r.ProtocolVersion!=1||!r.Confirmed)throw new ArgumentException("Explicitly confirm sign-out. Active native clocks may continue.");
        await Post<JsonElement>("v1/accounts/sign-out",new{},ct);return Forget(true);
    }
}
public static class AccountClientEndpoints
{
    public static void Map(WebApplication app) {
        CompetitionClientEndpoints.Map(app);
        LeagueClientEndpoints.Map(app);
        app.MapGet("/api/multiplayer/servers",(MultiplayerClient remote)=>remote.RememberedServers());
        app.MapPost("/api/multiplayer/server/review",(AccountServer r,MultiplayerClient remote)=>remote.ReviewAccountServer(r));
        app.MapPost("/api/multiplayer/accounts/register",(LocalAccountRegister r,MultiplayerClient remote,CancellationToken ct)=>remote.Register(r,ct));
        app.MapPost("/api/multiplayer/accounts/sign-in",(LocalAccountSignIn r,MultiplayerClient remote,CancellationToken ct)=>remote.SignIn(r,ct));
        app.MapPost("/api/multiplayer/accounts/sign-out",(ForgetPlayerConnection r,MultiplayerClient remote,CancellationToken ct)=>remote.SignOut(r,ct));
        app.MapPost("/api/multiplayer/lobbies/create",(PrivateLobbyCreate r,MultiplayerClient remote,CancellationToken ct)=>remote.Post<MultiplayerResult>("v1/lobbies/create",r,ct));
        app.MapPost("/api/multiplayer/lobbies/join",(PrivateLobbyJoin r,MultiplayerClient remote,CancellationToken ct)=>remote.Post<MultiplayerResult>("v1/lobbies/join",r,ct));
        app.MapPost("/api/multiplayer/lobbies/open",(PrivateLobbyOpen r,MultiplayerClient remote,CancellationToken ct)=>remote.Post<MultiplayerResult>("v1/lobbies/open",r,ct));
        app.MapPost("/api/multiplayer/lobbies/deck",(LocalLobbyDeck r,LocalStore store,MultiplayerClient remote,CancellationToken ct)=>{
            var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==r.DeckId&&d.Revision==r.DeckRevision)??throw new ArgumentException("The selected saved deck changed. Reload before submitting.");
            var entries=deck.Entries.Select(e=>{var c=store.Get(e.CardId)??throw new InvalidDataException("Saved printing missing");return new EngineDeckEntry(c.Name,c.SetCode,c.CollectorNumber,e.Quantity,e.Sideboard,DeckRoles.Region(e));}).ToArray();
            return remote.Post<MultiplayerResult>("v1/lobbies/deck",new PrivateLobbyDeck(r.Id,r.ProtocolVersion,r.TableId,r.ExpectedRevision,new(deck.Id,deck.Revision,entries)),ct);
        });
    }
}
