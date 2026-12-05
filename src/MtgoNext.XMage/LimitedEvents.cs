using System.Net.Http.Json;
using MtgoNext.Domain;

namespace MtgoNext.XMage;

public sealed partial class XMageAdapter
{
    public async Task<LimitedEvent> ReadEventAsync(CancellationToken ct)
    {
        var credential=credentials();using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));
        using var request=Request(HttpMethod.Get,"limited",credential);using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();
        var result=await response.Content.ReadFromJsonAsync<LimitedEvent>(Json,timeout.Token)??throw new InvalidDataException("Missing native event projection");
        ValidateEvent(result,credential.SessionId);return result;
    }
    public async Task<LimitedReceipt> ControlEventAsync(LimitedCommand command,CancellationToken ct)
    {
        var credential=credentials();if(command.Id==Guid.Empty||command.ProtocolVersion!=1||command.SessionId!=credential.SessionId||command.Cards.IsDefault||command.Cards.Length>1005||command.Cards.Any(c=>string.IsNullOrWhiteSpace(c.Id)||c.Id.Length>80||c.Main<0||c.Main>1000))return new(false,"Invalid event session/allocation context",null);
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));
        if(command.Operation=="start")lock(gate){issuedMatchStarts.Add(command.Id.ToString());if(issuedMatchStarts.Count>256)issuedMatchStarts.Remove(issuedMatchStarts.First());}
        using var request=Request(HttpMethod.Post,"limited",credential);request.Content=JsonContent.Create(command,options:Json);
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);
        if(response.StatusCode==System.Net.HttpStatusCode.BadRequest){var rejected=await response.Content.ReadFromJsonAsync<LimitedReceipt>(Json,timeout.Token);return rejected??new(false,"Invalid native pool allocation",null);}
        response.EnsureSuccessStatusCode();var result=await response.Content.ReadFromJsonAsync<LimitedReceipt>(Json,timeout.Token)??throw new InvalidDataException("Missing event receipt");
        if(result.State is {} state)ValidateEvent(state,credential.SessionId);return result;
    }
    public static void ValidateEvent(LimitedEvent state,string session)
    {
        if(state.ProtocolVersion!=1||state.SessionId!=session||state.Revision<0||state.Configurations.IsDefault||state.Configurations.Length>32||state.Pool.IsDefault||state.Basics.IsDefault||state.Standings.IsDefault||state.Games.IsDefault||state.Pool.Length>1000||state.Basics.Length>20||state.Standings.Length>16||state.Games.Length>256)throw new InvalidDataException("Invalid private event projection");
        if(state.EventId is not null&&(!Guid.TryParse(state.EventId,out _)||!Guid.TryParse(state.TableId,out _)||!Guid.TryParse(state.PlayerId,out _)||!Guid.TryParse(state.StartCommandId,out _)))throw new InvalidDataException("Invalid event ownership binding");
        if((state.Pool.Length>0||state.Basics.Length>0)&&(state.EventId is null||string.IsNullOrWhiteSpace(state.PoolFingerprint)))throw new InvalidDataException("Pool without a verified native event");
        var cards=state.Pool.Concat(state.Basics).ToArray();
        if(cards.Select(c=>c.Id).Distinct().Count()!=cards.Length||cards.Any(c=>string.IsNullOrWhiteSpace(c.Id)||c.Id.Length>80||string.IsNullOrWhiteSpace(c.Name)||c.Name.Length>300||string.IsNullOrWhiteSpace(c.Set)||c.Set.Length>20||string.IsNullOrWhiteSpace(c.Number)||c.Number.Length>40||c.Rules.IsDefault||c.Rules.Length>200||c.Colors.IsDefault||c.Types.IsDefault||c.Main<0)||state.Pool.Any(c=>c.Quantity<1||c.Quantity>1000||c.Main>c.Quantity)||state.Basics.Any(c=>c.Quantity!=0||c.Main>250))throw new InvalidDataException("Invalid owned-pool quantities/metadata");
        if(state.DecisionId is not null&&(state.EventId is null||!Guid.TryParse(state.DecisionId,out _)||!Guid.TryParse(state.DecisionTableId,out _)||state.Phase is not ("construction" or "sideboard")||state.DecisionRevision<1))throw new InvalidDataException("Invalid event decision binding");
    }
}
