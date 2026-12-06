using System.Net.Http.Json;
using MtgoNext.Domain;

namespace MtgoNext.XMage;

public sealed partial class XMageAdapter
{
    public async Task<DraftState> ReadDraftAsync(CancellationToken ct)
    {
        var credential=credentials();using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));
        using var request=Request(HttpMethod.Get,"draft",credential);using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();
        var state=await response.Content.ReadFromJsonAsync<DraftState>(Json,timeout.Token)??throw new InvalidDataException("Missing native draft snapshot");ValidateDraft(state,credential.SessionId);return state;
    }
    public async Task<DraftReceipt> PickDraftCardAsync(DraftPickCommand command,CancellationToken ct)
    {
        var credential=credentials();if(command.Id==Guid.Empty||command.ProtocolVersion!=1||command.SessionId!=credential.SessionId||command.ExpectedRevision<1||command.Pack<1||command.Pick<1||!Guid.TryParse(command.EventId,out _)||!Guid.TryParse(command.TableId,out _)||!Guid.TryParse(command.PlayerId,out _)||!Guid.TryParse(command.DraftId,out _)||!Guid.TryParse(command.DecisionId,out _)||!Guid.TryParse(command.CardId,out _))return new(false,"Invalid or stale draft decision context",null);
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));using var request=Request(HttpMethod.Post,"draft",credential);request.Content=JsonContent.Create(command,options:Json);
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);
        if(response.StatusCode!=System.Net.HttpStatusCode.BadRequest)response.EnsureSuccessStatusCode();
        var result=await response.Content.ReadFromJsonAsync<DraftReceipt>(Json,timeout.Token)??throw new InvalidDataException("Missing native draft receipt");if(result.State is {} state)ValidateDraft(state,credential.SessionId);return result;
    }
    public static void ValidateDraft(DraftState state,string session)
    {
        if(state.ProtocolVersion!=1||state.SessionId!=session||state.Revision<0||state.Seats.IsDefault||state.Seats.Length>16||state.SetNames.IsDefault||state.SetNames.Length>16||state.Booster.IsDefault||state.Booster.Length>100||state.Picks.IsDefault||state.Picks.Length>500||state.Pack<0||state.Pick<0||state.PackCount<0||state.PackCount>16||state.ReportedSeconds<0||state.ReportedSeconds>3600||state.ManualPicksObserved<0||state.EngineSelectionsObserved<0||state.ManualPicksObserved+state.EngineSelectionsObserved!=state.Picks.Length||state.Status is not ("idle" or "waiting" or "picking" or "complete" or "unknown" or "restoring" or "terminated"))throw new InvalidDataException("Invalid private draft projection");
        if(state.DraftId is not null&&(!Guid.TryParse(state.DraftId,out _)||!Guid.TryParse(state.EventId,out _)||!Guid.TryParse(state.TableId,out _)||!Guid.TryParse(state.PlayerId,out _)))throw new InvalidDataException("Draft lacks owned native event binding");
        var cards=state.Booster.Concat(state.Picks).ToArray();
        if((cards.Length>0||state.DecisionId is not null)&&state.DraftId is null)throw new InvalidDataException("Cards require an owned native draft");
        if(cards.Select(c=>c.Id).Distinct().Count()!=cards.Length||cards.Any(c=>!Guid.TryParse(c.Id,out _)||string.IsNullOrWhiteSpace(c.PrintingId)||string.IsNullOrWhiteSpace(c.Name)||c.Name.Length>300||string.IsNullOrWhiteSpace(c.Set)||string.IsNullOrWhiteSpace(c.Number)||c.Rules.IsDefault||c.Rules.Length>200||c.Types.IsDefault||c.Colors.IsDefault))throw new InvalidDataException("Invalid authorized draft instances/metadata");
        if(!state.Authority&&(cards.Length>0||state.DecisionId is not null))throw new InvalidDataException("Cached draft data cannot authorize a pack");
        if(state.Status=="picking"&&(!state.Authority||state.Pending||state.Booster.Length==0||state.Pack<1||state.Pick<1||state.DecisionRevision<1||!Guid.TryParse(state.DecisionId,out _)))throw new InvalidDataException("Draft pick lacks an authoritative decision");
        if(state.DecisionId is not null&&state.Status!="picking")throw new InvalidDataException("Inactive draft exposes a decision");
    }
}
