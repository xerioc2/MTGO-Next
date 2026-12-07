using System.Net.Security;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;
using System.Net.Sockets;

var address=new Uri(args[0]);var pin=args[1];using var authority=X509Certificate2.CreateFromPem(File.ReadAllText(args[2]));
HttpClient Client(string expected){var handler=new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false,SslProtocols=System.Security.Authentication.SslProtocols.Tls12|System.Security.Authentication.SslProtocols.Tls13};handler.ServerCertificateCustomValidationCallback=(_,cert,_,errors)=>{if(cert is null||(errors&(SslPolicyErrors.RemoteCertificateNameMismatch|SslPolicyErrors.RemoteCertificateNotAvailable))!=0||!CryptographicOperations.FixedTimeEquals(SHA256.HashData(cert.RawData),Convert.FromHexString(expected)))return false;using var chain=new X509Chain();chain.ChainPolicy.TrustMode=X509ChainTrustMode.CustomRootTrust;chain.ChainPolicy.CustomTrustStore.Add(authority);chain.ChainPolicy.RevocationMode=X509RevocationMode.NoCheck;return chain.Build(cert);};return new HttpClient(handler){BaseAddress=address,Timeout=TimeSpan.FromSeconds(8)};}
using var client=Client(pin);var health=await client.GetAsync("v1/health");health.EnsureSuccessStatusCode();
var missing=(int)(await client.GetAsync("v1/lobby")).StatusCode;var control=(int)(await client.GetAsync("control/status")).StatusCode;
using var wrong=Client(new string(pin[0]=='a'?'b':'a',64));var wrongPinRejected=false;try{await wrong.GetAsync("v1/health");}catch(HttpRequestException){wrongPinRejected=true;}
var nativeClosed=new List<int>();foreach(var port in new[]{17181,17182}){using var socket=new TcpClient();try{await socket.ConnectAsync(address.Host,port).WaitAsync(TimeSpan.FromSeconds(3));}catch(Exception){nativeClosed.Add(port);}}
if(missing!=401||control!=404||!wrongPinRejected||nativeClosed.Count!=2)throw new Exception("Unexpected LAN boundary result");
Console.WriteLine(JsonSerializer.Serialize(new{passed=true,environment=System.Runtime.InteropServices.RuntimeInformation.OSDescription,serverAddress=address.AbsoluteUri,health=(int)health.StatusCode,missingPlayerAuthorization=missing,remoteOperatorRoute=control,wrongPinRejected,nativePortsUnavailable=nativeClosed}));
