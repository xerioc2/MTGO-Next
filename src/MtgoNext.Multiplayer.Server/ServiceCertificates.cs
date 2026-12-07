using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

public static class ServiceCertificates
{
    public static (X509Certificate2 Leaf,string AuthorityPem) Load(string root,IPAddress? lan=null){
        if(lan is not null&&!LanPolicy.Private(lan))throw new ArgumentException("Only a private IPv4 certificate address is permitted.");
        PrivateMultiplayerFiles.Secure(root);var passwordFile=Path.Combine(root,"certificate-password");PrivateMultiplayerFiles.NoLinks(passwordFile);if(!File.Exists(passwordFile))PrivateMultiplayerFiles.Write(passwordFile,PlayerConnection.NewToken());var password=File.ReadAllText(passwordFile);
        var authorityFile=Path.Combine(root,"authority.pfx");var leafFile=Path.Combine(root,lan is null?"service.pfx":"service-"+lan.ToString().Replace('.','-')+".pfx");PrivateMultiplayerFiles.NoLinks(authorityFile);PrivateMultiplayerFiles.NoLinks(leafFile);
        if(!File.Exists(authorityFile)){
            using var key=ECDsa.Create(ECCurve.NamedCurves.nistP256);var request=new CertificateRequest("CN=MTGO Next private service authority",key,HashAlgorithmName.SHA256);request.CertificateExtensions.Add(new X509BasicConstraintsExtension(true,true,0,true));request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.KeyCertSign|X509KeyUsageFlags.CrlSign,true));using var certificate=request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5),DateTimeOffset.UtcNow.AddYears(1));WritePfx(authorityFile,certificate,password);
        }
        using var authority=X509CertificateLoader.LoadPkcs12FromFile(authorityFile,password,X509KeyStorageFlags.UserKeySet);
        if(authority.NotAfter.ToUniversalTime()<=DateTime.UtcNow)throw new InvalidOperationException("The private service authority expired and requires explicit renewal");
        X509Certificate2? leaf=File.Exists(leafFile)?X509CertificateLoader.LoadPkcs12FromFile(leafFile,password,X509KeyStorageFlags.UserKeySet):null;
        if(leaf is null||leaf.Issuer!=authority.Subject||leaf.NotAfter.ToUniversalTime()<=DateTime.UtcNow){
            leaf?.Dispose();using var key=ECDsa.Create(ECCurve.NamedCurves.nistP256);var request=new CertificateRequest("CN=MTGO Next controlled service",key,HashAlgorithmName.SHA256);request.CertificateExtensions.Add(new X509BasicConstraintsExtension(false,false,0,true));request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature,true));request.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension(new OidCollection{new("1.3.6.1.5.5.7.3.1")},true));var names=new SubjectAlternativeNameBuilder();names.AddIpAddress(IPAddress.Loopback);if(lan is not null)names.AddIpAddress(lan);request.CertificateExtensions.Add(names.Build());
            var until=DateTimeOffset.UtcNow.AddDays(30);if(until>authority.NotAfter.ToUniversalTime())until=authority.NotAfter.ToUniversalTime();using var issued=request.Create(authority,DateTimeOffset.UtcNow.AddMinutes(-5),until,RandomNumberGenerator.GetBytes(16));using var withKey=issued.CopyWithPrivateKey(key);WritePfx(leafFile,withKey,password);leaf=X509CertificateLoader.LoadPkcs12FromFile(leafFile,password,X509KeyStorageFlags.UserKeySet);
        }
        return(leaf,authority.ExportCertificatePem());
    }
    private static void WritePfx(string file,X509Certificate2 certificate,string password){var temporary=Path.Combine(Path.GetDirectoryName(file)!,"certificate-"+Guid.NewGuid().ToString("N")+".tmp");File.WriteAllBytes(temporary,certificate.Export(X509ContentType.Pfx,password));File.Move(temporary,file,true);}
}
