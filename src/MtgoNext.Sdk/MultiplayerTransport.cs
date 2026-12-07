using System.Net.Security;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Security.AccessControl;
using System.Security.Principal;

namespace MtgoNext.Sdk.Multiplayer;

public sealed class PlayerConnection
{
    public Uri Address {get;}public string Fingerprint {get;}public string PairingCode {get;}
    private PlayerConnection(Uri address,string fingerprint,string code){Address=address;Fingerprint=fingerprint;PairingCode=code;}
    public override string ToString()=>"[private player connection]";
    public static PlayerConnection Parse(string value){
        if(string.IsNullOrEmpty(value)||value.Length>2048||!value.StartsWith("mtgonext1.",StringComparison.Ordinal))throw new ArgumentException("Use a player connection code from the private service window.");
        try{var encoded=value[10..];using var doc=JsonDocument.Parse(Convert.FromBase64String(encoded.Replace('-','+').Replace('_','/').PadRight((encoded.Length+3)/4*4,'=')));var root=doc.RootElement;
            if(root.EnumerateObject().Count()!=3)throw new ArgumentException();var address=new Uri(root.GetProperty("address").GetString()!,UriKind.Absolute);var fingerprint=root.GetProperty("fingerprint").GetString()!;var code=root.GetProperty("code").GetString()!;
            if(address.Scheme!="https"||address.Host!="127.0.0.1"||address.AbsolutePath!="/"||address.Port<1024||!string.IsNullOrEmpty(address.UserInfo+address.Query+address.Fragment)||fingerprint.Length!=64||!fingerprint.All(Uri.IsHexDigit)||!Token(code))throw new ArgumentException();
            return new(address,fingerprint.ToLowerInvariant(),code);
        }catch(Exception e)when(e is FormatException or JsonException or ArgumentException or InvalidOperationException or KeyNotFoundException){throw new ArgumentException("Invalid player connection code. This prototype accepts only the pinned loopback TLS service.");}
    }
    public static string Encode(Uri address,string fingerprint,string code)=>"mtgonext1."+Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(new{address=address.AbsoluteUri,fingerprint,code})).TrimEnd('=').Replace('+','-').Replace('/','_');
    public static bool Token(string? value)=>value is {Length:43}&&value.All(c=>char.IsAsciiLetterOrDigit(c)||c is '-' or '_');
    public static HttpClient CreateClient(Uri address,string fingerprint){
        // Pin the service certificate while retaining hostname and validity checks. No trust-store changes or redirects.
        var handler=new HttpClientHandler{AllowAutoRedirect=false,SslProtocols=SslProtocols.Tls12|SslProtocols.Tls13};var expected=Convert.FromHexString(fingerprint);
        handler.ServerCertificateCustomValidationCallback=(_,cert,_,errors)=>cert is not null&&(errors&~SslPolicyErrors.RemoteCertificateChainErrors)==0&&cert.NotBefore.ToUniversalTime()<=DateTime.UtcNow&&cert.NotAfter.ToUniversalTime()>DateTime.UtcNow&&CryptographicOperations.FixedTimeEquals(expected,SHA256.HashData(cert.RawData));
        return new HttpClient(handler){BaseAddress=address,Timeout=Timeout.InfiniteTimeSpan};
    }
    public static string NewToken()=>Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+','-').Replace('/','_');
    public static string Digest(string value)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}

public static class PrivateMultiplayerFiles
{
    public static void Secure(string root){
        if(!OperatingSystem.IsWindows())throw new PlatformNotSupportedException("The controlled multiplayer package currently requires Windows.");
        Directory.CreateDirectory(root);NoLinks(root);var acl=new DirectorySecurity();acl.SetAccessRuleProtection(true,false);acl.AddAccessRule(new FileSystemAccessRule(WindowsIdentity.GetCurrent().User!,FileSystemRights.FullControl,InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));new DirectoryInfo(root).SetAccessControl(acl);
    }
    public static void NoLinks(string path){for(string? current=Path.GetFullPath(path);current is not null;current=Path.GetDirectoryName(current))if((File.Exists(current)||Directory.Exists(current))&&(File.GetAttributes(current)&FileAttributes.ReparsePoint)!=0)throw new IOException("Multiplayer private paths cannot contain links.");}
    public static void Write(string path,string value){NoLinks(path);var tmp=Path.Combine(Path.GetDirectoryName(path)!,"write-"+Guid.NewGuid().ToString("N")+".tmp");File.WriteAllText(tmp,value,new UTF8Encoding(false));File.Move(tmp,path,true);}
}
