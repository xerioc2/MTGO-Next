using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

/// <summary>Private event coordination, not a Magic rules engine. Native seats alone supply outcomes.</summary>
public sealed class CompetitionService(ServiceState state,ICompetitionEngine engine,CompetitionBroadcasts? broadcasts=null)
{
    private static bool Member(CompetitionRecord e,Guid id)=>e.Organizer==id||e.Entries.Any(p=>p.AccountId==id)||e.Spectators.Contains(id)||e.Broadcasters.Contains(id);
    private CompetitionRecord Owned(PlayerLease p,Guid id){Account(p);return state.Database.Competitions.SingleOrDefault(e=>e.Id==id&&Member(e,p.Id))??throw new UnauthorizedAccessException();}
    private static void Account(PlayerLease p){if(p.AccountId!=p.Id)throw new UnauthorizedAccessException();}
    private static void Organizer(CompetitionRecord e,PlayerLease p){if(e.Organizer!=p.Id)throw new UnauthorizedAccessException();}
    private static void Audit(CompetitionRecord e,Guid actor,string op,string reason,Guid? subject=null)=>e.Audit.Add(new(e.Audit.Count+1,DateTimeOffset.UtcNow,actor,op,reason,subject));
    private void Changed(CompetitionRecord e){e.Revision++;state.Save();}
    public CompetitionDirectory Directory(PlayerLease p){Account(p);lock(state.Gate)return new(1,true,state.Database.Competitions.Where(e=>Member(e,p.Id)).Select(e=>new CompetitionSummary(e.Id,e.Name,e.Format,e.Structure,e.Status,e.Entries.Count(x=>!x.Dropped),e.MaximumPlayers,e.Organizer==p.Id,e.CurrentRound)).ToArray(),ConstructedFormats.HeadsUp,CompetitionBracket.MaximumEntrants,"Private constructed tournaments: 2–8 players. XMage validates decks, pairs Swiss and runs every match. Format availability is not every-card certification.");}
    public CompetitionView Get(PlayerLease p,Guid id){lock(state.Gate)return View(Owned(p,id),p);}
    public static CompetitionStanding[] Standings(CompetitionRecord e){
        var rows=e.Entries.ToDictionary(p=>p.AccountId,p=>new Stats(p));
        foreach(var pair in e.Pairings.Where(p=>p.Status=="complete")){
            if(pair.Bye){rows[pair.First].Points+=3;rows[pair.First].Byes++;continue;}
            var result=e.Results.SingleOrDefault(r=>r.Native.Key==pair.ResultKey&&!r.Voided)?.Native;if(result is null)continue;
            var a=rows[result.First];var b=rows[result.Second];a.Opponents.Add(result.Second);b.Opponents.Add(result.First);a.GameWins+=result.FirstWins;a.GameLosses+=result.SecondWins;b.GameWins+=result.SecondWins;b.GameLosses+=result.FirstWins;
            var win=rows[result.Winner];var lose=rows[result.Winner==result.First?result.Second:result.First];win.Wins++;win.Points+=3;lose.Losses++;
        }
        // This explicitly documented community policy is not a claim of official/native MTR tiebreaks.
        return rows.Values.OrderByDescending(s=>s.Points).ThenByDescending(s=>s.Opponents.Sum(id=>rows[id].Points)).ThenByDescending(s=>s.GameWins-s.GameLosses).ThenBy(s=>s.Entry.Seed).Select((s,i)=>new CompetitionStanding(s.Entry.AccountId,s.Entry.Name,i+1,s.Points,s.Wins,s.Losses,0,s.Byes,s.Opponents.Sum(id=>rows[id].Points),s.GameWins,s.GameLosses,s.Entry.Dropped)).ToArray();
    }
    private sealed class Stats(CompetitionEntryRecord e){public CompetitionEntryRecord Entry=e;public int Points,Wins,Losses,Byes,GameWins,GameLosses;public List<Guid> Opponents=[];}
    private CompetitionView View(CompetitionRecord e,PlayerLease p){
        var organizer=e.Organizer==p.Id;var participant=e.Entries.Any(x=>x.AccountId==p.Id);
        string Name(Guid id)=>e.Entries.FirstOrDefault(x=>x.AccountId==id)?.Name??state.Database.Accounts.FirstOrDefault(x=>x.Id==id)?.DisplayName??"Private account";
        return new(1,e.Id,e.Revision,e.Name,e.Description,e.Format,e.Structure,e.Status,e.MaximumPlayers,e.Rounds,e.WinsNeeded,e.AutomaticRounds,e.RoundDelaySeconds,e.CurrentRound,e.NextRoundAt,organizer,participant,organizer?e.Invite:null,organizer?e.InviteExpiresUtc:null,e.Winner,e.Notice,
            e.Entries.OrderBy(x=>x.Seed).Select(x=>new CompetitionEntryView(x.AccountId,x.Name,x.Seed,true,x.CheckedIn,x.Dropped,x.AccountId==p.Id,x.Deck is not null,x.AccountId==p.Id?x.Deck?.Id:null,x.AccountId==p.Id?x.Deck?.Revision:null,x.AccountId==p.Id?x.DeckError:null)).ToArray(),
            e.Pairings.Select(x=>{var result=e.Results.SingleOrDefault(r=>r.Native.Key==x.ResultKey&&!r.Voided)?.Native;var own=x.First==p.Id||x.Second==p.Id;return new CompetitionPairView(x.Id,x.Round,x.Slot,x.First,Name(x.First),x.Second,x.Second is { } other?Name(other):null,x.Status,x.Winner,result?.FirstWins??x.LiveFirstWins,result?.SecondWins??x.LiveSecondWins,x.Bye,own?x.Binding?.TableId:null,own,result is null?null:$"{result.FirstWins}–{result.SecondWins}",x.Error,x.GameNumber,x.NativeStage);}).ToArray(),Standings(e),
            organizer?e.Audit.TakeLast(200).Select(a=>new CompetitionAuditView(a.Sequence,a.At,a.Actor==Guid.Empty?"Rules engine":Name(a.Actor),a.Operation,a.Reason,a.Subject)).ToArray():[],e.Spectators.Contains(p.Id)||participant||organizer,e.Broadcasters.Contains(p.Id),e.BroadcastDelaySeconds,e.FeaturedPairingId,
            organizer||participant?e.Spectators.Union(e.Broadcasters).Select(id=>new CompetitionViewer(id,Name(id),e.Broadcasters.Contains(id)?"broadcaster":"spectator")).ToArray():[]);
    }
    private async Task<CompetitionResponse> Mutate(PlayerLease p,Guid id,int version,object body,Func<Task<CompetitionResponse>> work,CancellationToken ct){
        Account(p);if(id==Guid.Empty||version!=1)throw new ArgumentException("Invalid competition protocol.");var digest=PlayerConnection.Digest(JsonSerializer.Serialize(body,ServiceState.Json));
        await state.Mutations.WaitAsync(ct);try{
            lock(state.Gate){var old=state.Database.CompetitionReceipts.SingleOrDefault(r=>r.Actor==p.Id&&r.Id==id);if(old is not null){var view=old.CompetitionId is { } eid&&state.Database.Competitions.SingleOrDefault(e=>e.Id==eid&&Member(e,p.Id)) is { } entry?View(entry,p):null;return new(old.Digest==digest&&old.State=="complete"&&old.Accepted,old.Digest!=digest?"Command ID reused with another payload.":old.State!="complete"?"The earlier request is uncertain. It was not repeated.":old.Error,view);}if(state.Database.CompetitionReceipts.Count>=8192)throw new InvalidOperationException("Competition command ledger is full; no old idempotency record was discarded.");state.Database.CompetitionReceipts.Add(new(p.Id,id,digest,"pending",false,null,null));state.Save();}
            try{var result=await work();lock(state.Gate){var i=state.Database.CompetitionReceipts.FindIndex(r=>r.Actor==p.Id&&r.Id==id);state.Database.CompetitionReceipts[i]=new(p.Id,id,digest,"complete",result.Accepted,result.Error,result.Event?.Id);state.Save();}return result;}
            catch{lock(state.Gate){var i=state.Database.CompetitionReceipts.FindIndex(r=>r.Actor==p.Id&&r.Id==id);state.Database.CompetitionReceipts[i]=new(p.Id,id,digest,"unknown",false,null,null);state.Save();}throw;}
        }finally{state.Mutations.Release();}
    }
    public Task<CompetitionResponse> Create(PlayerLease p,CompetitionCreate r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        if(string.IsNullOrWhiteSpace(r.Name)||r.Name.Length>64||r.Name.Any(char.IsControl)||r.Description is null||r.Description.Length>500||r.Description.Any(c=>char.IsControl(c)&&c!='\n')||!ConstructedFormats.HeadsUp.Contains(r.Format,StringComparer.Ordinal)||r.Structure is not("swiss" or "elimination")||r.MaximumPlayers is <2 or >CompetitionBracket.MaximumEntrants||r.Rounds is <1 or >3||r.WinsNeeded is not(1 or 2)||r.RoundDelaySeconds is <0 or >300||r.BroadcastDelaySeconds is not(0 or 5 or 15 or 30 or 60))throw new ArgumentException("Choose an enabled constructed format, 2–8 players and a bounded private tournament configuration.");
        lock(state.Gate){if(state.Database.Competitions.Count>=64)throw new InvalidOperationException("This private server supports 64 retained competitions.");var invite=PlayerConnection.NewToken();var e=new CompetitionRecord{Organizer=p.Id,Name=r.Name.Trim(),Description=r.Description,Format=r.Format,Structure=r.Structure,MaximumPlayers=r.MaximumPlayers,Rounds=r.Structure=="elimination"?CompetitionBracket.Rounds(r.MaximumPlayers):r.Rounds,WinsNeeded=r.WinsNeeded,AutomaticRounds=r.AutomaticRounds,RoundDelaySeconds=r.RoundDelaySeconds,BroadcastDelaySeconds=r.BroadcastDelaySeconds,Invite=invite,InviteHash=PlayerConnection.Digest(invite),InviteExpiresUtc=DateTimeOffset.UtcNow.AddHours(8)};Audit(e,p.Id,"created",$"Private {r.Format} tournament created.");state.Database.Competitions.Add(e);state.Save();return Task.FromResult(new CompetitionResponse(true,null,View(e,p)));}
    },ct);
    public Task<CompetitionResponse> Join(PlayerLease p,CompetitionJoin r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        lock(state.Gate){if(!PlayerConnection.Token(r.Invitation))throw new UnauthorizedAccessException();var hash=PlayerConnection.Digest(r.Invitation);var e=state.Database.Competitions.SingleOrDefault(e=>e.InviteHash==hash&&e.InviteExpiresUtc>DateTimeOffset.UtcNow&&e.Status=="registration")??throw new UnauthorizedAccessException();return Task.FromResult(Register(e,p));}
    },ct);
    private CompetitionResponse Register(CompetitionRecord e,PlayerLease p){
        if(e.Status!="registration"||e.CurrentRound>0)return new(false,"Registration is closed.",View(e,p));
        if(e.Entries.Any(x=>x.AccountId==p.Id))return new(true,null,View(e,p));
        if(e.Entries.Count>=e.MaximumPlayers)return new(false,"This tournament is full. The organizer can remove a pre-round no-show to free its place.",Member(e,p.Id)?View(e,p):null);
        if(state.Database.Competitions.Any(x=>x.Id!=e.Id&&x.Status is not("complete" or "cancelled")&&x.Entries.Any(v=>v.AccountId==p.Id&&!v.Dropped)))return new(false,"Finish or drop your other tournament first.",null);
        e.Entries.Add(new(){AccountId=p.Id,Name=p.DisplayName,Seed=e.Entries.Select(x=>x.Seed).DefaultIfEmpty().Max()+1});Audit(e,p.Id,"registered","Account registered.");Changed(e);return new(true,null,View(e,p));
    }
    public Task<CompetitionResponse> Deck(PlayerLease p,CompetitionDeckCommand r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,async()=>{
        var e=Owned(p,r.CompetitionId);var entry=e.Entries.SingleOrDefault(x=>x.AccountId==p.Id)??throw new UnauthorizedAccessException();
        if(e.Revision!=r.ExpectedRevision||e.Status!="registration"||entry.CheckedIn||entry.Dropped)return new(false,"The event changed or your deck is locked. Refresh; uncheck during registration to change it.",View(e,p));
        if(r.Deck is null||r.Deck.Id==Guid.Empty||r.Deck.Revision<1||r.Deck.Entries is not{Length:>0 and <=512}||r.Deck.Entries.Any(x=>x is null||x.Name is not{Length:>0 and <=200}||x.Set is not{Length:<=20}||x.Number is not{Length:<=30}||x.Quantity is <1 or >1000))throw new ArgumentException("Invalid private deck submission.");
        var validation=await engine.ValidateAsync(r.Deck,e.Format,ct);
        lock(state.Gate){entry.DeckError=validation.Valid?null:validation.Error;if(validation.Valid)entry.Deck=r.Deck;else entry.Deck=null;Audit(e,p.Id,validation.Valid?"deck-validated":"deck-rejected","Native validation of an owned saved-deck revision; card list remains private.");Changed(e);return new(validation.Valid,entry.DeckError,View(e,p));}
    },ct);
    public Task<CompetitionResponse> Control(PlayerLease p,CompetitionCommand r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,async()=>{
        var e=Owned(p,r.CompetitionId);if(e.Revision!=r.ExpectedRevision)return new(false,"The tournament changed. Refresh before another operation.",View(e,p));
        var own=e.Entries.SingleOrDefault(x=>x.AccountId==p.Id);
        if(r.Reason is null||r.Reason.Length>500||r.Reason.Any(char.IsControl))throw new ArgumentException("Invalid audit reason.");
        switch(r.Operation){
            case "register":return Register(e,p);
            case "check-in":case "uncheck":
                if(own is null||own.Dropped)throw new UnauthorizedAccessException();if(e.Status is not("registration" or "check-in")||r.Operation=="uncheck"&&e.Status!="registration"||e.CurrentRound!=0||own.Deck is null||own.DeckError is not null)return new(false,"Submit a native-valid deck while registration is open.",View(e,p));own.CheckedIn=r.Operation=="check-in";break;
            case "drop":
                if(own is null)throw new UnauthorizedAccessException();if(e.Status is "complete" or "cancelled")return new(false,"This event has ended.",View(e,p));own.Dropped=true;own.CheckedIn=false;e.Notice="A dropped player must finish or explicitly concede any active native match. No disconnect or drop awards a win.";break;
            case "open-match":
                var pair=e.Pairings.SingleOrDefault(x=>x.Id==r.SubjectId&&(x.First==p.Id||x.Second==p.Id))??throw new UnauthorizedAccessException();if(pair.Binding is null||pair.Status!="playing")return new(false,"No current assigned native game is available.",View(e,p));
                var table=state.OwnedTable(p,pair.Binding.TableId);if(state.Database.Tables.Any(t=>t.Id!=table.Id&&t.Members.Contains(p.Id)&&t.Status is "playing" or "starting" or "unknown"))return new(false,"Your other native match is still active.",View(e,p));p.TableId=table.Id;break;
            default:
                Organizer(e,p);
                switch(r.Operation){
                    case "close-registration":if(e.Status!="registration")return new(false,"Registration is not open.",View(e,p));e.Status="check-in";e.InviteExpiresUtc=DateTimeOffset.MinValue;break;
                    case "open-registration":if(e.CurrentRound!=0||e.Status is "complete" or "cancelled")return new(false,"Decks and entries are locked after round one; ended events cannot be reopened.",View(e,p));e.Status="registration";break;
                    case "invite":e.Invite=PlayerConnection.NewToken();e.InviteHash=PlayerConnection.Digest(e.Invite);e.InviteExpiresUtc=DateTimeOffset.UtcNow.AddHours(8);break;
                    case "start":if(e.CurrentRound!=0||e.Status is not("registration" or "check-in"))return new(false,"This event has already started.",View(e,p));await Round(e,ct);break;
                    case "next-round":if(e.Status!="between-rounds")return new(false,"Complete or replace every current match before advancing.",View(e,p));await Round(e,ct);break;
                    case "pause":if(e.Status is "complete" or "cancelled")return new(false,"This event has ended.",View(e,p));e.Status="paused";e.NextRoundAt=null;break;
                    case "resume":if(e.Status!="paused")return new(false,"The event is not paused.",View(e,p));e.Status=e.CurrentRound==0?"check-in":e.Pairings.Where(x=>x.Round==e.CurrentRound).All(x=>x.Status is "complete" or "void")?"between-rounds":"playing";break;
                    case "cancel":if(!r.Confirmed||string.IsNullOrWhiteSpace(r.Reason))return new(false,"Cancellation requires explicit confirmation and a reason. Active games are not awarded or terminated.",View(e,p));if(e.Status=="complete")return new(false,"A completed event cannot be cancelled.",View(e,p));e.Status="cancelled";e.NextRoundAt=null;e.Winner=null;e.InviteExpiresUtc=DateTimeOffset.MinValue;break;
                    case "remove":
                        if(e.Status is "complete" or "cancelled")return new(false,"An ended event's entries are retained in history.",View(e,p));
                        var removed=e.Entries.SingleOrDefault(x=>x.AccountId==r.SubjectId)??throw new ArgumentException();if(string.IsNullOrWhiteSpace(r.Reason))return new(false,"A removal/no-show requires an audit reason.",View(e,p));if(e.CurrentRound==0)e.Entries.Remove(removed);else{removed.Dropped=true;removed.CheckedIn=false;}break;
                    case "seed-up":
                        if(e.CurrentRound>0)throw new ArgumentException();var seed=e.Entries.Single(x=>x.AccountId==r.SubjectId);var prior=e.Entries.Where(x=>x.Seed<seed.Seed).OrderByDescending(x=>x.Seed).FirstOrDefault();if(prior is not null)(seed.Seed,prior.Seed)=(prior.Seed,seed.Seed);break;
                    case "grant-spectator":case "grant-broadcaster":case "revoke-viewer":
                        var account=r.SubjectId is { } sid?state.Database.Accounts.SingleOrDefault(a=>a.Id==sid):state.Database.Accounts.SingleOrDefault(a=>a.NormalizedUserName==r.Reason.Trim().ToUpperInvariant());if(account is null)return new(false,"That private-server account was not found.",View(e,p));
                        if(r.Operation=="grant-spectator")e.Spectators.Add(account.Id);else if(r.Operation=="grant-broadcaster"){e.Spectators.Add(account.Id);e.Broadcasters.Add(account.Id);}else{if(broadcasts is not null)await broadcasts.RetireViewer(e.Id,account.Id,p.Id);e.Spectators.Remove(account.Id);e.Broadcasters.Remove(account.Id);}break;
                    case "feature-match":
                        if(r.SubjectId is not null&&!e.Pairings.Any(pair=>pair.Id==r.SubjectId&&!pair.Bye&&pair.Status=="playing"))return new(false,"Choose a current native match to feature.",View(e,p));e.FeaturedPairingId=r.SubjectId;break;
                    case "void-replace":
                        if(!r.Confirmed||string.IsNullOrWhiteSpace(r.Reason))return new(false,"A correction requires explicit confirmation and a reason.",View(e,p));
                        var old=e.Pairings.Single(x=>x.Id==r.SubjectId);if(old.Round!=e.CurrentRound||old.Bye||old.Second is null||old.Status=="void"||e.Status is "complete" or "cancelled")return new(false,"Only a non-bye in the latest unfinished round can be voided and replaced.",View(e,p));
                        if(old.Binding is { } binding)await engine.CloseAsync(binding,ct);
                        if(old.ResultKey is { } key){var i=e.Results.FindIndex(x=>x.Native.Key==key);if(i>=0)e.Results[i]=e.Results[i] with{Voided=true};}
                        old.Status="void";old.Winner=null;var replacement=new CompetitionPairRecord{Round=old.Round,Slot=old.Slot,First=old.First,Second=old.Second};e.Pairings.Add(replacement);e.Status="playing";e.NextRoundAt=null;Audit(e,p.Id,"result-voided",r.Reason,old.Id);await StartPair(e,replacement,ct);break;
                    default:throw new ArgumentException("Unsupported tournament operation.");
                }break;
        }
        lock(state.Gate){Audit(e,p.Id,r.Operation,r.Reason.Length>0?r.Reason:"Explicit account command.",r.SubjectId);Changed(e);return new(true,null,View(e,p));}
    },ct);
    private async Task Round(CompetitionRecord e,CancellationToken ct){
        var active=e.Entries.Where(x=>!x.Dropped).OrderBy(x=>x.Seed).ToArray();
        if(e.CurrentRound==0&&(active.Length<2||active.Any(x=>!x.CheckedIn||x.Deck is null)))throw new InvalidOperationException("At least two registered players must submit native-valid decks and check in.");
        if(e.CurrentRound>0&&e.Pairings.Where(x=>x.Round==e.CurrentRound).Any(x=>x.Status is not("complete" or "void")))throw new InvalidOperationException("An unfinished or uncertain match blocks advancement.");
        var next=e.CurrentRound+1;List<(Guid A,Guid? B)> pairs=[];
        if(next>e.Rounds)throw new InvalidOperationException("The scheduled rounds have ended.");
        if(e.Structure=="swiss"){
            if(active.Length<2)throw new InvalidOperationException("Fewer than two active entrants remain. Pause or cancel; do not invent results for dropped players.");
            var standings=Standings(e).ToDictionary(x=>x.AccountId);var history=e.Pairings.Where(x=>x.Status=="complete").GroupBy(x=>x.Round).OrderBy(x=>x.Key).Select(g=>new NativePairingHistory(g.Where(x=>!x.Bye).Select(x=>new[]{x.First,x.Second!.Value}).ToArray(),g.Where(x=>x.Bye).Select(x=>x.First).ToArray())).ToArray();
            var native=await engine.PairSwissAsync(new(active.Select(x=>new NativePairingPlayer(x.AccountId,standings[x.AccountId].Points)).ToArray(),history,next==e.Rounds),ct);
            var ids=native.Pairs.SelectMany(x=>x).Concat(native.Byes).ToArray();if(native.Pairs.Any(x=>x.Length!=2)||ids.Length!=active.Length||ids.Distinct().Count()!=active.Length||ids.Any(id=>!active.Any(x=>x.AccountId==id)))throw new InvalidDataException("Native pairings did not partition the active entries.");
            pairs.AddRange(native.Pairs.Select(x=>(x[0],(Guid?)x[1])));pairs.AddRange(native.Byes.Select(id=>(id,(Guid?)null)));
        }else if(next==1){
            e.Rounds=CompetitionBracket.Rounds(active.Length);pairs.AddRange(CompetitionBracket.Seed(active.Select(x=>x.AccountId).ToArray()));
        }else{
            var winners=e.Pairings.Where(x=>x.Round==e.CurrentRound&&x.Status=="complete").OrderBy(x=>x.Slot).Select(x=>x.Winner??throw new InvalidDataException("Missing authoritative advancement.")).ToArray();
            if(winners.Any(id=>active.All(x=>x.AccountId!=id)))throw new InvalidOperationException("An advancing player dropped. Pause or cancel; no replacement winner is invented.");pairs.AddRange(CompetitionBracket.Advance(winners,1<<(e.Rounds-e.CurrentRound)));
        }
        var playing=pairs.SelectMany(pair=>pair.B is { } second?new[]{pair.A,second}:new[]{pair.A});
        if(playing.Any(id=>state.Database.Players.Single(p=>p.Id==id).ExpiresUtc<=DateTimeOffset.UtcNow||state.Database.Tables.Any(t=>t.Members.Contains(id)&&t.Status is "creating" or "lobby" or "starting" or "playing" or "unknown" or "disconnected")))throw new InvalidOperationException("Every paired entrant must be signed in and free of an unfinished native table. Eliminated players are not required for later rounds.");
        lock(state.Gate){e.CurrentRound=next;e.Status="playing";e.NextRoundAt=null;e.FeaturedPairingId=null;e.InviteExpiresUtc=DateTimeOffset.MinValue;e.Notice=null;for(var i=0;i<pairs.Count;i++){var item=pairs[i];e.Pairings.Add(new(){Round=next,Slot=i+1,First=item.A,Second=item.B,Bye=item.B is null,Status=item.B is null?"complete":"pending",Winner=item.B is null?item.A:null});}Audit(e,e.Organizer,"round-paired",e.Structure=="swiss"?"Pinned XMage SwissPairingMinimalWeightMatching.":"Published seeded single-elimination bracket.");Changed(e);}
        foreach(var pair in e.Pairings.Where(x=>x.Round==next&&!x.Bye).ToArray())await StartPair(e,pair,ct);
    }
    private async Task StartPair(CompetitionRecord e,CompetitionPairRecord pair,CancellationToken ct){
        pair.Status="starting";state.Save();
        try{var a=e.Entries.Single(x=>x.AccountId==pair.First);var b=e.Entries.Single(x=>x.AccountId==pair.Second);pair.Binding=await engine.StartAsync(new(pair.Id,e.Format,e.WinsNeeded,a.AccountId,b.AccountId,a.Deck!,b.Deck!),ct);pair.Status="playing";}
        catch(Exception ex)when(ex is IOException or HttpRequestException or InvalidOperationException or OperationCanceledException){pair.Status="review";pair.Error="Native preparation was not confirmed. No uncertain start was repeated and no winner was awarded.";e.Notice=pair.Error;}
        Changed(e);
    }
    public async Task Refresh(CancellationToken ct){
        if(!await state.Mutations.WaitAsync(0,ct))return;
        try{
            foreach(var e in state.Database.Competitions.Where(e=>e.Status is "playing" or "paused" or "between-rounds" or "cancelled").ToArray()){
                foreach(var pair in e.Pairings.Where(x=>x.Status=="playing"&&x.Binding is not null).ToArray()){
                    try{var progress=await engine.ReadAsync(pair.Binding!,pair.First,pair.Second!.Value,e.WinsNeeded,ct);
                        lock(state.Gate){if(progress.FirstWins is not null&&(pair.LiveFirstWins!=progress.FirstWins||pair.LiveSecondWins!=progress.SecondWins||pair.GameNumber!=progress.GameNumber||pair.NativeStage!=progress.Stage)){pair.LiveFirstWins=progress.FirstWins;pair.LiveSecondWins=progress.SecondWins;pair.GameNumber=progress.GameNumber;pair.NativeStage=progress.Stage;Changed(e);}if(progress.Status=="complete"&&progress.Result is { } native){if(CompetitionResultAuthority.Claimed(state.Database,native.Key))throw new InvalidDataException("Native result already belongs to another event.");Accept(e,pair,native);var table=state.Database.Tables.SingleOrDefault(t=>t.Id==native.TableId);if(table is not null){table.Status="finished";table.Result=native.Description;table.Revision++;}state.Save();}else if(progress.Status=="review"){pair.Status="review";pair.Error=progress.Error;Audit(e,Guid.Empty,"native-review",progress.Error??"No authoritative winner.",pair.Id);Changed(e);}}
                    }catch(Exception ex)when(ex is IOException or HttpRequestException or InvalidOperationException or JsonException or OperationCanceledException){/* A transport failure is not a match result. Keep its binding and never replay. */}
                }
                lock(state.Gate){if(e.Status=="playing"&&e.CurrentRound>0&&e.Pairings.Where(x=>x.Round==e.CurrentRound).All(x=>x.Status is "complete" or "void")){
                    if(e.CurrentRound>=e.Rounds){e.Status="complete";e.Winner=e.Structure=="elimination"?e.Pairings.Last(x=>x.Round==e.CurrentRound&&x.Status=="complete").Winner:Standings(e).First().AccountId;Audit(e,Guid.Empty,"event-complete","All required pairings have verified native results or published byes.");}
                    else{e.Status="between-rounds";if(e.AutomaticRounds)e.NextRoundAt=DateTimeOffset.UtcNow.AddSeconds(e.RoundDelaySeconds);}
                    Changed(e);
                }}
                if(e.Status=="between-rounds"&&e.AutomaticRounds&&e.NextRoundAt<=DateTimeOffset.UtcNow){try{await Round(e,ct);}catch(Exception ex)when(ex is IOException or InvalidOperationException or OperationCanceledException){lock(state.Gate){e.Status="paused";e.NextRoundAt=null;e.Notice="Automatic progression stopped. An organizer must review availability; no match outcome was fabricated.";Changed(e);}}}
            }
        }finally{state.Mutations.Release();}
    }
    public static void Accept(CompetitionRecord e,CompetitionPairRecord pair,CompetitionNativeResult result){
        var b=pair.Binding??throw new InvalidDataException("Missing native match binding.");
        if(pair.Status=="complete"&&pair.ResultKey==result.Key)return;
        CompetitionResultAuthority.Bound(result,b,pair.First,pair.Second??Guid.Empty,e.WinsNeeded);
        if(pair.Status!="playing"||pair.Bye||result.First!=pair.First||result.Second!=pair.Second||result.First==result.Second||result.TableId!=b.TableId||result.NativeTableId!=b.NativeTableId||result.Generation!=b.Generation||result.SessionId!=b.SessionId||result.Winner!=pair.First&&result.Winner!=pair.Second||result.GameIds.Length==0||result.GameIds.Distinct().Count()!=result.GameIds.Length||result.FirstWins<0||result.SecondWins<0||Math.Max(result.FirstWins,result.SecondWins)!=e.WinsNeeded||result.FirstWins==result.SecondWins||string.IsNullOrWhiteSpace(result.Key)||e.Results.Any(x=>x.Native.Key==result.Key))throw new InvalidDataException("Result does not match its unique native pairing.");
        e.Results.Add(new(result));pair.ResultKey=result.Key;pair.Winner=result.Winner;pair.Status="complete";pair.Error=null;Audit(e,Guid.Empty,"native-result",$"Authoritative score {result.FirstWins}–{result.SecondWins}.",pair.Id);e.Revision++;
    }
    public void Map(WebApplication app){
        app.MapGet("/v1/competitions",async(HttpContext c)=>{return await CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(Directory(p)));});
        app.MapGet("/v1/competitions/{id:guid}",(Guid id,HttpContext c)=>CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(Get(p,id))));
        app.MapPost("/v1/competitions/create",(CompetitionCreate r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>Create(p,r,ct)));
        app.MapPost("/v1/competitions/join",(CompetitionJoin r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>Join(p,r,ct)));
        app.MapPost("/v1/competitions/deck",(CompetitionDeckCommand r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>Deck(p,r,ct)));
        app.MapPost("/v1/competitions/control",(CompetitionCommand r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>Control(p,r,ct)));
    }
}

