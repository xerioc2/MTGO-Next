using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

/// <summary>Private league policy and atomic metadata. XMage alone runs games and determines results.</summary>
public sealed class LeagueService(ServiceState state,ICompetitionEngine engine)
{
    public static readonly string[] AvailableFormats=ConstructedFormats.Names.Where(f=>f!="Commander").ToArray();
    private static readonly string[] ProfileFormats=["Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander"];
    private static bool Member(LeagueRecord e,Guid id)=>e.Organizer==id||e.Members.Any(m=>m.AccountId==id);
    private static void Account(PlayerLease p){if(p.AccountId!=p.Id)throw new UnauthorizedAccessException();}
    private LeagueRecord Owned(PlayerLease p,Guid id){Account(p);return state.Database.Leagues.SingleOrDefault(e=>e.Id==id&&Member(e,p.Id))??throw new UnauthorizedAccessException();}
    private static void Organizer(LeagueRecord e,PlayerLease p){if(e.Organizer!=p.Id)throw new UnauthorizedAccessException();}
    private static void Audit(LeagueRecord e,Guid actor,string op,string reason,Guid? subject=null)=>e.Audit.Add(new(e.Audit.Count+1,DateTimeOffset.UtcNow,actor,op,reason,subject));
    private void Changed(LeagueRecord e){e.Revision++;state.Save();}
    private static string Name(LeagueRecord e,Guid id)=>e.Members.SingleOrDefault(m=>m.AccountId==id)?.Name??"Private player";
    private static Guid Group(LeagueRecord e)=>e.LeagueId==Guid.Empty?e.Id:e.LeagueId;
    private static string Phase(LeagueRecord e)=>e.SeasonState=="archived"?"archived":e.SeasonState=="closed"||e.Status=="ended"||e.EndsAt<=DateTimeOffset.UtcNow?"closed":e.StartsAt<=DateTimeOffset.UtcNow?"active":e.RegistrationOpens<=DateTimeOffset.UtcNow?"registration":"planned";
    private static bool Running(LeagueRecord e)=>Phase(e)=="active";
    private static bool Registration(LeagueRecord e)=>(Phase(e) is "registration" or "active")&&e.Status=="open"&&e.RegistrationOpens<=DateTimeOffset.UtcNow&&e.RegistrationCloses>DateTimeOffset.UtcNow;
    private bool CurrentLegality(string version)=>version.Length>0?version==engine.LegalityVersion:engine.LegacyLeagueLegalityCompatible;
    private static string LegalityLabel(string version)=>version.Length>0?version:"M4.0 native validation · original 1.4.63-V2 pinned dataset";
    private static bool InMatch(LeagueMatchRecord m)=>m.Status is "offered" or "starting" or "playing" or "review";
    private static bool Includes(LeagueMatchRecord m,Guid course)=>m.FirstCourse==course||m.SecondCourse==course;
    private static IEnumerable<LeagueMatchRecord> Results(LeagueRecord e,LeagueCourseRecord c)=>e.Matches.Where(m=>Includes(m,c.Id)&&m.Status=="complete"&&m.Result is not null);
    private static (int Wins,int Losses) Record(LeagueRecord e,LeagueCourseRecord c){var matches=Results(e,c).ToArray();return(matches.Count(m=>m.Result!.Winner==c.AccountId),matches.Count(m=>m.Result!.Winner!=c.AccountId));}
    private static Guid Opponent(LeagueMatchRecord m,Guid account)=>m.First==account?m.Second:m.First;
    private LeagueCourseRecord? Active(LeagueRecord e,Guid account)=>e.Courses.SingleOrDefault(c=>c.AccountId==account&&c.Status=="active");
    private bool Busy(Guid account)=>state.Database.Tables.Any(t=>t.Members.Contains(account)&&t.Status is "creating" or "lobby" or "starting" or "playing" or "unknown" or "disconnected");
    private bool Connected(Guid account)=>state.Database.Players.Any(p=>p.Id==account&&p.AccountId==account&&p.ExpiresUtc>DateTimeOffset.UtcNow);
    private static void Unqueue(LeagueCourseRecord c){c.QueuedAt=null;c.QueueExpiresUtc=null;}

