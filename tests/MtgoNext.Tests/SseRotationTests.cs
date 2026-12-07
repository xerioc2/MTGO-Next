using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using MtgoNext.Host.Security;
using Xunit;

namespace MtgoNext.Tests;

public sealed class SseRotationTests
{
    private sealed class StartedResponse:HttpResponseFeature{public override bool HasStarted=>true;}
    private static DefaultHttpContext Context(bool started=true){var c=new DefaultHttpContext();if(started)c.Features.Set<IHttpResponseFeature>(new StartedResponse());c.Response.Body=new MemoryStream();c.Response.ContentType="text/event-stream";return c;}
    [Fact]
    public async Task Host_budget_renewal_uses_the_live_browser_token_after_upstream_cancellation()
    {
        var c=Context();using var ended=new CancellationTokenSource();ended.Cancel();c.RequestAborted=ended.Token;
        Assert.True(await SseRotation.RenewAsync(c,CancellationToken.None,CancellationToken.None,true,true));
        Assert.Equal("event: renew\ndata: {}\n\n",System.Text.Encoding.UTF8.GetString(((MemoryStream)c.Response.Body).ToArray()));
    }
    [Fact]
    public async Task No_authenticated_native_stream_is_fabricated_from_unstarted_or_failed_responses()
    {
        foreach(var kind in new[]{"unstarted","failed","json","notExpired","notAuthenticated"}){var c=Context(kind!="unstarted");if(kind=="failed")c.Response.StatusCode=503;if(kind=="json")c.Response.ContentType="application/json";Assert.False(await SseRotation.RenewAsync(c,CancellationToken.None,CancellationToken.None,kind!="notExpired",kind!="notAuthenticated"));Assert.Equal(0,c.Response.Body.Length);}
    }
    [Fact]
    public async Task A_closed_browser_does_not_receive_a_renewal()
    {
        var c=Context();using var closed=new CancellationTokenSource();closed.Cancel();Assert.False(await SseRotation.RenewAsync(c,closed.Token,CancellationToken.None,true,true));Assert.Equal(0,c.Response.Body.Length);
    }
    [Fact]
    public async Task Application_shutdown_does_not_start_another_stream()
    {
        var c=Context();using var stopped=new CancellationTokenSource();stopped.Cancel();Assert.False(await SseRotation.RenewAsync(c,CancellationToken.None,stopped.Token,true,true));Assert.Equal(0,c.Response.Body.Length);
    }
}
