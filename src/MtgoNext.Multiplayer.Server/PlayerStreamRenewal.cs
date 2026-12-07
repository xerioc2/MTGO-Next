namespace MtgoNext.Multiplayer.Server;

/// <summary>A bounded stream ends normally, but its replacement must authenticate again.</summary>
public static class PlayerStreamRenewal
{
    public static async Task RunAsync(HttpContext context,DateTimeOffset expiresUtc,CancellationToken lifetime,Func<CancellationToken,Task> writeSource)
    {
        try{await writeSource(lifetime);}
        catch(OperationCanceledException)when(lifetime.IsCancellationRequested){}
        try{await WriteAsync(context,expiresUtc);}
        catch(OperationCanceledException)when(context.RequestAborted.IsCancellationRequested){}
    }
    public static async Task<bool> WriteAsync(HttpContext context,DateTimeOffset expiresUtc)
    {
        if(context.RequestAborted.IsCancellationRequested||expiresUtc<=DateTimeOffset.UtcNow)return false;
        await context.Response.WriteAsync("event: renew\ndata: {}\n\n",context.RequestAborted);
        await context.Response.Body.FlushAsync(context.RequestAborted);
        return true;
    }
}
