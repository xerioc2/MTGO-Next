using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;

namespace MtgoNext.Sdk.Multiplayer;

// Transport scope, never Magic rules. Public addresses, DNS and wildcard listeners
// remain deliberately unavailable in the private-LAN alpha.
public sealed record LanInterface(string Name,int Index,string Address,int PrefixLength)
{
    public bool Contains(IPAddress? peer)=>peer is not null&&LanPolicy.SameSubnet(IPAddress.Parse(Address),peer,PrefixLength);
}
public static class LanPolicy
{
    public static int Port(int value)=>value is >=1024 and <=65535&&value is not (4200 or 5274 or 5280 or 17181 or 17182)?value:throw new ArgumentException("Choose a port from 1024 to 65535, excluding the offline application and native engine ports.");
    public static bool Private(IPAddress ip){if(ip.AddressFamily!=AddressFamily.InterNetwork)return false;var b=ip.GetAddressBytes();return b[0]==10||b[0]==172&&b[1]>=16&&b[1]<=31||b[0]==192&&b[1]==168;}
    public static bool Endpoint(IPAddress ip)=>ip.Equals(IPAddress.Loopback)||Private(ip);
    public static bool SameSubnet(IPAddress address,IPAddress peer,int prefix){if(prefix<8||prefix>30||!Private(address)||!Private(peer))return false;var a=address.GetAddressBytes();var b=peer.GetAddressBytes();for(var i=0;i<4;i++){var bits=Math.Clamp(prefix-i*8,0,8);var mask=(byte)(255<<(8-bits));if((a[i]&mask)!=(b[i]&mask))return false;}return true;}
    public static LanInterface[] Interfaces()=>NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up&&n.NetworkInterfaceType is NetworkInterfaceType.Ethernet or NetworkInterfaceType.Wireless80211 or NetworkInterfaceType.GigabitEthernet).SelectMany(n=>n.GetIPProperties().UnicastAddresses.Where(a=>Private(a.Address)&&a.PrefixLength>=8&&a.PrefixLength<=30).Select(a=>new LanInterface(n.Name,n.GetIPProperties().GetIPv4Properties().Index,a.Address.ToString(),a.PrefixLength))).ToArray();
    public static LanInterface Select(string address)=>Interfaces().SingleOrDefault(i=>i.Address==address)??throw new ArgumentException("Select an active private IPv4 interface on this computer.");
    public static Uri Address(string value){if(!Uri.TryCreate(value,UriKind.Absolute,out var uri)||uri.Scheme!="https"||uri.AbsolutePath!="/"||uri.Port<1024||!string.IsNullOrEmpty(uri.UserInfo+uri.Query+uri.Fragment)||!IPAddress.TryParse(uri.Host,out var ip)||!Endpoint(ip))throw new ArgumentException("Use an HTTPS address with a private IPv4 address or 127.0.0.1 and an explicit service port.");return uri;}
}