    private static LeagueSummary Summary(LeagueRecord e,Guid viewer)=>new(e.Id,e.Name,e.Format,e.Season,e.EndsAt<=DateTimeOffset.UtcNow?"ended":e.Status,e.Organizer==viewer,e.Members.Count,Group(e),e.SeasonNumber,Phase(e));
    public LeagueDirectory Directory(PlayerLease p){Account(p);lock(state.Gate)return new(1,state.Database.Leagues.Where(e=>Member(e,p.Id)).OrderByDescending(e=>e.StartsAt).Select(e=>Summary(e,p.Id)).ToArray(),AvailableFormats,"Private constructed leagues · five matches per course · best of three. Competitive 5–0 trophies require five distinct opponents; casual achievements have no competitive trophy or monetary value.");}
    public LeagueView Get(PlayerLease p,Guid id){lock(state.Gate)return View(Owned(p,id),p);}
    private LeagueCourseView CourseView(LeagueRecord e,LeagueCourseRecord c,Guid viewer){
        var matches=Results(e,c).OrderBy(m=>m.CompletedAt).ToArray();var record=Record(e,c);
        var distinct=matches.Select(m=>Opponent(m,c.AccountId)).Distinct().Count();var eligible=e.CompetitionPolicy=="competitive"&&(c.Status is "active" or "complete")&&record.Losses==0&&distinct==matches.Length;
        var trophy=e.CompetitionPolicy=="casual"?"Casual course: completing five native matches earns a course badge, never a competitive 5–0 trophy.":eligible?c.Status=="complete"?"Verified 5–0 with five distinct opponents.":"Still eligible: win all five matches against distinct opponents.":record.Losses>0?"A loss makes this course ineligible for an undefeated trophy.":"Repeated opponents or a dropped, expired or corrected course cannot earn an undefeated trophy.";
        var slots=Enumerable.Range(1,5).Select(i=>{var m=matches.ElementAtOrDefault(i-1);return m is null?new LeagueSlot(i,null,"unplayed",null,null,null,null,null,null):new LeagueSlot(i,m.Id,"complete",Name(e,Opponent(m,c.AccountId)),Opponent(m,c.AccountId),m.Result!.Winner==c.AccountId?"win":"loss",m.First==c.AccountId?m.Result.FirstWins:m.Result.SecondWins,m.First==c.AccountId?m.Result.SecondWins:m.Result.FirstWins,m.CompletedAt);}).ToArray();
        return new(c.Id,c.AccountId,Name(e,c.AccountId),c.Status,c.StartedAt,c.CompletedAt,record.Wins,record.Losses,0,Math.Max(0,5-matches.Length),eligible,trophy,c.AccountId==viewer?c.Deck.Id:null,c.AccountId==viewer?c.Deck.Revision:null,slots,Group(e),e.Name,e.SeasonId,e.Season,e.Format,LegalityLabel(c.LegalityVersion),c.CompletionNotice);
    }
    private static LeagueTrophyView TrophyView(LeagueRecord e,LeagueTrophyRecord t)=>new(t.Id,t.AccountId,Name(e,t.AccountId),e.Id,e.Name,e.SeasonId,e.Season,e.Format,t.CourseId,t.AwardedAt,t.RevokedAt,t.RevocationReason);
    public static LeagueStanding[] Standings(LeagueRecord e)=>e.SeasonState=="archived"?e.ArchivedStandings:CalculateStandings(e);
    private static LeagueStanding[] CalculateStandings(LeagueRecord e)=>e.Members.Select(m=>{
        var results=e.Matches.Where(x=>x.Status=="complete"&&x.Result is not null&&(x.First==m.AccountId||x.Second==m.AccountId)).ToArray();
        return new LeagueStanding(m.AccountId,m.Name,0,e.Trophies.Count(t=>t.AccountId==m.AccountId&&t.RevokedAt is null),e.Courses.Count(c=>c.AccountId==m.AccountId&&c.Status=="complete"),results.Count(r=>r.Result!.Winner==m.AccountId),results.Count(r=>r.Result!.Winner!=m.AccountId),0);
    }).OrderByDescending(r=>r.Trophies).ThenByDescending(r=>r.Wins).ThenBy(r=>r.Losses).ThenBy(r=>r.AccountId).Select((r,i)=>r with{Rank=i+1}).ToArray();
    private static LeagueAchievementView[] Achievements(LeagueRecord e)=>e.CompetitionPolicy!="casual"?[]:e.Courses.Where(c=>c.Status=="complete"&&Results(e,c).Count()==5).Select(c=>new LeagueAchievementView(c.Id,c.AccountId,Name(e,c.AccountId),"Five-match casual finisher",e.SeasonId,e.Season,e.Format,c.CompletedAt!.Value)).ToArray();
    private static void ArchiveSnapshot(LeagueRecord e){e.ArchivedStandings=CalculateStandings(e);e.Champion=e.ArchivedStandings.FirstOrDefault(r=>r.Wins>0)?.AccountId;e.ArchiveRevision++;}
    private LeagueView View(LeagueRecord e,PlayerLease p){
        var course=Active(e,p.Id);var own=e.Members.SingleOrDefault(m=>m.AccountId==p.Id);var organizer=e.Organizer==p.Id;
        var matches=e.Matches.Where(m=>(m.First==p.Id||m.Second==p.Id)||organizer).Select(m=>{var you=m.First==p.Id||m.Second==p.Id;return new LeagueMatchView(m.Id,m.Status,m.First,m.Second,Name(e,m.First),Name(e,m.Second),m.FirstReady,m.SecondReady,you,you?m.Binding?.TableId:null,m.OfferedAt,m.ReadyUntil,m.Result is { } r?$"{r.FirstWins}–{r.SecondWins}":null,m.Notice,m.Result?.Games??[]);}).ToArray();
        return new(1,e.Id,e.Revision,e.Name,e.Format,e.SeasonId,e.Season,e.EndsAt<=DateTimeOffset.UtcNow?"ended":e.Status,5,2,e.DeckPolicy,e.RegistrationOpens,e.RegistrationCloses,e.StartsAt,e.EndsAt,e.AllowRematches,organizer,own is not null,own?.Eligible==true,organizer?e.Invite:null,organizer?e.InviteExpiresUtc:null,course?.QueueExpiresUtc>DateTimeOffset.UtcNow,course?.QueueExpiresUtc,
            !Running(e)?Phase(e) is "closed" or "archived"?"Season closed. Started native matches may finish; unused slots expire without wins or losses. History stays here.":"Season has not started; courses open when it becomes active.":!CurrentLegality(e.LegalityVersion)?"This season uses an earlier legality dataset. New courses and matchmaking are paused. Close/archive it and explicitly create a new season on this runtime.":e.CompetitionPolicy=="casual"?"Casual season: five played matches earn a completion badge, never a competitive trophy. Rematches wait 30 seconds; at least two eligible members must queue.":e.AllowRematches?"Competitive trophies require five distinct opponents. Optional rematches wait 30 seconds and disqualify that course from a trophy. Six eligible accounts are needed for a qualifying course.":"A competitive trophy requires five distinct opponents: at least six eligible accounts. With fewer eligible opponents, the queue waits. No byes or invented results.",
            course is null?null:CourseView(e,course,p.Id),e.Courses.Where(c=>c.AccountId==p.Id&&c.Status!="active").OrderByDescending(c=>c.StartedAt).Take(100).Select(c=>CourseView(e,c,p.Id)).ToArray(),matches,
            e.Members.Select(m=>new LeagueMemberView(m.AccountId,m.Name,m.Eligible,m.AccountId==p.Id)).ToArray(),Standings(e),e.Trophies.Select(t=>TrophyView(e,t)).ToArray(),organizer?e.Audit.TakeLast(200).Select(a=>new CompetitionAuditView(a.Sequence,a.At,a.Actor==Guid.Empty?"Rules engine / league service":Name(e,a.Actor),a.Operation,a.Reason,a.Subject)).ToArray():[],Group(e),e.SeasonNumber,Phase(e),e.CompetitionPolicy,e.ClosurePolicy,LegalityLabel(e.LegalityVersion),CurrentLegality(e.LegalityVersion),e.ClosedAt,e.ArchivedAt,e.ArchiveRevision,e.Champion,state.Database.Leagues.Where(s=>Group(s)==Group(e)&&Member(s,p.Id)).OrderByDescending(s=>s.SeasonNumber).Select(s=>Summary(s,p.Id)).ToArray(),Achievements(e));
    }
    private async Task<LeagueResponse> Mutate(PlayerLease p,Guid id,int version,object body,Func<Task<LeagueResponse>> work,CancellationToken ct){
        Account(p);if(id==Guid.Empty||version!=1)throw new ArgumentException("Invalid league protocol.");var digest=PlayerConnection.Digest(JsonSerializer.Serialize(body,ServiceState.Json));var session=p.AccountSessionId;
        await state.Mutations.WaitAsync(ct);try{
            ct.ThrowIfCancellationRequested();if(p.ExpiresUtc<=DateTimeOffset.UtcNow||p.AccountSessionId!=session)throw new UnauthorizedAccessException();
            lock(state.Gate){
                var old=state.Database.LeagueReceipts.SingleOrDefault(r=>r.Actor==p.Id&&r.Id==id);
                if(old is not null){var view=old.LeagueId is { } eid&&state.Database.Leagues.SingleOrDefault(e=>e.Id==eid&&Member(e,p.Id)) is { } e?View(e,p):null;return new(old.Digest==digest&&old.State=="complete"&&old.Accepted,old.Digest!=digest?"Command ID reused with another payload.":old.State!="complete"?"The earlier operation is uncertain and was not repeated.":old.Error,view);}
                if(state.Database.LeagueReceipts.Count>=16384)throw new InvalidOperationException("League command ledger is full. No idempotency history was removed.");
                state.Database.LeagueReceipts.Add(new(p.Id,id,digest,"pending",false,null,null));state.Save();
            }
            try{var result=await work();lock(state.Gate){var i=state.Database.LeagueReceipts.FindIndex(r=>r.Actor==p.Id&&r.Id==id);state.Database.LeagueReceipts[i]=new(p.Id,id,digest,"complete",result.Accepted,result.Error,result.League?.Id);state.Save();}return result;}
            catch{lock(state.Gate){var i=state.Database.LeagueReceipts.FindIndex(r=>r.Actor==p.Id&&r.Id==id);state.Database.LeagueReceipts[i]=new(p.Id,id,digest,"unknown",false,null,null);state.Save();}throw;}
        }finally{state.Mutations.Release();}
    }
    private static void ValidateSeason(string name,DateTimeOffset opens,DateTimeOffset closes,DateTimeOffset starts,DateTimeOffset ends,string policy){
        if(string.IsNullOrWhiteSpace(name)||name.Length>64||name.Any(char.IsControl)||closes<=opens||starts<opens||closes<=starts||ends<=starts||closes>ends||ends<=DateTimeOffset.UtcNow||ends-starts>TimeSpan.FromDays(366)||ends>DateTimeOffset.UtcNow.AddDays(366)||policy is not("competitive" or "casual"))throw new ArgumentException("Choose a season name, valid dates within a year, and competitive or casual policy. Course enrollment must remain open after the start.");
    }
    private LeagueRecord NewSeason(Guid organizer,Guid group,string name,string format,string season,DateTimeOffset opens,DateTimeOffset closes,DateTimeOffset starts,DateTimeOffset ends,bool rematches,string policy){
        if(state.Database.Leagues.Count>=64)throw new InvalidOperationException("This private host supports 64 retained league seasons; history is never evicted.");
        var invite=PlayerConnection.NewToken();var e=new LeagueRecord{LeagueId=group,Name=name,Format=format,Season=season.Trim(),Organizer=organizer,RegistrationOpens=opens,RegistrationCloses=closes,StartsAt=starts,EndsAt=ends,AllowRematches=rematches||policy=="casual",CompetitionPolicy=policy,LegalityVersion=engine.LegalityVersion,Invite=invite,InviteHash=PlayerConnection.Digest(invite),InviteExpiresUtc=DateTimeOffset.UtcNow.AddHours(8)};
        if(e.LeagueId==Guid.Empty)e.LeagueId=e.Id;e.SeasonState=Phase(e);return e;
    }
    public Task<LeagueResponse> Create(PlayerLease p,LeagueCreate r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        if(string.IsNullOrWhiteSpace(r.Name)||r.Name.Length>64||r.Name.Any(char.IsControl)||!AvailableFormats.Contains(r.Format))throw new ArgumentException("Choose a league name and supported constructed format.");
        ValidateSeason(r.SeasonName,r.RegistrationOpens,r.RegistrationCloses,r.StartsAt,r.EndsAt,r.CompetitionPolicy);
        lock(state.Gate){var e=NewSeason(p.Id,Guid.Empty,r.Name.Trim(),r.Format,r.SeasonName,r.RegistrationOpens,r.RegistrationCloses,r.StartsAt,r.EndsAt,r.AllowRematches,r.CompetitionPolicy);state.Database.Leagues.Add(e);Audit(e,p.Id,"league-created","Five-match native-validated locked-deck season. Closure policy: finish started matches, then explicitly expire unused slots without outcomes.");Changed(e);return Task.FromResult(new LeagueResponse(true,null,View(e,p)));}
    },ct);
    public Task<LeagueResponse> NextSeason(PlayerLease p,LeagueSeasonCreate r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        var old=Owned(p,r.PreviousSeason);Organizer(old,p);
        if(old.Revision!=r.ExpectedRevision)return Task.FromResult(new LeagueResponse(false,"The season changed. Refresh before rollover.",View(old,p)));
        if(old.SeasonState!="archived"||state.Database.Leagues.Any(e=>Group(e)==Group(old)&&e.SeasonNumber>old.SeasonNumber))return Task.FromResult(new LeagueResponse(false,"Archive the latest season before creating its successor. Existing seasons and courses are never transferred.",View(old,p)));
        ValidateSeason(r.SeasonName,r.RegistrationOpens,r.RegistrationCloses,r.StartsAt,r.EndsAt,r.CompetitionPolicy);
        lock(state.Gate){var next=NewSeason(p.Id,Group(old),old.Name,old.Format,r.SeasonName,r.RegistrationOpens,r.RegistrationCloses,r.StartsAt,r.EndsAt,r.AllowRematches,r.CompetitionPolicy);next.SeasonNumber=old.SeasonNumber+1;next.PreviousSeason=old.Id;
            next.Members=old.Members.Select(m=>new LeagueMemberRecord{AccountId=m.AccountId,Name=m.Name,Eligible=m.Eligible,JoinedAt=m.JoinedAt}).ToList();state.Database.Leagues.Add(next);
            Audit(old,p.Id,"next-season-created","Explicit successor; historical decks, results, awards and standings retained. Membership and eligibility copied, never queue consent or courses.",next.Id);Audit(next,p.Id,"season-created","New season with a new legality snapshot. Existing members may explicitly start new courses.",old.Id);old.Revision++;Changed(next);return Task.FromResult(new LeagueResponse(true,null,View(next,p)));}
    },ct);
    private LeagueResponse Register(LeagueRecord e,PlayerLease p){
        if(!Registration(e))return new(false,"League registration is closed or outside its window.",Member(e,p.Id)?View(e,p):null);
        if(e.Members.Any(m=>m.AccountId==p.Id))return new(true,null,View(e,p));if(e.Members.Count>=64)return new(false,"This private league is full.",null);
        e.Members.Add(new(){AccountId=p.Id,Name=p.DisplayName});Audit(e,p.Id,"joined","Account admitted by private invitation.");Changed(e);return new(true,null,View(e,p));
    }
    public Task<LeagueResponse> Join(PlayerLease p,LeagueJoin r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        if(!PlayerConnection.Token(r.Invitation))throw new UnauthorizedAccessException();lock(state.Gate){var hash=PlayerConnection.Digest(r.Invitation);var e=state.Database.Leagues.SingleOrDefault(e=>e.InviteHash==hash&&e.InviteExpiresUtc>DateTimeOffset.UtcNow)??throw new UnauthorizedAccessException();return Task.FromResult(Register(e,p));}
    },ct);
    public Task<LeagueResponse> StartCourse(PlayerLease p,LeagueCourseStart r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,async()=>{
        var e=Owned(p,r.LeagueId);if(e.Revision!=r.ExpectedRevision)return new(false,"The league changed. Refresh before starting a course.",View(e,p));
        if(!Running(e)||!Registration(e)||e.Members.SingleOrDefault(m=>m.AccountId==p.Id)?.Eligible!=true)return new(false,"New courses require an active season, open registration and an eligible member.",View(e,p));
        if(!CurrentLegality(e.LegalityVersion))return new(false,"Season legality data changed. Close/archive this season and explicitly start another; locked courses and historical results will not be revalidated or modified.",View(e,p));
        if(state.Database.Leagues.Any(l=>l.Courses.Any(c=>c.AccountId==p.Id&&c.Status=="active")))return new(false,"Finish or drop your active course before starting another.",View(e,p));
        if(e.Courses.Count>=4096)throw new InvalidOperationException("League course capacity reached; history is retained.");
        if(r.Deck is null||r.Deck.Id==Guid.Empty||r.Deck.Revision<1||r.Deck.Entries is not{Length:>0 and <=512}||r.Deck.Entries.Any(x=>x is null||x.Name is not{Length:>0 and <=200}||x.Set is not{Length:<=20}||x.Number is not{Length:<=30}||x.Quantity is <1 or >1000))throw new ArgumentException("Invalid saved-deck revision.");
        var validation=await engine.ValidateAsync(r.Deck,e.Format,ct);if(!validation.Valid)return new(false,validation.Error,View(e,p));
        if(!Running(e)||!Registration(e))return new(false,"The season or registration window closed during native validation. No course was started.",View(e,p));
        lock(state.Gate){var copy=JsonSerializer.Deserialize<MultiplayerDeck>(JsonSerializer.Serialize(r.Deck,ServiceState.Json),ServiceState.Json)!;var course=new LeagueCourseRecord{AccountId=p.Id,Deck=copy,LegalityVersion=engine.LegalityVersion};e.Courses.Add(course);Audit(e,p.Id,"course-started","Native-valid private deck revision and installed legality dataset locked for five matches.",course.Id);Changed(e);return new(true,null,View(e,p));}
    },ct);
    public Task<LeagueResponse> Control(PlayerLease p,LeagueCommand r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,async()=>{
        var e=Owned(p,r.LeagueId);if(e.Revision!=r.ExpectedRevision)return new(false,"The league changed. Refresh before another operation.",View(e,p));
        if(r.Reason is null||r.Reason.Length>500||r.Reason.Any(char.IsControl))throw new ArgumentException("Invalid audit reason.");
        var own=Active(e,p.Id);var member=e.Members.SingleOrDefault(m=>m.AccountId==p.Id);
        switch(r.Operation){
            case "register":return Register(e,p);
            case "queue":
                if(own is null||member?.Eligible!=true||!Running(e))return new(false,"An eligible active course and running season are required.",View(e,p));
                if(!CurrentLegality(e.LegalityVersion)||!CurrentLegality(own.LegalityVersion))return new(false,"The installed legality dataset changed. This course is paused; withdraw or close the season explicitly. Historical matches stay unchanged.",View(e,p));
                if(e.Matches.Any(m=>Includes(m,own.Id)&&InMatch(m))||Busy(p.Id))return new(false,"Finish or review your current match or lobby before queueing.",View(e,p));
                own.QueuedAt=DateTimeOffset.UtcNow;own.QueueExpiresUtc=DateTimeOffset.UtcNow.AddMinutes(2);break;
            case "leave-queue":if(own is null)throw new UnauthorizedAccessException();Unqueue(own);break;
            case "ready":case "decline":case "open-match":
                var match=e.Matches.SingleOrDefault(m=>m.Id==r.SubjectId&&(m.First==p.Id||m.Second==p.Id))??throw new UnauthorizedAccessException();
                if(r.Operation=="open-match"){
                    if(match.Status!="playing"||match.Binding is null)return new(false,"No assigned running native match is available.",View(e,p));state.OwnedTable(p,match.Binding.TableId);p.TableId=match.Binding.TableId;break;
                }
                if(match.Status!="offered"||match.ReadyUntil<=DateTimeOffset.UtcNow)return new(false,"This ready check expired or changed. Queue again if needed.",View(e,p));
                if(r.Operation=="decline"){match.Status="cancelled";match.Notice="A player declined. No result or course slot was awarded.";break;}
                if(!Running(e))return new(false,"The season ended before this match started.",View(e,p));
                if(match.First==p.Id)match.FirstReady=true;else match.SecondReady=true;
                if(match.FirstReady&&match.SecondReady)await StartMatch(e,match,ct);break;
            case "drop-course":
                if(own is null)throw new UnauthorizedAccessException();if(!r.Confirmed)return new(false,"Confirm dropping this course. Earned results remain; no win is awarded.",View(e,p));
                if(e.Matches.Any(m=>Includes(m,own.Id)&&InMatch(m)))return new(false,"Decline the ready check or finish/review your active match before dropping.",View(e,p));
                own.Status="dropped";own.CompletedAt=DateTimeOffset.UtcNow;own.CompletionNotice="Player withdrew. Played results remain; unused slots have no outcome.";Unqueue(own);break;
            default:
                Organizer(e,p);
                switch(r.Operation){
                    case "invite":if(!Registration(e))return new(false,"Registration is closed.",View(e,p));e.Invite=PlayerConnection.NewToken();e.InviteHash=PlayerConnection.Digest(e.Invite);e.InviteExpiresUtc=DateTimeOffset.UtcNow.AddHours(8);break;
                    case "close-registration":e.Status=Phase(e) is "closed" or "archived"?"ended":"closed";e.InviteExpiresUtc=DateTimeOffset.MinValue;break;
                    case "open-registration":if(Phase(e) is "closed" or "archived")return new(false,"A closed season cannot reopen.",View(e,p));e.Status="open";break;
                    case "open-registration-now":case "start-season-now":
                        if(!r.Confirmed||string.IsNullOrWhiteSpace(r.Reason))return new(false,"Rescheduling requires confirmation and an audit reason.",View(e,p));
                        if(e.Courses.Count>0||e.Matches.Count>0||Phase(e) is "active" or "closed" or "archived"||e.RegistrationCloses<=DateTimeOffset.UtcNow)return new(false,"Only an unstarted season with a future registration close may move forward now.",View(e,p));
                        if(r.Operation=="open-registration-now"){
                            if(Phase(e)!="planned")return new(false,"Registration has already opened.",View(e,p));e.RegistrationOpens=DateTimeOffset.UtcNow;e.SeasonState="registration";e.Status="open";
                        }else{
                            if(Phase(e)!="registration")return new(false,"Open registration before activating this season.",View(e,p));e.StartsAt=DateTimeOffset.UtcNow;e.SeasonState="active";
                        }break;
                    case "end-season":
                        if(!r.Confirmed||string.IsNullOrWhiteSpace(r.Reason))return new(false,"Ending a season requires confirmation and an audit reason. Active matches may finish; no result is invented.",View(e,p));
                        if(Phase(e)=="archived"||e.SeasonState=="closed")return new(true,null,View(e,p));
                        CloseSeason(e,p.Id,r.Reason);break;
                    case "archive-season":
                        if(!r.Confirmed||string.IsNullOrWhiteSpace(r.Reason))return new(false,"Archival requires confirmation and an audit reason.",View(e,p));
                        if(e.SeasonState=="archived")return new(true,null,View(e,p));
                        if(Phase(e)!="closed")return new(false,"Close the season before archival.",View(e,p));
                        if(e.Matches.Any(m=>m.Status is "starting" or "playing" or "review"))return new(false,"Finish or explicitly resolve all started/interrupted native matches before archival. No winner will be invented.",View(e,p));
                        if(e.SeasonState!="closed")CloseSeason(e,p.Id,"Scheduled season end reached before archival.");
                        Expire(e);e.SeasonState="archived";e.ArchivedAt=DateTimeOffset.UtcNow;ArchiveSnapshot(e);break;
                    case "ineligible":case "eligible":
                        var target=e.Members.SingleOrDefault(m=>m.AccountId==r.SubjectId)??throw new ArgumentException("Member not found.");if(string.IsNullOrWhiteSpace(r.Reason))return new(false,"An eligibility change requires an audit reason.",View(e,p));target.Eligible=r.Operation=="eligible";foreach(var c in e.Courses.Where(c=>c.AccountId==target.AccountId))Unqueue(c);break;
                    case "void-match":
                        if(!r.Confirmed||string.IsNullOrWhiteSpace(r.Reason))return new(false,"Voiding requires confirmation and a reason. No replacement winner can be entered.",View(e,p));
                        var old=e.Matches.SingleOrDefault(m=>m.Id==r.SubjectId)??throw new ArgumentException("Match not found.");
                        if(old.Status is "void" or "cancelled")return new(false,"This match was already voided or unplayed.",View(e,p));
                        if(e.Matches.Any(m=>m.Id!=old.Id&&InMatch(m)&&(m.First==old.First||m.Second==old.First||m.First==old.Second||m.Second==old.Second)))return new(false,"Both players must finish their later active match before a correction.",View(e,p));
                        if(old.Binding is { } binding)await engine.CloseAsync(binding,ct);
                        else if(state.Database.Tables.Any(t=>t.PairingId==old.Id&&t.Status is "starting" or "playing" or "unknown"))return new(false,"An uncertain native start requires owned-engine closure before a void. It will not be repeated.",View(e,p));
                        old.Status="void";old.Notice="Administratively voided: "+r.Reason;
                        foreach(var cid in new[]{old.FirstCourse,old.SecondCourse}){
                            var c=e.Courses.Single(c=>c.Id==cid);Unqueue(c);if(c.Status=="complete"){c.Status="corrected";c.CompletionNotice="An audited native result was voided. This historical course is not reopened.";if(e.CompetitionPolicy=="casual")Audit(e,p.Id,"casual-achievement-revoked",r.Reason,c.Id);}
                            foreach(var t in e.Trophies.Where(t=>t.CourseId==cid&&t.RevokedAt is null)){t.RevokedAt=DateTimeOffset.UtcNow;t.RevocationReason=r.Reason;Audit(e,p.Id,"trophy-revoked",r.Reason,t.Id);}
                        }if(e.SeasonState=="archived"){ArchiveSnapshot(e);Audit(e,p.Id,"archive-corrected","Archived standings and champion recalculated from retained, non-void native results. "+r.Reason,old.Id);}break;
                    default:throw new ArgumentException("Unsupported league operation. Browser result/winner submissions are not accepted.");
                }break;
        }
        lock(state.Gate){Audit(e,p.Id,r.Operation,r.Reason.Length>0?r.Reason:"Explicit account command.",r.SubjectId);Changed(e);return new(true,null,View(e,p));}
    },ct);
    private async Task StartMatch(LeagueRecord e,LeagueMatchRecord m,CancellationToken ct){
        var a=e.Courses.Single(c=>c.Id==m.FirstCourse);var b=e.Courses.Single(c=>c.Id==m.SecondCourse);
        if(!Running(e)||!CurrentLegality(e.LegalityVersion)||!CurrentLegality(a.LegalityVersion)||!CurrentLegality(b.LegalityVersion))throw new InvalidOperationException("This season or its locked legality dataset is no longer available for a new match.");
        if(a.Status!="active"||b.Status!="active"||a.AccountId!=m.First||b.AccountId!=m.Second||m.First==m.Second||!Connected(m.First)||!Connected(m.Second)||Busy(m.First)||Busy(m.Second)||!e.Members.Single(p=>p.AccountId==m.First).Eligible||!e.Members.Single(p=>p.AccountId==m.Second).Eligible)throw new InvalidOperationException("Both assigned accounts must be connected, eligible and free, with active courses.");
        m.Status="starting";m.ReadyUntil=null;Changed(e);
        try{m.Binding=await engine.StartAsync(new(m.Id,e.Format,2,m.First,m.Second,a.Deck,b.Deck),ct);m.Status="playing";m.Notice=null;}
        catch(Exception ex)when(ex is IOException or HttpRequestException or InvalidOperationException or OperationCanceledException){m.Status="review";m.Notice="Native preparation was uncertain. No match was replayed and no result was awarded.";}
        Changed(e);
    }

    /// <summary>Deterministic league policy, not card rules: closest record, new opponent, then waiting age.</summary>
    public static (Guid First,Guid Second)? SelectPair(LeagueRecord e,Guid[] connected){
        var now=DateTimeOffset.UtcNow;var queue=e.Courses.Where(c=>c.Status=="active"&&c.QueuedAt is not null&&c.QueueExpiresUtc>now&&connected.Contains(c.AccountId)&&e.Members.Any(m=>m.AccountId==c.AccountId&&m.Eligible)&&!e.Matches.Any(m=>Includes(m,c.Id)&&InMatch(m))).OrderBy(c=>c.QueuedAt).ToArray();
        var candidates=new List<(LeagueCourseRecord A,LeagueCourseRecord B,int Repeats,int Gap)>();
        for(var i=0;i<queue.Length;i++)for(var j=i+1;j<queue.Length;j++){
            var a=queue[i];var b=queue[j];if(a.AccountId==b.AccountId)continue;
            var repeats=e.Matches.Count(m=>m.Status=="complete"&&(Includes(m,a.Id)||Includes(m,b.Id))&&((m.First==a.AccountId&&m.Second==b.AccountId)||(m.Second==a.AccountId&&m.First==b.AccountId)));
            if(repeats>0&&(!e.AllowRematches||now-a.QueuedAt<TimeSpan.FromSeconds(30)||now-b.QueuedAt<TimeSpan.FromSeconds(30)))continue;
            var ar=Record(e,a);var br=Record(e,b);candidates.Add((a,b,repeats,Math.Abs(ar.Wins-br.Wins)+Math.Abs(ar.Losses-br.Losses)));
        }
        var choice=candidates.OrderBy(x=>x.Repeats>0).ThenBy(x=>x.Gap).ThenBy(x=>x.A.QueuedAt).ThenBy(x=>x.B.QueuedAt).FirstOrDefault();return choice.A is null?null:(choice.A.Id,choice.B.Id);
    }
    private void CloseSeason(LeagueRecord e,Guid actor,string reason){e.SeasonState="closed";e.Status="ended";e.ClosedAt??=DateTimeOffset.UtcNow;e.InviteExpiresUtc=DateTimeOffset.MinValue;Expire(e);Audit(e,actor,"season-closed",reason+" Policy: started native matches may finish; remaining unplayed slots expire without outcomes.");}
    private bool Expire(LeagueRecord e){
        var changed=false;
        foreach(var c in e.Courses.Where(c=>c.Status=="active")){Unqueue(c);if(!e.Matches.Any(m=>Includes(m,c.Id)&&m.Status is "starting" or "playing" or "review")){c.Status="expired";c.CompletedAt=DateTimeOffset.UtcNow;c.CompletionNotice="Season closed under finish-started-then-expire. Unused slots expired without wins, losses or transfer.";Audit(e,Guid.Empty,"course-expired",c.CompletionNotice,c.Id);changed=true;}}
        foreach(var m in e.Matches.Where(m=>m.Status=="offered")){m.Status="cancelled";m.Notice="Season ended before the match started. No result was awarded.";}
        return changed;
    }
    public async Task Refresh(CancellationToken ct){
        if(!await state.Mutations.WaitAsync(0,ct))return;
        try{foreach(var e in state.Database.Leagues.ToArray()){
            foreach(var m in e.Matches.Where(m=>m.Status=="playing"&&m.Binding is not null).ToArray()){
                try{var progress=await engine.ReadAsync(m.Binding!,m.First,m.Second,2,ct);lock(state.Gate){
                    if(progress.Status=="complete"&&progress.Result is { } native){Accept(e,m,native);var table=state.Database.Tables.SingleOrDefault(t=>t.Id==native.TableId);if(table is not null){table.Status="finished";table.Result=native.Description;table.Revision++;}Changed(e);}
                    else if(progress.Status=="review"){m.Status="review";m.Notice=progress.Error;Audit(e,Guid.Empty,"native-review",progress.Error??"No verified native result.",m.Id);Changed(e);}
                }}catch(Exception ex)when(ex is IOException or HttpRequestException or InvalidOperationException or JsonException or OperationCanceledException){/* No result or replay follows a transport error. */}
            }
            lock(state.Gate){
                var changed=false;foreach(var c in e.Courses.Where(c=>c.QueueExpiresUtc<=DateTimeOffset.UtcNow&&c.QueuedAt is not null)){Unqueue(c);changed=true;}
                foreach(var m in e.Matches.Where(m=>m.Status=="offered"&&m.ReadyUntil<=DateTimeOffset.UtcNow)){m.Status="cancelled";m.Notice="Ready check expired. No loss or course slot was awarded; queue again when ready.";Audit(e,Guid.Empty,"ready-expired",m.Notice,m.Id);changed=true;}
                if(Phase(e)=="closed"){
                    if(e.SeasonState!="closed"||e.ClosedAt is null){CloseSeason(e,Guid.Empty,"Scheduled or previously recorded season closure.");changed=true;}
                    else changed=Expire(e)||changed;
                }else if(e.SeasonState!="archived"&&e.SeasonState!=Phase(e)){e.SeasonState=Phase(e);Audit(e,Guid.Empty,"season-"+e.SeasonState,"Scheduled lifecycle transition.");changed=true;}
                foreach(var c in e.Courses.Where(c=>c.QueuedAt is not null&&(!CurrentLegality(e.LegalityVersion)||!CurrentLegality(c.LegalityVersion)))){Unqueue(c);Audit(e,Guid.Empty,"legality-queue-paused","Installed native legality changed; no silent revalidation or match start.",c.Id);changed=true;}
                if(Running(e)&&CurrentLegality(e.LegalityVersion)){
                    var available=state.Database.Players.Where(p=>Connected(p.Id)&&!Busy(p.Id)).Select(p=>p.Id).ToArray();var pair=SelectPair(e,available);
                    if(pair is { } chosen){var a=e.Courses.Single(c=>c.Id==chosen.First);var b=e.Courses.Single(c=>c.Id==chosen.Second);Unqueue(a);Unqueue(b);var match=new LeagueMatchRecord{First=a.AccountId,Second=b.AccountId,FirstCourse=a.Id,SecondCourse=b.Id};
                        if(e.Matches.Any(m=>m.Status=="complete"&&((m.First==a.AccountId&&m.Second==b.AccountId)||(m.Second==a.AccountId&&m.First==b.AccountId))))match.Signals.Add("Repeated account matchup in this season; review context, not proof of cheating.");
                        if(e.Members.Any(m=>(m.AccountId==a.AccountId||m.AccountId==b.AccountId)&&DateTimeOffset.UtcNow-m.JoinedAt<TimeSpan.FromMinutes(5)))match.Signals.Add("Recently admitted account; no automatic penalty.");
                        e.Matches.Add(match);Audit(e,Guid.Empty,"match-offered","Closest available course record, preferring new opponents. Both players must accept.",match.Id);changed=true;
                    }
                }
                if(changed)Changed(e);
            }
        }}finally{state.Mutations.Release();}
    }
    public void Accept(LeagueRecord e,LeagueMatchRecord m,CompetitionNativeResult r){
        lock(state.Gate){AcceptLocked(e,m,r);state.Save();}
    }
    private void AcceptLocked(LeagueRecord e,LeagueMatchRecord m,CompetitionNativeResult r){
        if(m.Status=="complete"&&m.Result?.Key==r.Key)return;
        if(m.Status!="playing"||m.Binding is null)throw new InvalidDataException("No playing league assignment owns this result.");
        CompetitionResultAuthority.Bound(r,m.Binding,m.First,m.Second,2);
        if(CompetitionResultAuthority.Claimed(state.Database,r.Key))throw new InvalidDataException("Native result already belongs to a competition or course assignment.");
        var a=e.Courses.Single(c=>c.Id==m.FirstCourse&&c.AccountId==m.First);var b=e.Courses.Single(c=>c.Id==m.SecondCourse&&c.AccountId==m.Second);
        if(new[]{a,b}.Any(c=>c.Status!="active"||Results(e,c).Count()>=5))throw new InvalidDataException("A finalized or full course cannot accept another result.");
        m.Result=r;m.Status="complete";m.CompletedAt=DateTimeOffset.UtcNow;m.Notice=null;
        if(m.CompletedAt-m.OfferedAt<TimeSpan.FromSeconds(30))m.Signals.Add("Unusually short completed match; organizer review only.");
        if(r.Description.Contains("conced",StringComparison.OrdinalIgnoreCase))m.Signals.Add("Native result prose mentions concession; score remains engine authoritative.");
        Audit(e,Guid.Empty,"native-result",$"Verified best-of-three {r.FirstWins}–{r.SecondWins}; both course records updated together.",m.Id);
        foreach(var signal in m.Signals)Audit(e,Guid.Empty,"review-signal",signal,m.Id);
        foreach(var c in new[]{a,b}){
            var results=Results(e,c).ToArray();if(results.Length!=5)continue;c.Status="complete";c.CompletedAt=DateTimeOffset.UtcNow;Unqueue(c);Audit(e,Guid.Empty,"course-complete","Five played native matches, regardless of win count.",c.Id);
            if(e.CompetitionPolicy=="casual")Audit(e,Guid.Empty,"casual-achievement-awarded","Five-match casual finisher badge derived from five native results. No competitive trophy.",c.Id);
            if(e.CompetitionPolicy=="competitive"&&results.All(x=>x.Result!.Winner==c.AccountId)&&results.Select(x=>Opponent(x,c.AccountId)).Distinct().Count()==5&&!e.Trophies.Any(t=>t.CourseId==c.Id)){
                var trophy=new LeagueTrophyRecord{AccountId=c.AccountId,CourseId=c.Id,ResultKeys=results.Select(x=>x.Result!.Key).ToArray()};e.Trophies.Add(trophy);Audit(e,Guid.Empty,"trophy-awarded","Verified 5–0 against five distinct accounts. Cosmetic only.",trophy.Id);
            }
        }
        e.Revision++;
    }
    public PlayerProfileView Profile(PlayerLease p,Guid id){
        Account(p);lock(state.Gate){var account=state.Database.Accounts.SingleOrDefault(a=>a.Id==id)??throw new UnauthorizedAccessException();var you=id==p.Id;
            var shared=state.Database.Leagues.Where(e=>Member(e,p.Id)&&Member(e,id)).ToArray();if(!you&&shared.Length==0)throw new UnauthorizedAccessException();
            var privacy=state.Database.Profiles.SingleOrDefault(x=>x.AccountId==id)??new PlayerProfileRecord{AccountId=id};var visible=you||privacy.Visibility=="league";
            var leagues=you?state.Database.Leagues.Where(e=>Member(e,id)).ToArray():shared;
            var history=visible?leagues.SelectMany(e=>e.Matches.Where(m=>m.Status=="complete"&&m.Result is not null&&(m.First==id||m.Second==id)).Select(m=>new PlayerHistoryMatch(m.Id,e.Id,e.Name,e.Format,m.First==id?m.FirstCourse:m.SecondCourse,Name(e,Opponent(m,id)),m.Result!.Winner==id?"win":"loss",m.First==id?m.Result.FirstWins:m.Result.SecondWins,m.First==id?m.Result.SecondWins:m.Result.FirstWins,m.CompletedAt!.Value,e.SeasonId,e.Season))).OrderByDescending(m=>m.CompletedAt).ToArray():[];
            var trophies=visible?leagues.SelectMany(e=>e.Trophies.Where(t=>t.AccountId==id).Select(t=>TrophyView(e,t))).ToArray():[];
            return new(id,account.DisplayName,you,visible,privacy.Visibility,visible?privacy.PreferredFormats:[],visible?leagues.SelectMany(e=>e.Courses.Where(c=>c.AccountId==id).OrderByDescending(c=>c.StartedAt).Select(c=>CourseView(e,c,p.Id))).Take(100).ToArray():[],trophies,
                visible?leagues.Where(e=>e.Courses.Any(c=>c.AccountId==id)).Select(e=>e.Format).Concat(history.Select(h=>h.Format)).Concat(trophies.Select(t=>t.Format)).Distinct().Select(f=>new PlayerFormatRecord(f,history.Count(m=>m.Format==f&&m.Outcome=="win"),history.Count(m=>m.Format==f&&m.Outcome=="loss"),0,trophies.Count(t=>t.Format==f&&t.RevokedAt is null))).ToArray():[],history.Take(50).ToArray(),
                visible?leagues.Where(e=>e.Members.Any(m=>m.AccountId==id)).OrderByDescending(e=>e.StartsAt).Select(e=>{var row=Standings(e).Single(m=>m.AccountId==id);return new PlayerSeasonRecord(e.Id,Group(e),e.Name,e.SeasonId,e.Season,e.Format,Phase(e),row.Rank,e.SeasonState=="archived"&&e.Champion==id,row.Trophies,row.CompletedCourses,row.Wins,row.Losses,e.ArchiveRevision);}).ToArray():[],trophies.Count(t=>t.RevokedAt is null),visible?leagues.SelectMany(Achievements).Where(a=>a.AccountId==id).ToArray():[]);
        }
    }
    public Task<LeagueResponse> SaveProfile(PlayerLease p,ProfileCommand r,CancellationToken ct)=>Mutate(p,r.Id,r.ProtocolVersion,r,()=>{
        if(r.Visibility is not("league" or "private")||r.PreferredFormats is null||r.PreferredFormats.Length>7||r.PreferredFormats.Any(f=>!ProfileFormats.Contains(f)))throw new ArgumentException("Invalid profile visibility or preferred formats.");
        lock(state.Gate){var profile=state.Database.Profiles.SingleOrDefault(x=>x.AccountId==p.Id);if(profile is null){profile=new(){AccountId=p.Id};state.Database.Profiles.Add(profile);}profile.Visibility=r.Visibility;profile.PreferredFormats=r.PreferredFormats.Distinct().ToArray();state.Save();return Task.FromResult(new LeagueResponse(true,null,null));}
    },ct);
    public void Map(WebApplication app){
        app.MapGet("/v1/leagues",async(HttpContext c)=>{return await CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(Directory(p)));});
        app.MapGet("/v1/leagues/{id:guid}",(Guid id,HttpContext c)=>CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(Get(p,id))));
        app.MapPost("/v1/leagues/create",(LeagueCreate r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>Create(p,r,ct)));
        app.MapPost("/v1/leagues/season",(LeagueSeasonCreate r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>NextSeason(p,r,ct)));
        app.MapPost("/v1/leagues/join",(LeagueJoin r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>Join(p,r,ct)));
        app.MapPost("/v1/leagues/course",(LeagueCourseStart r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>StartCourse(p,r,ct)));
        app.MapPost("/v1/leagues/control",(LeagueCommand r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>Control(p,r,ct)));
        app.MapGet("/v1/profiles/me",async(HttpContext c)=>{return await CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(Profile(p,p.Id)));});
        app.MapGet("/v1/profiles/{id:guid}",(Guid id,HttpContext c)=>CompetitionRequests.Run(c,state,true,(p,_)=>Task.FromResult(Profile(p,id))));
        app.MapPost("/v1/profiles",(ProfileCommand r,HttpContext c)=>CompetitionRequests.Run(c,state,false,(p,ct)=>SaveProfile(p,r,ct)));
    }
}
public sealed class LeagueWorker(LeagueService service):BackgroundService {
    protected override async Task ExecuteAsync(CancellationToken stoppingToken){using var timer=new PeriodicTimer(TimeSpan.FromSeconds(2));while(await timer.WaitForNextTickAsync(stoppingToken)){try{await service.Refresh(stoppingToken);}catch(Exception e)when(e is IOException or HttpRequestException or InvalidDataException or InvalidOperationException or JsonException or OperationCanceledException){/* Preserve evidence; never guess a result or replay an action. */}}}
}
