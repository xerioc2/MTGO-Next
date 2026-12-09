using System.Net.Http.Json;
using MtgoNext.Application;
using MtgoNext.Domain;
namespace MtgoNext.XMage;

public sealed partial class XMageAdapter : IEngineInteractionProvider
{
    public Task<CommandResult> BrowseDecisionAsync(DecisionBrowse query,CancellationToken ct)
    {
        if(query.Query is null||query.Query.Length>160||query.Offset<0)throw new ArgumentException("Invalid native choice search");
        return InteractionAsync("choices",query,query.ProtocolVersion,query.SessionId,query.PlayerId,ct);
    }
    public Task<CommandResult> ReplyToRequestAsync(EngineRequestReply reply,CancellationToken ct)
    {
        if(reply.Id==Guid.Empty||string.IsNullOrEmpty(reply.RequestId)||string.IsNullOrEmpty(reply.ChoiceId))throw new ArgumentException("Native request identity is required");
        return InteractionAsync("requests",reply,reply.ProtocolVersion,reply.SessionId,reply.PlayerId,ct);
    }
    public Task<CommandResult> RevokeHandPermissionsAsync(HandPrivacyCommand command,CancellationToken ct)
    {
        if(command.Id==Guid.Empty)throw new ArgumentException("Privacy command identity is required");
        return InteractionAsync("privacy",command,command.ProtocolVersion,command.SessionId,command.PlayerId,ct);
    }
    public Task<CommandResult> ControlPriorityAsync(PriorityControl command,CancellationToken ct)
    {
        if(command.Id==Guid.Empty||command.ExpectedSequence<0||!Guid.TryParse(command.GameId,out _)||!Guid.TryParse(command.PlayerId,out _)||
           command.Operation is not ("configure" or "yield-stack" or "yield-stops" or "cancel")||
           (command.Operation=="configure"?(command.Stops?.Mine is null||command.Stops.Opponents is null):command.Stops is not null))throw new ArgumentException("Invalid priority preference command");
        return InteractionAsync("priority",command,command.ProtocolVersion,command.SessionId,command.PlayerId,ct);
    }
    public async Task<CommandResult> ControlTriggerOrderAsync(TriggerOrderControl command,CancellationToken ct)
    {
        if(command.Id==Guid.Empty||command.ExpectedSequence<0||!Guid.TryParse(command.GameId,out _)||!Guid.TryParse(command.PlayerId,out _)||
           string.IsNullOrWhiteSpace(command.DecisionId)||command.Operation is not ("first" or "last" or "bulk" or "game-first" or "game-last" or "reset")||
           (command.Operation=="reset"?command.AbilityId is not null:!Guid.TryParse(command.AbilityId,out _)))throw new ArgumentException("Invalid trigger ordering command");
        var current=snapshot??await ReadAsync(ct);var decision=current.Engine?.Decision;
        if(current.GameId!=command.GameId||current.Sequence!=command.ExpectedSequence||current.Engine?.SessionId!=command.SessionId||
           current.Engine.PlayerId!=command.PlayerId||decision?.Id!=command.DecisionId||decision.Status!="open"||current.Engine.TriggerOrdering?.ResetPending==true||
           (command.Operation!="reset"&&(decision.Category!="triggerOrder"||!decision.Choices.Any(c=>c.Id=="uuid:"+command.AbilityId))))return new(false,"Stale, foreign or unavailable pending trigger decision",current);
        return await InteractionAsync("triggers",command,command.ProtocolVersion,command.SessionId,command.PlayerId,ct);
    }
    private async Task<CommandResult> InteractionAsync<T>(string route,T body,int version,string session,string player,CancellationToken ct)
    {
        var credential=credentials();
        if(version!=1||session!=credential.SessionId||(snapshot?.Engine is {} owner&&owner.SessionId==session&&owner.PlayerId!=player))
            return new(false,"Invalid session/player interaction context",snapshot?.Engine?.SessionId==credential.SessionId?snapshot:await ReadAsync(ct));
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(5));
        using var request=Request(HttpMethod.Post,route,credential);request.Content=JsonContent.Create(body,options:Json);
        using var response=await Send(request,HttpCompletionOption.ResponseContentRead,timeout.Token);response.EnsureSuccessStatusCode();
        var result=await response.Content.ReadFromJsonAsync<CommandResult>(Json,timeout.Token)??throw new InvalidDataException("Missing native interaction receipt");
        if(result.Snapshot is null)throw new InvalidDataException("Missing authoritative interaction snapshot");Remember(result.Snapshot,credential.SessionId);return result;
    }
}
