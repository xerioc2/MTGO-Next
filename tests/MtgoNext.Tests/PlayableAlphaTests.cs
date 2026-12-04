using System.Collections.Immutable;
using System.Net;
using System.Net.Http.Json;
using MtgoNext.Data;
using MtgoNext.Domain;
using MtgoNext.XMage;
using Xunit;

public sealed class PlayableAlphaTests : IDisposable
{
    private readonly string directory=Path.Combine(Path.GetTempPath(),"mtgo-alpha-"+Guid.NewGuid());
    private LocalStore Store(){var s=new LocalStore(Path.Combine(directory,"library.sqlite"));s.SeedPlayableDecks();return s;}
    [Fact] public void StarterSeedKeepsStableIdsAndSavedEditsAcrossInstances(){
        var s=Store();var d=Assert.Single(s.ReadLibrary().Decks);Assert.Equal(60,d.Entries.Where(e=>!e.Sideboard).Sum(e=>e.Quantity));Assert.Equal(15,d.Entries.Where(e=>e.Sideboard).Sum(e=>e.Quantity));
        var saved=s.Save(d with{Name="Preserved"});var reopened=Assert.Single(Store().ReadLibrary().Decks);Assert.Equal(saved,reopened with{Entries=saved.Entries});Assert.Equal(d.Id,reopened.Id);
    }
    [Fact] public void InvalidNewDeckLeavesLibraryUntouched(){
        var s=Store();var before=s.ReadLibrary();Assert.Throws<ArgumentException>(()=>s.CreateWithEntries("Invalid","Modern","",[new("unrecognized",1,false)]));
        Assert.Equal(before.Decks.Select(d=>d.Id),s.ReadLibrary().Decks.Select(d=>d.Id));
        Assert.Throws<ArgumentException>(()=>DeckText.Parse("4 Not a Real Card",s));
    }
    [Fact] public void DuplicateEntriesAreRejectedBeforeDeckCreation(){
        var s=Store();Assert.Throws<ArgumentException>(()=>s.CreateWithEntries("Duplicate","Modern","",[new("m25-mountain",1,false),new("m25-mountain",1,false)]));Assert.Single(s.ReadLibrary().Decks);
    }
    [Fact] public void StaleLibraryRevisionCannotOverwriteDeck(){
        var s=Store();var original=Assert.Single(s.ReadLibrary().Decks);s.Save(original with{Name="Current"});Assert.Throws<MtgoNext.Application.RevisionConflictException>(()=>s.Save(original));Assert.Equal("Current",Assert.Single(s.ReadLibrary().Decks).Name);
    }
    [Fact] public void LegacyMigrationPreservesOriginalBackupAndStableLibraryIdentity(){
        var s=Store();var path=Path.Combine(directory,"legacy.json");var text=System.Text.Json.JsonSerializer.Serialize(new Deck("User draft",[new("m25-mountain",24,false)]),new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web));File.WriteAllText(path,text);
        s.MigrateLegacy(path);var migrated=Assert.Single(s.ReadLibrary().Decks,d=>d.Name=="User draft");Assert.Equal(text,File.ReadAllText(path));Assert.Equal(File.ReadAllBytes(path),File.ReadAllBytes(path+".pre-library.bak"));
        s.MigrateLegacy(path);Assert.Equal(migrated.Id,Assert.Single(s.ReadLibrary().Decks,d=>d.Name=="User draft").Id);Assert.Equal(2,s.ReadLibrary().Decks.Length);
    }
    private static readonly BridgeCredentials Credential=new(new string('a',43),"11111111-1111-4111-8111-111111111111");
    private static MatchInfo Match(int number,string table="table",string start="start")=>new(true,Credential.SessionId,number,"playing",["Modern"],["practice"],table,number,Enumerable.Range(1,number).Select(n=>"g"+n).ToImmutableArray(),null,null,Guid.NewGuid(),1,null,[],[],[],start);
    private static GameSnapshot State(int number,long seq)=>new("g"+number,seq,"Native view",1,"Main","me","me","connected",[new("me","You",20,900,ImmutableDictionary<string,int>.Empty),new("them","Opponent",20,900,ImmutableDictionary<string,int>.Empty)],[],[],[],[],[],new(1,Credential.SessionId,"me",null,null,Match:Match(number)));
    private sealed class Handler(Func<HttpRequestMessage,HttpResponseMessage> send):HttpMessageHandler{protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r,CancellationToken ct)=>Task.FromResult(send(r));}
    private static HttpResponseMessage Response<T>(T value)=>new(HttpStatusCode.OK){Content=JsonContent.Create(value)};
    private static XMageAdapter Adapter(Handler h)=>new(new HttpClient(h){BaseAddress=new("http://127.0.0.1:5280/")},()=>Credential);
    [Fact] public async Task NativeMatchMayAdvanceToNextGameButNeverSkipOrRegress(){
        var state=State(1,1);using var a=Adapter(new(_=>Response(state)));await a.ReadAsync(default);
        state=State(2,2) with{Engine=State(2,2).Engine! with{Match=State(1,1).Engine!.Match! with{GameNumber=2,GameIds=["g1","g2"]}}};await a.ReadAsync(default);Assert.Equal("g2",a.Snapshot.GameId);
        state=State(1,3);await Assert.ThrowsAsync<InvalidDataException>(()=>a.ReadAsync(default));
        state=State(4,4);await Assert.ThrowsAsync<InvalidDataException>(()=>a.ReadAsync(default));Assert.Equal("g2",a.Snapshot.GameId);
    }
    [Fact] public async Task NewTableRequiresAnIssuedStartAndPreservesAuthoritativeResult(){
        var state=State(1,1);using var a=Adapter(new(r=>r.Method==HttpMethod.Post?Response(new MatchControlResult(true,null,Match(1))):Response(state)));await a.ReadAsync(default);
        var next=State(1,3) with{GameId="new",Engine=State(1,3).Engine! with{Match=Match(1,"next","unissued") with{GameIds=["new"]}}};state=next;await Assert.ThrowsAsync<InvalidDataException>(()=>a.ReadAsync(default));
        var id=Guid.NewGuid();await a.ControlMatchAsync(new(id,1,Credential.SessionId,1,"start",Guid.NewGuid(),1,"practice",null,null,null),[],default);
        state=next with{Engine=next.Engine! with{Match=next.Engine!.Match! with{StartCommandId=id.ToString(),Status="finished",Result="Native result"}}};await a.ReadAsync(default);Assert.Equal("Native result",a.Snapshot.Engine!.Match!.Result);
    }
    [Fact] public async Task MatchControlsAreSessionBoundAndAuthenticated(){
        var count=0;using var a=Adapter(new(r=>{count++;Assert.Equal(Credential.Token,r.Headers.Authorization?.Parameter);return Response(new MatchControlResult(true,null,Match(1)));}));
        var control=new MatchControl(Guid.NewGuid(),1,"wrong",0,"start",Guid.NewGuid(),1,"practice",null,null,null);Assert.False((await a.ControlMatchAsync(control,[],default)).Accepted);Assert.Equal(0,count);
        Assert.True((await a.ControlMatchAsync(control with{SessionId=Credential.SessionId},[],default)).Accepted);Assert.Equal(1,count);
    }
    public void Dispose(){if(Directory.Exists(directory))foreach(var f in Directory.EnumerateFiles(directory))File.Delete(f);if(Directory.Exists(directory))Directory.Delete(directory);}
}
