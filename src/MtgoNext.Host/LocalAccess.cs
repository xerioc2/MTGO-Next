using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Runtime.Versioning;

namespace MtgoNext.Host.Security;

// Ephemeral local capabilities. Never log instances, headers, cookies or bootstrap contents.
public sealed class LocalAccess(TimeProvider? time = null) : IDisposable
{
    public const string CookieName = "mtgonext.local";
    private readonly TimeProvider clock = time ?? TimeProvider.System;
    private readonly string automation = NewToken();
    private readonly string appId = Guid.NewGuid().ToString();
    private readonly object gate = new();
    private readonly Dictionary<string, DateTimeOffset> sessions = [];
    private readonly Dictionary<string,(Guid Event,Guid Epoch,DateTimeOffset Expiry)> broadcasts=[];
    private string? grant;
    private DateTimeOffset grantExpiry;
    private string? publishedPath;
    public static string NewToken() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+','-').Replace('/','_');
    private static bool Equal(string? a, string b) => a is {Length:43} && CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(a), Encoding.ASCII.GetBytes(b));
    public bool Automation(string? authorization) => authorization is not null && authorization.StartsWith("Bearer ",StringComparison.Ordinal) && Equal(authorization[7..],automation);
    public string IssueGrant()
    {
        lock(gate){grant=NewToken();grantExpiry=clock.GetUtcNow().AddSeconds(60);return grant;}
    }
    public string? Pair(string? code,string? previousCookie=null)
    {
        lock(gate){
            if(grant is null || clock.GetUtcNow()>=grantExpiry || !Equal(code,grant))return null;
            grant=null;
            if(previousCookie is not null)sessions.Remove(previousCookie);
            foreach(var expired in sessions.Where(p=>p.Value<=clock.GetUtcNow()).Select(p=>p.Key).ToArray())sessions.Remove(expired);
            if(sessions.Count>=8)return null;
            var cookie=NewToken();sessions.Add(cookie,clock.GetUtcNow().AddHours(8));return cookie;
        }
    }
    public bool Browser(string? cookie){lock(gate)return cookie is {Length:43} && sessions.TryGetValue(cookie,out var expiry)&&expiry>clock.GetUtcNow();}
    public void Revoke(string? cookie){lock(gate){if(cookie is not null)sessions.Remove(cookie);}}
    public string IssueBroadcast(Guid eventId,Guid epoch){lock(gate){foreach(var key in broadcasts.Where(r=>r.Value.Expiry<=clock.GetUtcNow()).Select(r=>r.Key).ToArray())broadcasts.Remove(key);if(eventId==Guid.Empty||epoch==Guid.Empty||broadcasts.Count>=4)throw new InvalidOperationException("Close/restart the desktop before opening more broadcast windows.");var token=NewToken();broadcasts[token]=(eventId,epoch,clock.GetUtcNow().AddHours(1));return token;}}
    public Guid? RevokeBroadcast(string cookie,Guid epoch){lock(gate){if(!broadcasts.Remove(cookie,out var scope)||scope.Epoch!=epoch)return null;return scope.Event;}}
    public bool Broadcast(string? cookie,string method,string path,Guid epoch){lock(gate){if(cookie is not{Length:43}||!broadcasts.TryGetValue(cookie,out var scope)||scope.Expiry<=clock.GetUtcNow()||scope.Epoch!=epoch)return false;var root=$"/api/competitions/{scope.Event}/broadcast/";if(!path.StartsWith(root,StringComparison.Ordinal))return false;var tail=path[root.Length..];return method=="POST"&&tail=="control"||method=="GET"&&(tail=="view"||tail.StartsWith("view/",StringComparison.Ordinal)&&Guid.TryParseExact(tail[5..],"D",out _));}}
    public static bool Allowed(string? host,string? origin,string? fetchSite) =>
        (host=="127.0.0.1:5274"||host=="localhost:4200") &&
        (origin is null||origin=="http://localhost:4200"||origin=="http://127.0.0.1:5274") && fetchSite!="cross-site";
    public static bool AllowedDesktop(string? host,string? origin,string? fetchSite,string desktopOrigin,int apiPort){
        var expected=new Uri(desktopOrigin);if(expected.Scheme!="http"||expected.Host!="localhost"||expected.Port<1024||expected.AbsolutePath!="/"||!string.IsNullOrEmpty(expected.Query+expected.Fragment+expected.UserInfo))return false;
        return (host==expected.Authority||host=="127.0.0.1:"+apiPort)&&(origin is null||origin==desktopOrigin||origin=="http://127.0.0.1:"+apiPort)&&fetchSite!="cross-site";
    }
    public void Publish(string root,string? api=null)
    {
        if(!OperatingSystem.IsWindows())throw new PlatformNotSupportedException("Local credential ACL setup currently requires Windows.");
        PublishWindows(root,api);
    }
    [SupportedOSPlatform("windows")]
    private void PublishWindows(string root,string? api)
    {
        Directory.CreateDirectory(root);
        if((File.GetAttributes(root)&FileAttributes.ReparsePoint)!=0)throw new IOException("Refusing a reparse-point credential directory.");
        var acl=new DirectorySecurity();acl.SetAccessRuleProtection(true,false);
        acl.AddAccessRule(new FileSystemAccessRule(WindowsIdentity.GetCurrent().User!,FileSystemRights.FullControl,InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));
        new DirectoryInfo(root).SetAccessControl(acl);
        var path=Path.Combine(root,"access.json");
        if(File.Exists(path)){if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Refusing a reparse-point credential file.");File.Delete(path);}
        File.WriteAllText(path,JsonSerializer.Serialize(new {appSessionId=appId,automationToken=automation,processId=Environment.ProcessId,api}),new UTF8Encoding(false));
        publishedPath=path;
    }
    public void Dispose()
    {
        lock(gate){sessions.Clear();broadcasts.Clear();grant=null;}
        if(publishedPath is not null)try{using var json=JsonDocument.Parse(File.ReadAllText(publishedPath));if(json.RootElement.GetProperty("appSessionId").GetString()==appId)File.Delete(publishedPath);}catch(IOException){}catch(UnauthorizedAccessException){}
    }
}
