using MtgoNext.Host.Security;
using Xunit;

public sealed class LocalAccessTests
{
    private sealed class Clock : TimeProvider {public DateTimeOffset Now=DateTimeOffset.UtcNow;public override DateTimeOffset GetUtcNow()=>Now;}
    [Fact] public void PairingIsSingleUseAndSessionIsBackendScoped()
    {
        using var access=new LocalAccess();var grant=access.IssueGrant();var cookie=access.Pair(grant);
        Assert.NotNull(cookie);Assert.True(access.Browser(cookie));Assert.Null(access.Pair(grant));
        using var restarted=new LocalAccess();Assert.False(restarted.Browser(cookie));
    }
    [Fact] public void ExpiredGrantCannotAuthenticate()
    {
        var clock=new Clock();using var access=new LocalAccess(clock);var grant=access.IssueGrant();clock.Now=clock.Now.AddSeconds(61);Assert.Null(access.Pair(grant));
    }
    [Fact] public void NewGrantInvalidatesPreviousGrant()
    {
        using var access=new LocalAccess();var old=access.IssueGrant();var current=access.IssueGrant();Assert.Null(access.Pair(old));Assert.NotNull(access.Pair(current));
    }
    [Fact] public void RevokedAndExpiredBrowserSessionsFailClosed()
    {
        var clock=new Clock();using var access=new LocalAccess(clock);var cookie=access.Pair(access.IssueGrant());access.Revoke(cookie);Assert.False(access.Browser(cookie));
        cookie=access.Pair(access.IssueGrant());clock.Now=clock.Now.AddHours(9);Assert.False(access.Browser(cookie));
    }
    [Fact] public void BrowserSessionCountIsBounded()
    {
        using var access=new LocalAccess();for(var i=0;i<8;i++)Assert.NotNull(access.Pair(access.IssueGrant()));Assert.Null(access.Pair(access.IssueGrant()));
    }
    [Fact] public void RePairingReplacesThePresentedSession()
    {
        using var access=new LocalAccess();var cookie=access.Pair(access.IssueGrant());
        for(var i=0;i<12;i++){var previous=cookie;cookie=access.Pair(access.IssueGrant(),cookie);Assert.NotNull(cookie);Assert.False(access.Browser(previous));Assert.True(access.Browser(cookie));}
    }
    [Theory]
    [InlineData("evil.invalid:5274",null,null)]
    [InlineData("127.0.0.1:5274","http://evil.invalid",null)]
    [InlineData("localhost:4200","null",null)]
    [InlineData("localhost:4200",null,"cross-site")]
    public void BrowserRequestBoundariesRejectSpoofing(string host,string? origin,string? site)=>Assert.False(LocalAccess.Allowed(host,origin,site));
    [Fact] public void SupportedDevelopmentOriginIsAllowed()=>Assert.True(LocalAccess.Allowed("localhost:4200","http://localhost:4200","same-origin"));
    [Fact] public void MissingOrIncorrectCapabilitiesAreRejected(){using var access=new LocalAccess();Assert.False(access.Automation(null));Assert.False(access.Automation("Bearer "+LocalAccess.NewToken()));Assert.False(access.Browser(LocalAccess.NewToken()));Assert.Null(access.Pair(LocalAccess.NewToken()));}
}
