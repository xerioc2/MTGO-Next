using System.Diagnostics;
using System.Text.Json;
using System.Xml.Linq;

internal static partial class Program
{
    private static async Task<int> RunClientAsync(string[] args){
        using var job=new OwnedProcessJob();
        try{
            Assets=Absolute(Option(args,"--assets"));Data=Absolute(Option(args,"--data"));Secure(Data);var origin=new Uri(Option(args,"--origin"));if(origin.Scheme!="http"||origin.Host!="localhost"||origin.Port<1024||origin.AbsolutePath!="/"||!string.IsNullOrEmpty(origin.Query+origin.Fragment+origin.UserInfo))throw new IOException("Invalid owned desktop origin");
            using var parent=Process.GetProcessById(int.Parse(Option(args,"--parent")));await VerifyBundle();
            var api=Launch(job,Path.Combine(Assets,"backend","MtgoNext.Host.exe"),Path.Combine(Assets,"backend"),["--AppDataRoot",Data,"--RemoteClient","true","--DesktopOrigin",origin.GetLeftPart(UriPartial.Authority),"--urls","http://127.0.0.1:0"],new(){["ASPNETCORE_ENVIRONMENT"]="Production"},"api");
            string? address=null;var timer=Stopwatch.StartNew();while(address is null){if(api.HasExited||timer.Elapsed>TimeSpan.FromSeconds(40))throw new IOException("The independent desktop backend did not become ready");try{using var access=JsonDocument.Parse(await File.ReadAllTextAsync(Path.Combine(Data,"app-private","access.json")));if(access.RootElement.GetProperty("processId").GetInt32()==api.Id)address=access.RootElement.GetProperty("api").GetString();}catch(IOException){}catch(JsonException){}catch(KeyNotFoundException){}await Task.Delay(100);}
            var endpoint=new Uri(address);if(endpoint.Scheme!="http"||endpoint.Host!="127.0.0.1"||endpoint.Port<1024)throw new IOException("Invalid owned desktop API address");
            Console.WriteLine(JsonSerializer.Serialize(new{type="ready",api=address,playerMode=true,multiplayerClient=true}));Console.Out.Flush();
            var stop=Task.Run(()=>{while(Console.ReadLine() is { } line)if(line=="stop")return;});await Task.WhenAny(stop,parent.WaitForExitAsync(),api.WaitForExitAsync());return api.HasExited?1:0;
        }catch(Exception e){Console.WriteLine(JsonSerializer.Serialize(new{type="error",message=e is IOException?e.Message:"The independent desktop service could not start"}));return 1;}
        finally{job.Dispose();foreach(var child in Children)child.Dispose();}
    }
    private static async Task<int> RunSharedAsync(string[] args){
        using var job=new OwnedProcessJob();
        try{
            Assets=Absolute(Option(args,"--assets"));Data=Absolute(Option(args,"--data"));Secure(Data);using var parent=Process.GetProcessById(int.Parse(Option(args,"--parent")));
            var lanAt=Array.IndexOf(args,"--lan-address");var portAt=Array.IndexOf(args,"--lan-port");var lanPort=MtgoNext.Sdk.Multiplayer.LanPolicy.Port(portAt<0?5443:int.Parse(args[portAt+1]));string[] lanArguments=lanAt<0?[]:["--lan-address",MtgoNext.Sdk.Multiplayer.LanPolicy.Select(args[lanAt+1]).Address,"--lan-port",lanPort.ToString(System.Globalization.CultureInfo.InvariantCulture)];
            foreach(var port in new[]{17181,17182,5443})if(await Listening(port))throw new IOException($"Local service port {port} is already in use. Close the offline engine or other private service first.");
            await VerifyBundle();var work=await PrepareEngine();var config=XDocument.Load(Path.Combine(work,"config","config.xml"));var server=config.Root?.Element("server");if((string?)server?.Attribute("serverAddress")!="127.0.0.1"||(string?)server?.Attribute("port")!="17181"||(string?)server?.Attribute("secondaryBindPort")!="17182")throw new IOException("The native service must remain loopback-only");
            var run=Path.Combine(Data,"run-"+Guid.NewGuid().ToString("N"));Secure(run);var certificates=Path.Combine(Data,"server-private");Secure(certificates);
            var java=Path.Combine(Assets,"java","bin","java.exe");var jar=Path.Combine(Assets,"bridge","mtgonext-bridge.jar");
            var engine=Launch(job,java,work,["--add-opens=java.base/java.io=ALL-UNNAMED","-Djava.awt.headless=true","-Dfile.encoding=UTF-8",Filter,"-Dorg.apache.commons.collections.enableUnsafeSerialization=false","-Dh2.bindAddress=127.0.0.1","-Xmx1500m","-cp",jar+";"+Path.Combine(work,"lib","*"),"LocalServer"],null,"engine");await WaitPort(17181,engine,TimeSpan.FromSeconds(120));
            Process StartGateway()=>Launch(job,Path.Combine(Assets,"gateway","MtgoNext.Multiplayer.Server.exe"),Path.Combine(Assets,"gateway"),["--assets",Assets,"--data",run,"--persistent-root",Path.Combine(Data,"accounts-private"),"--certificate-root",certificates,..lanArguments],new(){["ASPNETCORE_ENVIRONMENT"]="Production"},"gateway");
            var gateway=StartGateway();await WaitPort(5443,gateway,TimeSpan.FromSeconds(40));var ready=Stopwatch.StartNew();while(!File.Exists(Path.Combine(run,"control.json"))){if(gateway.HasExited||ready.Elapsed>TimeSpan.FromSeconds(15))throw new IOException("Private TLS service pairing did not become ready");await Task.Delay(100);}
            Console.WriteLine(JsonSerializer.Serialize(new{type="ready",runDirectory=run,controlledLoopback=true,playerMode=true}));Console.Out.Flush();var stop=Task.Run(()=>{while(Console.ReadLine() is { } line)if(line=="stop")return;});var parentExit=parent.WaitForExitAsync();var attempts=0;
            while(!stop.IsCompleted&&!parentExit.IsCompleted){if(engine.HasExited)throw new IOException("The authoritative engine stopped. Active matches were lost; snapshots cannot reconstruct them.");if(gateway.HasExited){if(++attempts>3)throw new IOException("The private gateway repeatedly stopped. Native games were not replayed.");gateway=StartGateway();await WaitPort(5443,gateway,TimeSpan.FromSeconds(40));Console.WriteLine("{\"type\":\"gatewayRestored\",\"gameplayReplays\":0}");Console.Out.Flush();}await Task.Delay(200);}
            return 0;
        }catch(Exception e){Console.WriteLine(JsonSerializer.Serialize(new{type="error",message=e is IOException?e.Message:"The shared private service could not start"}));Console.Out.Flush();return 1;}
        finally{job.Dispose();foreach(var child in Children)child.Dispose();}
    }
}