public static class CompetitionRequests
{
    public static async Task<T> Run<T>(HttpContext c,ServiceState state,bool read,Func<PlayerLease,CancellationToken,Task<T>> work){
        using var lifetime=CancellationTokenSource.CreateLinkedTokenSource(c.RequestAborted,c.Items["revocation"] is CancellationToken revoked?revoked:CancellationToken.None);var ct=lifetime.Token;
        var p=(PlayerLease)c.Items["player"]!;
        if(read)await state.Mutations.WaitAsync(ct);
        try{ct.ThrowIfCancellationRequested();lock(state.Gate)if(p.AccountId!=p.Id||p.ExpiresUtc<=DateTimeOffset.UtcNow||c.Items["accountSession"] is not Guid sid||p.AccountSessionId!=sid)throw new UnauthorizedAccessException();var result=await work(p,ct);ct.ThrowIfCancellationRequested();return result;}
        finally{if(read)state.Mutations.Release();}
    }
}

public sealed class CompetitionWorker(CompetitionService service) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken){using var timer=new PeriodicTimer(TimeSpan.FromSeconds(2));while(await timer.WaitForNextTickAsync(stoppingToken)){try{await service.Refresh(stoppingToken);}catch(Exception e)when(e is IOException or HttpRequestException or InvalidDataException or InvalidOperationException or JsonException or OperationCanceledException){/* Never invent or replay a result after a failed refresh. */}}}
}
