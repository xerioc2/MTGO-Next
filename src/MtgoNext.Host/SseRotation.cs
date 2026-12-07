using Microsoft.AspNetCore.Http;

namespace MtgoNext.Host.Security;

public static class SseRotation
{
    public static async Task<bool> RenewAsync(HttpContext context,CancellationToken browserAborted,CancellationToken stopping,bool budgetExpired,bool authenticated)
    {
        if(!budgetExpired||!authenticated||browserAborted.IsCancellationRequested||stopping.IsCancellationRequested||!context.Response.HasStarted||context.Response.StatusCode!=200||context.Response.ContentType?.StartsWith("text/event-stream",StringComparison.OrdinalIgnoreCase)!=true)return false;
        // The upstream budget has ended. This bounded transport-only tail carries no cached view.
        using var tail=CancellationTokenSource.CreateLinkedTokenSource(browserAborted,stopping);tail.CancelAfter(TimeSpan.FromSeconds(1));
        try{await context.Response.WriteAsync("event: renew\ndata: {}\n\n",tail.Token);await context.Response.Body.FlushAsync(tail.Token);return true;}
        catch(OperationCanceledException)when(tail.IsCancellationRequested){return false;}
        catch(IOException){return false;}
    }
}
