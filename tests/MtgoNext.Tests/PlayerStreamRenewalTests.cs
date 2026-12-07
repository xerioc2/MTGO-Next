using Microsoft.AspNetCore.Http;
using MtgoNext.Multiplayer.Server;
using Xunit;

namespace MtgoNext.Tests;

public sealed class PlayerStreamRenewalTests
{
    [Fact]
    public async Task Normal_source_eof_renews_without_waiting_for_a_cancellation_exception()
    {
        var context=new DefaultHttpContext();using var body=new MemoryStream();context.Response.Body=body;
        await PlayerStreamRenewal.RunAsync(context,DateTimeOffset.UtcNow.AddMinutes(1),CancellationToken.None,_=>Task.CompletedTask);
        Assert.Equal("event: renew\ndata: {}\n\n",System.Text.Encoding.UTF8.GetString(body.ToArray()));
    }
    [Fact]
    public async Task Bounded_stream_cancellation_also_renews_a_still_valid_identity()
    {
        var context=new DefaultHttpContext();using var body=new MemoryStream();context.Response.Body=body;using var lifetime=new CancellationTokenSource();lifetime.Cancel();
        await PlayerStreamRenewal.RunAsync(context,DateTimeOffset.UtcNow.AddMinutes(1),lifetime.Token,ct=>Task.FromCanceled(ct));
        Assert.Equal("event: renew\ndata: {}\n\n",System.Text.Encoding.UTF8.GetString(body.ToArray()));
    }
    [Fact]
    public async Task A_source_failure_does_not_emit_a_healthy_renewal()
    {
        var context=new DefaultHttpContext();using var body=new MemoryStream();context.Response.Body=body;
        await Assert.ThrowsAsync<IOException>(()=>PlayerStreamRenewal.RunAsync(context,DateTimeOffset.UtcNow.AddMinutes(1),CancellationToken.None,_=>Task.FromException(new IOException("Owned source lost"))));
        Assert.Equal(0,body.Length);
    }
    [Fact]
    public async Task Healthy_rotation_contains_only_a_named_renewal_and_no_cached_snapshot()
    {
        var context=new DefaultHttpContext();using var body=new MemoryStream();context.Response.Body=body;
        Assert.True(await PlayerStreamRenewal.WriteAsync(context,DateTimeOffset.UtcNow.AddMinutes(1)));
        Assert.Equal("event: renew\ndata: {}\n\n",System.Text.Encoding.UTF8.GetString(body.ToArray()));
    }
    [Fact]
    public async Task Expired_identity_is_not_advertised_as_a_healthy_renewal()
    {
        var context=new DefaultHttpContext();using var body=new MemoryStream();context.Response.Body=body;
        Assert.False(await PlayerStreamRenewal.WriteAsync(context,DateTimeOffset.UtcNow.AddSeconds(-1)));
        Assert.Equal(0,body.Length);
    }
    [Fact]
    public async Task Aborted_connection_does_not_attempt_a_renewal()
    {
        using var aborted=new CancellationTokenSource();aborted.Cancel();var context=new DefaultHttpContext{RequestAborted=aborted.Token};using var body=new MemoryStream();context.Response.Body=body;
        Assert.False(await PlayerStreamRenewal.WriteAsync(context,DateTimeOffset.UtcNow.AddMinutes(1)));
        Assert.Equal(0,body.Length);
    }
}
