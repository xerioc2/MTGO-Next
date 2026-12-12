using System.Collections.Immutable;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using MtgoNext.Domain;
using MtgoNext.XMage;
using Xunit;

public sealed class XMageTransportTests
{
    private static readonly BridgeCredentials Credential = new(new string('a',43), "11111111-1111-4111-8111-111111111111");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static GameSnapshot State(long sequence) => new("transport-contract", sequence, "Server decision", 1, "Main", "me", "me", "connected",
        [new("me", "Player", 20, 900, ImmutableDictionary<string,int>.Empty), new("them", "Opponent", 20, 900, ImmutableDictionary<string,int>.Empty)],
        [], [new("them", "hand", 7)], [], [], [], new(1, Credential.SessionId, "me", null, null));
    private sealed class Handler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> send) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) => send(request, ct);
    }
    private static HttpResponseMessage Response<T>(T value) => new(HttpStatusCode.OK) { Content = JsonContent.Create(value, options: Json) };
    private static XMageAdapter Adapter(Handler handler) => new(new HttpClient(handler) { BaseAddress = new("http://127.0.0.1:5280/") }, () => Credential);
    [Fact] public async Task DeckPreflightIsOwnedReadOnlyAndRejectsForeignGeneration(){
        var calls=0;using var adapter=Adapter(new Handler(async(request,ct)=>{
            calls++;Assert.Equal("/validate-deck",request.RequestUri!.AbsolutePath);Assert.Equal(HttpMethod.Post,request.Method);Assert.Equal(Credential.Token,request.Headers.Authorization!.Parameter);
            var body=await request.Content!.ReadFromJsonAsync<JsonElement>(ct);Assert.Equal("Modern",body.GetProperty("format").GetString());Assert.False(body.TryGetProperty("operation",out _));
            return Response(new DeckPreflightResult(1,calls==1?Credential.SessionId:"foreign","Modern",true,"","1.4.63-V2",DateTimeOffset.UtcNow.ToString("O")));
        }));
        Assert.True((await adapter.ValidateDeckAsync("Modern",[new("Forest","m10","246",60,false)],default)).Valid);
        await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ValidateDeckAsync("Modern",[new("Forest","m10","246",60,false)],default));
        await Assert.ThrowsAsync<ArgumentException>(()=>adapter.ValidateDeckAsync("Not enabled",[],default));Assert.Equal(2,calls);
    }
    [Fact] public async Task GeneralChoiceBrowseUsesAuthenticatedTypedTransportAndFreshSnapshot()
    {
        using var adapter=Adapter(new Handler((request,_)=>{Assert.Equal("/choices",request.RequestUri!.AbsolutePath);Assert.Equal(HttpMethod.Post,request.Method);Assert.Equal(Credential.Token,request.Headers.Authorization!.Parameter);return Task.FromResult(Response(new CommandResult(true,null,State(8))));}));
        var result=await adapter.BrowseDecisionAsync(new(1,Credential.SessionId,"transport-contract","me","decision",7,"Island",0),default);Assert.True(result.Accepted);Assert.Equal(8,adapter.Snapshot.Sequence);
    }
    [Fact] public async Task ConsentAndPrivacyAreSeparateOwnedOperationsAndForeignPlayerIsNotForwarded()
    {
        var posts=0;using var adapter=Adapter(new Handler((request,_)=>{if(request.Method==HttpMethod.Get)return Task.FromResult(Response(State(2)));posts++;Assert.Contains(request.RequestUri!.AbsolutePath,new[]{"/requests","/privacy"});return Task.FromResult(Response(new CommandResult(true,null,State(3))));}));await adapter.ReadAsync(default);
        Assert.False((await adapter.ReplyToRequestAsync(new(Guid.NewGuid(),1,Credential.SessionId,"transport-contract","other","request",2,"button:1"),default)).Accepted);Assert.Equal(0,posts);
        await adapter.ReplyToRequestAsync(new(Guid.NewGuid(),1,Credential.SessionId,"transport-contract","me","request",2,"button:1"),default);
        await adapter.RevokeHandPermissionsAsync(new(Guid.NewGuid(),1,Credential.SessionId,"transport-contract","me",3),default);Assert.Equal(2,posts);
    }


    [Fact] public async Task PriorityPreferencesUseTheirOwnAuthenticatedLaneAndRejectForeignOwners()
    {
        var player=Guid.NewGuid().ToString();var game=Guid.NewGuid().ToString();
        GameSnapshot View(long revision)=>State(revision) with{GameId=game,ActivePlayer=player,PriorityPlayer=player,Players=[new(player,"You",20,900,ImmutableDictionary<string,int>.Empty),State(1).Players[1]],Engine=new(1,Credential.SessionId,player,null,null)};
        var posts=0;using var adapter=Adapter(new Handler(async(request,ct)=>{if(request.Method==HttpMethod.Get)return Response(View(4));posts++;Assert.Equal("/priority",request.RequestUri!.AbsolutePath);Assert.Equal(Credential.Token,request.Headers.Authorization!.Parameter);using var body=JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));Assert.Equal("cancel",body.RootElement.GetProperty("operation").GetString());Assert.Equal(JsonValueKind.Null,body.RootElement.GetProperty("stops").ValueKind);return Response(new CommandResult(true,null,View(5)));}));
        await adapter.ReadAsync(default);var command=new PriorityControl(Guid.NewGuid(),1,Credential.SessionId,game,player,4,"cancel");
        Assert.False((await adapter.ControlPriorityAsync(command with{PlayerId=Guid.NewGuid().ToString()},default)).Accepted);Assert.Equal(0,posts);
        Assert.True((await adapter.ControlPriorityAsync(command,default)).Accepted);Assert.Equal(1,posts);Assert.Equal(5,adapter.Snapshot.Sequence);
    }
    [Theory][InlineData("PASS_PRIORITY_UNTIL_NEXT_TURN_SKIP_STACK")][InlineData("concede")][InlineData("")]
    public async Task PriorityPreferencesCannotInvokeArbitraryNativeActions(string operation)
    {
        using var adapter=Adapter(new Handler((_,_)=>throw new Xunit.Sdk.XunitException("Invalid preference was forwarded")));
        await Assert.ThrowsAsync<ArgumentException>(()=>adapter.ControlPriorityAsync(new(Guid.NewGuid(),1,Credential.SessionId,Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),1,operation),default));
    }
    [Fact] public async Task PriorityStopConfigurationRequiresAnExplicitCompleteSettingsObject()
    {
        using var adapter=Adapter(new Handler((_,_)=>throw new Xunit.Sdk.XunitException("Invalid settings were forwarded")));var command=new PriorityControl(Guid.NewGuid(),1,Credential.SessionId,Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),1,"configure");
        await Assert.ThrowsAsync<ArgumentException>(()=>adapter.ControlPriorityAsync(command,default));
        await Assert.ThrowsAsync<ArgumentException>(()=>adapter.ControlPriorityAsync(command with{Operation="cancel",Stops=new(new(true,true,true,true,true,true,true),new(true,true,true,true,true,true,true))},default));
        await Assert.ThrowsAsync<ArgumentException>(()=>adapter.ControlPriorityAsync(command with{Operation="cancel",ExpectedSequence=-1},default));
    }

    [Fact] public async Task TriggerCommandsRequireFreshOwnedPendingOffersAndUseAuthenticatedStructuredTransport()
    {
        var game=Guid.NewGuid().ToString();var player=Guid.NewGuid().ToString();var ability=Guid.NewGuid().ToString();var decision=Guid.NewGuid().ToString();var posts=0;
        GameSnapshot View(long seq)=>State(seq) with{GameId=game,ActivePlayer=player,PriorityPlayer=player,Players=[new(player,"You",20,900,ImmutableDictionary<string,int>.Empty),State(1).Players[1]],Actions=[new("uuid:"+ability,"Native trigger","xmage",[])],Engine=new(1,Credential.SessionId,player,new(decision,"triggerOrder","open",seq,1,1,false,[new("uuid:"+ability,"Native trigger")],[ability]),null)};
        using var adapter=Adapter(new Handler(async(request,_)=>{if(request.Method==HttpMethod.Get)return Response(View(4));posts++;Assert.Equal("/triggers",request.RequestUri!.AbsolutePath);Assert.Equal(Credential.Token,request.Headers.Authorization!.Parameter);using var body=JsonDocument.Parse(await request.Content!.ReadAsStringAsync());Assert.Equal("bulk",body.RootElement.GetProperty("operation").GetString());Assert.Equal(ability,body.RootElement.GetProperty("abilityId").GetString());return Response(new CommandResult(true,null,View(5)));}));
        await adapter.ReadAsync(default);var command=new TriggerOrderControl(Guid.NewGuid(),1,Credential.SessionId,game,player,4,decision,"bulk",ability);
        foreach(var invalid in new[]{command with{PlayerId=Guid.NewGuid().ToString()},command with{ExpectedSequence=3},command with{DecisionId=Guid.NewGuid().ToString()},command with{AbilityId=Guid.NewGuid().ToString()},command with{GameId=Guid.NewGuid().ToString()}})Assert.False((await adapter.ControlTriggerOrderAsync(invalid,default)).Accepted);
        Assert.Equal(0,posts);Assert.True((await adapter.ControlTriggerOrderAsync(command,default)).Accepted);Assert.Equal(1,posts);Assert.Equal(5,adapter.Snapshot.Sequence);
    }
    [Theory][InlineData("CONCEDE")][InlineData("REQUEST_AUTO_ANSWER_TEXT_YES")][InlineData("yield-trigger")]
    public async Task TriggerCommandsCannotInvokeUnrelatedNativePolicies(string operation)
    {
        using var adapter=Adapter(new Handler((_,_)=>throw new Xunit.Sdk.XunitException("Invalid trigger policy was forwarded")));
        await Assert.ThrowsAsync<ArgumentException>(()=>adapter.ControlTriggerOrderAsync(new(Guid.NewGuid(),1,Credential.SessionId,Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),1,"decision",operation,Guid.NewGuid().ToString()),default));
    }
    [Fact] public async Task CapabilityReadUsesAuthenticatedTypedMetadataWithoutChangingGameplay()
    {
        var capabilities=new EngineCapabilities(1,Credential.SessionId,true,1,[new("GAME_ASK","DIALOG","partial","Engine offered boolean",false,false)],[new("Constructed - Modern","partial","Validated subset")],[],[],[]);
        using var adapter=Adapter(new Handler((request,_)=>{
            Assert.Equal("/capabilities",request.RequestUri!.AbsolutePath);Assert.Equal(HttpMethod.Get,request.Method);
            Assert.Equal("Bearer",request.Headers.Authorization!.Scheme);Assert.Equal(Credential.Token,request.Headers.Authorization.Parameter);
            return Task.FromResult(Response(capabilities));
        }));
        var actual=await adapter.ReadCapabilitiesAsync(default);Assert.True(actual.PlayerMode);Assert.Single(actual.Callbacks);
        Assert.Throws<InvalidOperationException>(()=>adapter.Snapshot);
    }
    [Theory]
    [InlineData(2,false,0)]
    [InlineData(1,true,0)]
    [InlineData(1,false,4)]
    public async Task CapabilityReadRejectsWrongVersionGenerationOrInventoryCount(int version,bool foreign,int count)
    {
        var capabilities=new EngineCapabilities(version,foreign?Guid.NewGuid().ToString():Credential.SessionId,true,count,[],[],[],[],[]);
        using var adapter=Adapter(new Handler((_,_)=>Task.FromResult(Response(capabilities))));
        await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ReadCapabilitiesAsync(default));
    }

    [Fact] public async Task LateReceiptDoesNotRegressCachedAuthoritativeState()
    {
        using var adapter = Adapter(new Handler((request, _) => Task.FromResult(request.Method == HttpMethod.Get
            ? Response(State(9)) : Response(new CommandResult(true, null, State(4))))));
        await adapter.ReadAsync(default);
        var receipt = await adapter.DispatchAsync(new(Guid.NewGuid(), "transport-contract", 3, "server-response", [], new(1,Credential.SessionId,"me","decision")), default);
        Assert.Equal(4, receipt.Snapshot.Sequence); // Original receipt retained for idempotency.
        Assert.Equal(9, adapter.Snapshot.Sequence);
    }
    [Fact] public async Task InvalidHttpProjectionNeverEntersCache()
    {
        using var adapter = Adapter(new Handler((_, _) => Task.FromResult(Response(State(1) with {
            Cards = [new("secret", "Lightning Bolt", "them", "them", "hand", true)] }))));
        await Assert.ThrowsAsync<InvalidDataException>(() => adapter.ReadAsync(default));
        Assert.Throws<InvalidOperationException>(() => adapter.Snapshot);
    }
    [Fact] public async Task CancelledReadReleasesHttpRequest()
    {
        using var cancellation = new CancellationTokenSource();
        using var adapter = Adapter(new Handler(async (_, ct) => { cancellation.Cancel(); await Task.Delay(Timeout.Infinite, ct); return Response(State(1)); }));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => adapter.ReadAsync(cancellation.Token));
    }
    [Fact] public async Task UpstreamFailureDoesNotBecomeSuccessfulState()
    {
        using var adapter = Adapter(new Handler((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable))));
        await Assert.ThrowsAsync<HttpRequestException>(() => adapter.ReadAsync(default));
        Assert.False(adapter.Status.Connected);
    }
    private sealed class BrokenStream : MemoryStream
    {
        public override ValueTask<int> ReadAsync(Memory<byte> buffer,CancellationToken ct=default)=>ValueTask.FromException<int>(new IOException("Owned transport interrupted"));
    }
    [Fact] public async Task InterruptedSseStreamNeverYieldsInventedOrCachedState()
    {
        using var adapter=Adapter(new Handler((_,_)=>Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new StreamContent(new BrokenStream())})));
        var received=0;
        await Assert.ThrowsAsync<IOException>(async()=>{await foreach(var state in adapter.WatchAsync(default))received++;});
        Assert.Equal(0,received);Assert.Throws<InvalidOperationException>(()=>adapter.Snapshot);
    }
    [Fact] public async Task ReadNeverReturnsReorderedOlderSnapshot()
    {
        long sequence=9;
        using var adapter=Adapter(new Handler((_,_)=>Task.FromResult(Response(State(sequence)))));
        await adapter.ReadAsync(default);sequence=2;
        Assert.Equal(9,(await adapter.ReadAsync(default)).Sequence);
    }
    [Fact] public async Task EveryRequestCarriesBackendCredential()
    {
        using var adapter=Adapter(new Handler((request,_)=>{
            Assert.Equal("Bearer",request.Headers.Authorization?.Scheme);
            Assert.Equal(Credential.Token,request.Headers.Authorization?.Parameter);
            return Task.FromResult(Response(State(1)));
        }));
        await adapter.ReadAsync(default);
    }
    [Fact] public async Task WrongPlayerCommandNeverReachesBridge()
    {
        var calls=0;
        using var adapter=Adapter(new Handler((_,_)=>{calls++;return Task.FromResult(Response(State(1)));}));
        await adapter.ReadAsync(default);
        var result=await adapter.DispatchAsync(new(Guid.NewGuid(),"transport-contract",1,"response",[],new(1,Credential.SessionId,"them","decision")),default);
        Assert.False(result.Accepted);Assert.Equal(1,calls);
    }
    [Fact] public async Task ResponseFromExpiredCredentialSessionIsRejected()
    {
        using var adapter=Adapter(new Handler((_,_)=>Task.FromResult(Response(State(1) with {Engine=State(1).Engine! with {SessionId="another-session"}}))));
        await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ReadAsync(default));
    }
    [Fact] public async Task RetiredSessionCannotReplaceNewSession()
    {
        var credential=Credential;
        using var handler=new Handler((_,_)=>Task.FromResult(Response(State(1) with {Engine=State(1).Engine! with {SessionId=credential.SessionId}})));
        using var adapter=new XMageAdapter(new HttpClient(handler){BaseAddress=new("http://127.0.0.1:5280/")},()=>credential);
        await adapter.ReadAsync(default);
        credential=Credential with {SessionId="22222222-2222-4222-8222-222222222222"};await adapter.ReadAsync(default);
        credential=Credential;
        await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ReadAsync(default));
        Assert.Equal("22222222-2222-4222-8222-222222222222",adapter.Snapshot.Engine!.SessionId);
    }
    [Fact] public void DecisionRevisionAndOwnershipAreValidated()
    {
        var state=State(1) with {Engine=new(1,Credential.SessionId,"me",new("decision","target","open",2,1,1,false,[],[]),null)};
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State(1) with {Engine=State(1).Engine! with {PlayerId="them"}}));
    }
    [Fact] public async Task UnexpectedGameNeverEntersCache()
    {
        var state=State(1);
        using var adapter=Adapter(new Handler((_,_)=>Task.FromResult(Response(state))));await adapter.ReadAsync(default);
        state=State(2) with {GameId="unrelated"};
        await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ReadAsync(default));Assert.Equal("transport-contract",adapter.Snapshot.GameId);
    }
    [Fact] public async Task ASecondNativeTableRequiresItsOwnRegisteredLifecycleIntent()
    {
        var intent=Guid.NewGuid();
        GameSnapshot MatchState(string game,long sequence,string table,string start){var s=State(sequence) with {GameId=game};return s with {Engine=s.Engine! with {Match=new(true,Credential.SessionId,1,"playing",["Modern"],["human"],table,1,[game],null,null,null,0,null,[],[],[],StartCommandId:start)}};}
        var state=MatchState("first-game",1,"first-table",Guid.NewGuid().ToString());using var adapter=Adapter(new Handler((_,_)=>Task.FromResult(Response(state))));await adapter.ReadAsync(default);
        state=MatchState("second-game",2,"second-table",intent.ToString());await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ReadAsync(default));Assert.Equal("first-game",adapter.Snapshot.GameId);
        adapter.ExpectMatchStart(Guid.NewGuid());await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ReadAsync(default));Assert.Equal("first-game",adapter.Snapshot.GameId);
        adapter.ExpectMatchStart(intent);Assert.Equal("second-game",(await adapter.ReadAsync(default)).GameId);
        state=MatchState("unrelated-third-game",3,"unrelated-table",Guid.NewGuid().ToString());await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.ReadAsync(default));Assert.Equal("second-game",adapter.Snapshot.GameId);
    }
    [Fact] public void MalformedBootstrapNeverEchoesCredential()
    {
        var path=Path.GetTempFileName();
        try{File.WriteAllText(path,"{\"token\":null,\"sessionId\":null}");Assert.Throws<InvalidDataException>(()=>BridgeCredentials.Load(path));
            File.WriteAllText(path,"{\"token\":\"SECRET_SENTINEL\"");var error=Assert.Throws<InvalidDataException>(()=>BridgeCredentials.Load(path));Assert.DoesNotContain("SECRET_SENTINEL",error.ToString());}
        finally{File.Delete(path);}
    }
    [Fact] public async Task LostAcknowledgmentIsNeverRetriedOrPresentedAsSuccess()
    {
        var posts=0;
        using var adapter=Adapter(new Handler((request,_)=>{if(request.Method==HttpMethod.Get)return Task.FromResult(Response(State(1)));posts++;throw new HttpRequestException("Simulated lost acknowledgment");}));
        await adapter.ReadAsync(default);
        await Assert.ThrowsAsync<HttpRequestException>(()=>adapter.DispatchAsync(new(Guid.NewGuid(),"transport-contract",1,"response",[],new(1,Credential.SessionId,"me","decision")),default));
        Assert.Equal(1,posts);Assert.Equal(1,adapter.Snapshot.Sequence);Assert.False(adapter.Status.Connected);
        await adapter.ReadAsync(default);Assert.True(adapter.Status.Connected);Assert.Equal(1,posts);
    }
    [Fact] public async Task NullReceiptStateFailsSafely()
    {
        using var adapter=Adapter(new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Response(State(1)):Response(new {accepted=true,snapshot=(object?)null}))));
        await adapter.ReadAsync(default);
        await Assert.ThrowsAsync<InvalidDataException>(()=>adapter.DispatchAsync(new(Guid.NewGuid(),"transport-contract",1,"response",[],new(1,Credential.SessionId,"me","decision")),default));
        Assert.Equal(1,adapter.Snapshot.Sequence);
    }
}
