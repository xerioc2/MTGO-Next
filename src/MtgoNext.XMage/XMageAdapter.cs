using System.Net.Http.Json;
using System.Net.Http.Headers;
using System.Runtime.CompilerServices;
using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;

namespace MtgoNext.XMage;

/// <summary>Optional local spike adapter. It cannot connect to MTGO or arbitrary remote Java servers.</summary>
public sealed partial class XMageAdapter(HttpClient client, Func<BridgeCredentials> credentials,IDecisionTrace? trace=null) : IEngineDeckValidationProvider, IGameStateProvider, IGameActionProvider, ISessionProvider, IEngineStateStream, IMatchLifecycleProvider, IEngineRecoveryProvider, IEngineCapabilityProvider, ILimitedEventProvider, IDraftDecisionProvider, IDisposable
{
    public void Trace(string stage,GameSnapshot state,string status,string? commandId=null){if(trace?.Enabled==true&&state.Engine is { } e)trace.Write(new(DateTimeOffset.UtcNow,stage,e.SessionId,state.GameId,e.PlayerId,e.Decision?.Id,state.Sequence,commandId,status,state.Actions.Length));}
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private GameSnapshot? snapshot;
    private bool transportHealthy;
    private readonly object gate = new();
    private readonly HashSet<string> retiredSessions = [];
    private readonly HashSet<string> issuedMatchStarts = [];
    // Trusted lifecycle entry point for services that create/join a native table
    // outside ControlMatchAsync. Never register an ID learned only from a view.
    public void ExpectMatchStart(Guid commandId){if(commandId==Guid.Empty)throw new ArgumentException("A concrete owned start intent is required");lock(gate){issuedMatchStarts.Add(commandId.ToString());if(issuedMatchStarts.Count>256)issuedMatchStarts.Remove(issuedMatchStarts.First());}}
    public async Task<DeckPreflightResult> ValidateDeckAsync(string format,EngineDeckEntry[] entries,CancellationToken ct){
        if(!ConstructedFormats.Names.Contains(format)||entries.Length is <1 or >512)throw new ArgumentException("Choose a supported format and 1–512 printing entries.");
        var credential=credentials();using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(15));
        using var request=Request(HttpMethod.Post,"validate-deck",credential);request.Content=JsonContent.Create(new{format,deck=entries},options:Json);
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();
        var result=await response.Content.ReadFromJsonAsync<DeckPreflightResult>(Json,timeout.Token)??throw new InvalidDataException("Missing native deck validation");
        if(result.ProtocolVersion!=1||result.SessionId!=credential.SessionId||result.Format!=format||result.Error is null||result.Error.Length>4000||string.IsNullOrWhiteSpace(result.EngineVersion)||!DateTimeOffset.TryParse(result.CheckedAt,out _))throw new InvalidDataException("Invalid native deck validation");
        return result;
    }
    public async Task<EngineCapabilities> ReadCapabilitiesAsync(CancellationToken ct){
        var credential=credentials();using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));
        using var request=Request(HttpMethod.Get,"capabilities",credential);using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();
        var result=await response.Content.ReadFromJsonAsync<EngineCapabilities>(Json,timeout.Token)??throw new InvalidDataException("Missing engine capabilities");
        if(result.ProtocolVersion!=1||result.SessionId!=credential.SessionId||result.Callbacks.IsDefault||result.CallbackCount!=result.Callbacks.Length||result.Formats.IsDefault||result.GameTypes.IsDefault||result.Tournaments.IsDefault)throw new InvalidDataException("Invalid engine capabilities");
        return result;
    }
    public async Task<EngineRecoveryResult> RequestRecoveryAsync(EngineRecoveryRequest recovery,CancellationToken ct){
        var credential=credentials();if(recovery.Id==Guid.Empty||recovery.ProtocolVersion!=1||recovery.SessionId!=credential.SessionId)return new(false,"Invalid recovery session");
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));using var request=Request(HttpMethod.Post,"recover",credential);request.Content=JsonContent.Create(recovery,options:Json);
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<EngineRecoveryResult>(Json,timeout.Token)??throw new InvalidDataException("Missing recovery receipt");
    }
    public async Task<EngineDiagnostics> ReadDiagnosticsAsync(CancellationToken ct){
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));using var request=Request(HttpMethod.Get,"diagnostics",credentials());
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<EngineDiagnostics>(Json,timeout.Token)??throw new InvalidDataException("Missing diagnostics");
    }
    public async Task<MatchControlResult> SubmitMatchDecisionAsync(MatchDecision decision,CancellationToken ct){
        var credential=credentials();if(decision.Id==Guid.Empty||decision.ProtocolVersion!=1||decision.SessionId!=credential.SessionId||decision.Choices.IsDefault)return new(false,"Invalid match decision context",null);
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));using var request=Request(HttpMethod.Post,"sideboard",credential);request.Content=JsonContent.Create(decision,options:Json);
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<MatchControlResult>(Json,timeout.Token)??throw new InvalidDataException("Missing match decision receipt");
    }
    public async Task<MatchInfo> ReadMatchAsync(CancellationToken ct){
        var credential=credentials();using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));
        using var request=Request(HttpMethod.Get,"match",credential);using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();
        var info=await response.Content.ReadFromJsonAsync<MatchInfo>(Json,timeout.Token)??throw new InvalidDataException("Missing match status");
        if(info.Enabled&&info.SessionId!=credential.SessionId)throw new InvalidDataException("Wrong match session");return info;
    }
    public async Task<MatchControlResult> ControlMatchAsync(MatchControl control,EngineDeckEntry[] deck,CancellationToken ct){
        var credential=credentials();if(control.Id==Guid.Empty||control.ProtocolVersion!=1||control.SessionId!=credential.SessionId)return new(false,"Invalid match session",null);
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));
        if(control.Operation=="start")ExpectMatchStart(control.Id);
        using var request=Request(HttpMethod.Post,"match",credential);
        request.Content=JsonContent.Create(new{control.Id,control.ProtocolVersion,control.SessionId,control.ExpectedRevision,control.Operation,control.DeckId,control.DeckRevision,control.Opponent,control.TableId,control.GameId,control.PlayerId,control.Format,control.PlayerCount,deck},options:Json);
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<MatchControlResult>(Json,timeout.Token)??throw new InvalidDataException("Missing match receipt");
    }
    public GameSnapshot Snapshot => snapshot ?? throw new InvalidOperationException("XMage has not delivered a snapshot.");
    public SessionStatus Status => new("XMage local spike", transportHealthy && snapshot?.Connection == "connected", "Independent XMage rules engine; no MTGO services.");

    public async Task<GameSnapshot> ReadAsync(CancellationToken ct)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(5));
        var credential = credentials();
        using var request = Request(HttpMethod.Get, "state", credential);
        using var response = await Send(request, HttpCompletionOption.ResponseContentRead, timeout.Token);
        response.EnsureSuccessStatusCode();
        var state = await response.Content.ReadFromJsonAsync<GameSnapshot>(Json, timeout.Token) ?? throw new InvalidDataException("Missing bridge snapshot.");
        var latest=Remember(state, credential.SessionId);Trace("api.snapshot_received",state,"http");return latest;
    }
    public async Task<CommandResult> DispatchAsync(GameCommand command, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(5));
        var credential = credentials();
        if (command.Engine is not { ProtocolVersion: 1 } context || context.SessionId != credential.SessionId ||
            (snapshot?.Engine is { } owner && owner.SessionId == context.SessionId && owner.PlayerId != context.PlayerId))
            return new(false, "Invalid session/player decision context.", snapshot?.Engine?.SessionId==credential.SessionId?snapshot:await ReadAsync(cancellationToken));
        using var request = Request(HttpMethod.Post, "commands", credential);
        if(snapshot is { } current)Trace("api.submission_received",current,"received",command.Id.ToString());
        request.Content = JsonContent.Create(command, options: Json);
        using var response = await Send(request, HttpCompletionOption.ResponseContentRead, timeout.Token);
        response.EnsureSuccessStatusCode();
        var result = await response.Content.ReadFromJsonAsync<CommandResult>(Json, timeout.Token) ?? throw new InvalidDataException("Missing bridge receipt.");
        if(result.Snapshot is null)throw new InvalidDataException("Missing authoritative receipt snapshot.");
        Remember(result.Snapshot, credential.SessionId);Trace("api.submission_receipt",result.Snapshot,result.Accepted?"bridge_queued_unconfirmed":"rejected",command.Id.ToString());return result;
    }
    public async IAsyncEnumerable<GameSnapshot> WatchAsync([EnumeratorCancellation] CancellationToken ct)
    {
        var credential = credentials();
        using var request = Request(HttpMethod.Get, "events", credential);
        using var response = await Send(request, HttpCompletionOption.ResponseHeadersRead, ct);
        response.EnsureSuccessStatusCode();
        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var reader = new StreamReader(stream);
        long lastSequence = -1;
        while (await reader.ReadLineAsync(ct) is { } line)
        {
            if (!line.StartsWith("data: ", StringComparison.Ordinal)) continue;
            if (line.Length > 2_000_000) throw new InvalidDataException("Bridge event too large.");
            var state = JsonSerializer.Deserialize<GameSnapshot>(line.AsSpan(6), Json) ?? throw new InvalidDataException("Invalid bridge event.");
            var latest = Remember(state, credential.SessionId);
            Trace("api.snapshot_received",state,"sse");
            if (latest.Sequence <= lastSequence){Trace("api.snapshot_filtered",state,"outdated");continue;}
            lastSequence = latest.Sequence;
            yield return latest;
        }
    }
    public static void ValidateProjection(GameSnapshot state)
    {
        if (state.Players.IsDefaultOrEmpty || state.Cards.IsDefault || state.Actions.IsDefault || state.Zones.IsDefault || state.Stack.IsDefault)
            throw new InvalidDataException("Incomplete bridge projection.");
        var viewer = state.Players[0].Id;
        if(state.Players.Length>10||state.Players.Select(p=>p.Id).Distinct().Count()!=state.Players.Length)throw new InvalidDataException("Invalid player collection");
        if(state.SeatOrder is { } seats&&(seats.IsDefault||seats.Length!=state.Players.Length||!seats.Order().SequenceEqual(state.Players.Select(p=>p.Id).Order())))throw new InvalidDataException("Invalid native seat order");
        if(state.Players.Any(p=>p.Seat!=0)&&(state.Players.Any(p=>p.Seat<1||p.Seat>10)||state.Players.Select(p=>p.Seat).Distinct().Count()!=state.Players.Length))throw new InvalidDataException("Invalid native seats");
        if(state.Players[0].Eliminated&&state.Actions.Length>0&&
            (state.Engine is not {Decision:{Category:"sideboard"},Match:{Status:"sideboarding"}}||state.Actions.Any(a=>a.Id!="sideboard")))
            throw new InvalidDataException("Live game actions for an eliminated player are not allowed");
        var allVisibleMetadata=state.Cards.Concat(state.Stack.Where(s=>s.Source is not null).Select(s=>s.Source!));
        if(state.Stack.Length>1000||state.Stack.Select(s=>s.Id).Distinct().Count()!=state.Stack.Length||state.Stack.Any(s=>s.Label is null||s.Label.Length>4000||s.Targets.IsDefault||s.Targets.Length>1000||s.Rules is { } rules&&(rules.IsDefault||rules.Length>300||rules.Any(r=>r is null||r.Length>8000))||s.Source is {} source&&source.Zone!="source"))throw new InvalidDataException("Invalid stack projection");
        if(state.History is {} history&&(history.IsDefault||history.Length>2000||state.HistoryOmitted<0||history.Zip(history.Skip(1)).Any(pair=>pair.First.Sequence>=pair.Second.Sequence)||history.Any(h=>h.Sequence<1||string.IsNullOrWhiteSpace(h.GameId)||h.GameId.Length>100||h.Text is null||h.Text.Length>4000||h.Kind is not ("game" or "system")||h.ObjectIds is {} ids&&(ids.IsDefault||ids.Length>1000||ids.Any(id=>id is null||id.Length>100)))))throw new InvalidDataException("Invalid native history projection");
        if (allVisibleMetadata.Any(c => (!c.Visible && (c.Name is not null || c.Power is not null || c.Toughness is not null || c.Damage != 0 ||
            c.ManaCost is not null || c.TypeLine is not null || c.Rules is { Length: > 0 } || c.Types is { Length: > 0 } || c.Counters is { Count: > 0 } || c.AttachedTo is not null || c.PrintingId is not null || c.Colors is {Length:>0} || c.Loyalty is not null || c.Defense is not null || c.Token || c.Transformed || c.Flipped || c.PhasedOut)) || (c.Zone == "hand" && c.Owner != viewer)))
            throw new InvalidDataException("Bridge exposed a forbidden hidden-card projection.");
        if(allVisibleMetadata.Any(c=>c.PrintingId is { } printing&&(!printing.StartsWith("xmage:",StringComparison.Ordinal)||printing.Length>160||printing.Any(char.IsControl))||c.Colors is { } colors&&(colors.Length>5||colors.Any(color=>color is not ("W" or "U" or "B" or "R" or "G")))||c.Loyalty?.Length>30||c.Defense?.Length>30))throw new InvalidDataException("Invalid public card presentation metadata");
        if(allVisibleMetadata.Any(c=>(!c.Visible&&(c.NativeParentId is not null||c.Attachments is {Length:>0}))||
            c.NativeParentId is {} source&&!Guid.TryParse(source,out _)||c.Attachments is {} attachments&&(attachments.IsDefault||attachments.Length>2000||attachments.Any(id=>!Guid.TryParse(id,out _)))||
            c.ZoneId is {} zoneId&&(zoneId.Length>200||zoneId.Any(char.IsControl))))throw new InvalidDataException("Invalid authorized card relationships");
        if(state.Zones.Length>1000||state.Zones.Any(z=>z.Count<0||z.Id?.Length>200||z.Label?.Length>400||z.Id?.Any(char.IsControl)==true||z.Label?.Any(ch=>char.IsControl(ch)&&ch!='\n')==true))throw new InvalidDataException("Invalid native zone groups");
        if(!ZonePresentation.IsValid(state))throw new InvalidDataException("Invalid authorized zone top-card metadata");
        if (state.Cards.Any(c => c.Zone == "library")) throw new InvalidDataException("Unfiltered library identities are forbidden; explicit native reveals use the revealed projection.");
        if (state.Engine is { } engine)
        {
            if(engine.TriggerOrdering is {} ordering&&(ordering.Preferences.IsDefault||ordering.Preferences.Length>64||ordering.Preferences.Any(p=>p.Label is null||p.Label.Length>4000||p.Position is not ("first" or "last"))))throw new InvalidDataException("Invalid native trigger preferences");
            if(engine.Requests is {} requests&&(requests.IsDefault||requests.Length>4||requests.Select(r=>r.Id).Distinct().Count()!=requests.Length||requests.Any(r=>
                !Guid.TryParse(r.Id,out _)||r.Revision!=state.Sequence||r.Kind is not ("handPermission" or "rollback" or "unsupported")||r.Title is null||r.Title.Length>200||r.Message is null||r.Message.Length>3000||
                r.Status is not ("open" or "queued" or "sent" or "dismissed" or "unknown" or "unsupported" or "disconnected")||r.Choices.IsDefault||r.Choices.Length>3||r.Choices.Select(c=>c.Id).Distinct().Count()!=r.Choices.Length||
                r.Choices.Any(c=>c.Id is not ("button:1" or "button:2" or "button:3")||c.Label is null||c.Label.Length>200)||r.Status!="open"&&r.Choices.Length>0||r.RelatedUserName is {} user&&(user.Length>100||user.Any(char.IsControl))||r.HandGrantChoiceId is {} grant&&(r.Kind!="handPermission"||r.Status!="open"||!r.Choices.Any(c=>c.Id==grant)))))throw new InvalidDataException("Invalid native consent projection");
            if(engine.Decision is {} presentation&&(presentation.NativeMethod?.Length>80||presentation.Detail?.Length>2000||presentation.ChoicePage is {} page&&
                (presentation.Category!="choice"||page.Query is null||page.Query.Length>160||page.Total<0||page.Total>100000||page.Offset<0||page.Offset>page.Total||page.PageSize is <1 or >40||state.Actions.Count(a=>a.Id.StartsWith("choice:",StringComparison.Ordinal)&&a.Id!="choice:empty")>page.PageSize)))throw new InvalidDataException("Invalid native choice window");
            if (engine.ProtocolVersion != 1 || engine.PlayerId != viewer || string.IsNullOrWhiteSpace(engine.SessionId)) throw new InvalidDataException("Invalid engine ownership/version.");
            if (engine.Decision is { } decision && (decision.Revision != state.Sequence || decision.MinSelections != 1 || decision.MaxSelections != 1 || decision.Choices.IsDefault || decision.SelectableObjects.IsDefault ||
                decision.Category is not ("priority" or "target" or "question" or "mana" or "ability" or "choice" or "amount" or "sideboard" or "triggerOrder" or "attackers" or "blockers" or "pile" or "unsupported") ||
                decision.Status is not ("open" or "submitted" or "completed" or "unsupported" or "disconnected" or "failed" or "unknown") ||
                !state.Actions.Select(a => a.Id).Order().SequenceEqual(decision.Choices.Select(c => c.Id).Order()) ||
                (decision.Status != "open" && state.Actions.Length > 0))) throw new InvalidDataException("Invalid decision projection.");
            if (engine.Decision is null && state.Actions.Length > 0) throw new InvalidDataException("Actions require a decision.");
            if (engine.Decision is { Amounts: { } amounts } d &&
                (d.Category != "amount" || amounts.IsDefaultOrEmpty || amounts.Length > 128 || amounts.Any(a => a.Min > a.Max) ||
                 d.TotalMin is null || d.TotalMax is null || d.TotalMin > d.TotalMax ||
                 state.Actions.Any(a => a.Id == "amount" && (a.MinChoices != amounts.Length || a.MaxChoices != amounts.Length))))
                throw new InvalidDataException("Invalid engine amount constraints.");
            if (engine.Decision is { Category: "amount", Amounts: null }) throw new InvalidDataException("Missing amount constraints.");
            if(engine.Match is { } match && (!match.Enabled||match.SessionId!=engine.SessionId||match.GameIds.IsDefaultOrEmpty||match.GameNumber!=match.GameIds.Length||!match.GameIds.Contains(state.GameId)||string.IsNullOrWhiteSpace(match.TableId)||string.IsNullOrWhiteSpace(match.StartCommandId)||match.Sideboard.IsDefault||match.Scores.IsDefault))throw new InvalidDataException("Invalid match projection");
            if(engine.Decision?.Candidates is { } candidates){
                if(candidates.IsDefault||candidates.Length>1000||candidates.Any(c=>c.Zone!="choice"||c.Owner!=""||c.Controller!=""||
                    (!engine.Decision.SelectableObjects.Contains(c.Id)&&!(engine.Decision.SelectedObjects?.Contains(c.Id)??false))))throw new InvalidDataException("Unprovided decision card projection");
                // Zone references were validated against the complete authorized view above.
                // Choice-only subprojections carry no battlefield/zone collection.
                ValidateProjection(state with{Cards=candidates,Zones=[],Actions=[],Engine=null});
            }
            if(engine.Decision?.Groups is { } groups){
                if(groups.IsDefault||groups.Length>2||(groups.Length>0&&engine.Decision.Category!="pile")||
                    groups.Select(g=>g.Id).Distinct().Count()!=groups.Length||groups.Any(g=>g.Id is not ("pile:1" or "pile:2")||g.Cards.IsDefault||g.Cards.Length>1000||g.Cards.Any(c=>c.Zone!="choice"||c.Owner!=""||c.Controller!="")))throw new InvalidDataException("Invalid native card groups");
                foreach(var group in groups)ValidateProjection(state with{Cards=group.Cards,Zones=[],Actions=[],Engine=null});
            }
            if(engine.Decision is {Category:"pile",Status:"open"} pile&&(pile.Groups is not {Length:2}||!state.Actions.Select(a=>a.Id).Order().SequenceEqual(new[]{"pile:1","pile:2"})))throw new InvalidDataException("Incomplete pile decision");
            if (engine.Submission is { } submission && (submission.EngineAcceptance != "unconfirmed" || submission.Status is not ("queued" or "sent" or "failed" or "callbackObserved" or "unknown"))) throw new InvalidDataException("Invalid submission lifecycle.");
        }
    }
    private static HttpRequestMessage Request(HttpMethod method, string path, BridgeCredentials credential)
    {
        var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", credential.Token);
        return request;
    }
    private async Task<HttpResponseMessage> Send(HttpRequestMessage request,HttpCompletionOption completion,CancellationToken ct)
    {
        try{var response=await client.SendAsync(request,completion,ct);if(!response.IsSuccessStatusCode)transportHealthy=false;return response;}
        catch{transportHealthy=false;throw;}
    }
    private GameSnapshot Remember(GameSnapshot state, string sessionId)
    {
        ValidateProjection(state);
        if (state.Engine?.SessionId != sessionId || credentials().SessionId != sessionId) throw new InvalidDataException("Expired bridge session; synchronize.");
        lock (gate)
        {
            var previous = snapshot;
            if (retiredSessions.Contains(sessionId)) throw new InvalidDataException("Retired bridge session.");
            if (previous?.Engine?.SessionId == sessionId && previous.GameId != state.GameId){
                var nextMatch=state.Engine?.Match;var oldMatch=previous.Engine?.Match;
                bool sameMatch=nextMatch is not null&&oldMatch is not null&&nextMatch.TableId==oldMatch.TableId&&nextMatch.GameNumber==oldMatch.GameNumber+1&&nextMatch.StartCommandId==oldMatch.StartCommandId&&nextMatch.GameIds.Take(oldMatch.GameIds.Length).SequenceEqual(oldMatch.GameIds);
                bool newMatch=nextMatch is not null&&nextMatch.GameNumber==1&&issuedMatchStarts.Contains(nextMatch.StartCommandId!);
                if(state.Sequence<=previous.Sequence||(!sameMatch&&!newMatch))throw new InvalidDataException("Unexpected game/match change; synchronize.");
            }
            if (previous?.Engine?.SessionId != sessionId)
            {
                if(previous?.Engine is {Match:{ } oldMatch} oldEngine&&state.Engine is {Match:{Recovery:{Stage:"restored"} recovery} newMatch}){
                    bool sameEvent=oldMatch.Format=="Limited"&&newMatch.Format=="Limited"&&oldMatch.EventId is not null&&oldMatch.EventId==newMatch.EventId&&oldMatch.StartCommandId==newMatch.StartCommandId;
                    if(recovery.FromSessionId!=oldEngine.SessionId||oldEngine.PlayerId!=state.Engine.PlayerId||(!sameEvent&&(oldMatch.TableId!=newMatch.TableId||!newMatch.GameIds.Take(oldMatch.GameIds.Length).SequenceEqual(oldMatch.GameIds))))
                        throw new InvalidDataException("Restored match/event/player lineage does not match the current owner.");
                }
                if (previous?.Engine is { } old) retiredSessions.Add(old.SessionId);
                snapshot = state;
            }
            else if (state.Sequence > previous.Sequence) snapshot = state;
            else Trace("api.snapshot_filtered",state,"older_or_equal");
            Trace("api.snapshot_current",snapshot!,"validated");
            transportHealthy=true;
            return snapshot!;
        }
    }
    public void Dispose() => client.Dispose();
}
