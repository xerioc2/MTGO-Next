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
            if(root.EnumerateObject().Count()!=3)throw new ArgumentException();var address=LanPolicy.Address(root.GetProperty("address").GetString()!);var fingerprint=root.GetProperty("fingerprint").GetString()!;var code=root.GetProperty("code").GetString()!;
            if(fingerprint.Length!=64||!fingerprint.All(Uri.IsHexDigit)||!Token(code))throw new ArgumentException();
            return new(address,fingerprint.ToLowerInvariant(),code);
        }catch(Exception e)when(e is FormatException or JsonException or ArgumentException or InvalidOperationException or KeyNotFoundException){throw new ArgumentException("Invalid player code. Use the host's private-LAN or local HTTPS connection code.");}
    }
    public static string Encode(Uri address,string fingerprint,string code)=>"mtgonext1."+Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(new{address=address.AbsoluteUri,fingerprint,code})).TrimEnd('=').Replace('+','-').Replace('/','_');
    public static bool Token(string? value)=>value is {Length:43}&&value.All(c=>char.IsAsciiLetterOrDigit(c)||c is '-' or '_');
    public static string? CertificateError(X509Certificate2? cert,SslPolicyErrors errors,ReadOnlySpan<byte> expected,DateTime utcNow){
        if(cert is null)return "certificate_missing";
        if((errors&SslPolicyErrors.RemoteCertificateNameMismatch)!=0)return "certificate_name_mismatch";
        if(cert.NotBefore.ToUniversalTime()>utcNow)return "certificate_not_yet_valid";
        if(cert.NotAfter.ToUniversalTime()<=utcNow)return "certificate_expired";
        if(!CryptographicOperations.FixedTimeEquals(expected,SHA256.HashData(cert.RawData)))return "certificate_pin_mismatch";
        return (errors&~SslPolicyErrors.RemoteCertificateChainErrors)==0?null:"certificate_policy";
    }
    public static HttpClient CreateClient(Uri address,string fingerprint,Action<string>? rejected=null){
        // Pin the service certificate while retaining hostname and validity checks. No trust-store changes or redirects.
        var handler=new HttpClientHandler{AllowAutoRedirect=false,UseProxy=false,SslProtocols=SslProtocols.Tls12|SslProtocols.Tls13};var expected=Convert.FromHexString(fingerprint);
        handler.ServerCertificateCustomValidationCallback=(_,cert,_,errors)=>{var error=CertificateError(cert,errors,expected,DateTime.UtcNow);if(error is not null)rejected?.Invoke(error);return error is null;};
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
