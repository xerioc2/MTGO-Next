using System.Diagnostics;
using System.Net.Sockets;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using MtgoNext.Desktop;

internal static partial class Program
{
    private static readonly List<Process> Children=[];
    private static readonly HttpClient Http=new(){Timeout=TimeSpan.FromSeconds(5)};
    private static readonly string[] RemovedEnvironment=["JAVA_TOOL_OPTIONS","_JAVA_OPTIONS","JDK_JAVA_OPTIONS","MTGONEXT_DECISION_TRACE_DIR","MTGONEXT_NATIVE_TRACE_DIR","MTGONEXT_NATIVE_TRACE_KEY","MTGONEXT_NATIVE_TRACE_ROLE","MTGONEXT_NATIVE_PLUGIN_CLASSES","MTGONEXT_TEST_DELAY_RESTORE_START"];
    private static string Data="",Assets="",Credential="";
    private static string Token="",Generation="";
    private static readonly string Filter="-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216";
    private static readonly byte[] Entropy=Encoding.UTF8.GetBytes("MTGO Next M2.6 native recovery");
    private static int Main(string[] args)
    {
        if(!OperatingSystem.IsWindows())return 2;
        if(args.Contains("--client-only"))return RunClientAsync(args).GetAwaiter().GetResult();
        using var mutex=new Mutex(false,"Local\\MTGONextXMageBridge");bool owned=false;
        // Windows mutex ownership is thread-affine. Hold it on this blocked entry thread.
        try{
            try{owned=mutex.WaitOne(0);}catch(AbandonedMutexException){owned=true;}
            if(!owned){Console.WriteLine("{\"type\":\"error\",\"message\":\"A local MTGO Next engine is already running. Close it before launching the portable client.\"}");return 1;}
            return RunAsync(args).GetAwaiter().GetResult();
        }finally{if(owned)mutex.ReleaseMutex();}
    }
    private static async Task<int> RunAsync(string[] args)
    {
        if(args.Contains("--shared-server"))return await RunSharedAsync(args);
        using var job=new OwnedProcessJob();
        byte[]? recovery=null;
        try{
            Assets=Absolute(Option(args,"--assets"));Data=Absolute(Option(args,"--data"));
            using var parent=Process.GetProcessById(int.Parse(Option(args,"--parent")));
            foreach(var port in new[]{5274,5280,17181,17182})if(await Listening(port))throw new IOException($"Local port {port} is already in use. No existing process was adopted or stopped.");
            Secure(Data);var privateRoot=Path.Combine(Data,"xmage-private");Secure(privateRoot);Credential=Path.Combine(privateRoot,"credentials.json");
            await VerifyBundle();var work=await PrepareEngine();
            var config=XDocument.Load(Path.Combine(work,"config","config.xml"));var server=config.Root?.Element("server");
            if((string?)server?.Attribute("serverAddress")!="127.0.0.1"||(string?)server?.Attribute("port")!="17181"||(string?)server?.Attribute("secondaryBindPort")!="17182")throw new IOException("Bundled engine configuration must remain local-only.");
            var java=Path.Combine(Assets,"java","bin","java.exe");var bridgeJar=Path.Combine(Assets,"bridge","mtgonext-bridge.jar");
            var common=new[]{"--add-opens=java.base/java.io=ALL-UNNAMED","-Djava.awt.headless=true","-Dfile.encoding=UTF-8",Filter,"-Dorg.apache.commons.collections.enableUnsafeSerialization=false","-Dh2.bindAddress=127.0.0.1"};
            var engine=Launch(job,java,work,common.Concat(new[]{"-Xmx1500m","-cp",bridgeJar+";"+Path.Combine(work,"lib","*"),"LocalServer"}),null,"engine");
            await WaitPort(17181,engine,TimeSpan.FromSeconds(120));
            recovery=RecoveryKey(privateRoot);var bridge=StartBridge(job,java,bridgeJar,work,common,recovery,false);
            await WaitPort(5280,bridge,TimeSpan.FromSeconds(50));
            var api=Launch(job,Path.Combine(Assets,"backend","MtgoNext.Host.exe"),Path.Combine(Assets,"backend"),["--AppDataRoot",Data,"--urls","http://127.0.0.1:5274"],null,"api");
            await WaitPort(5274,api,TimeSpan.FromSeconds(30));
            await WaitApiAccess(api);using(var initial=await NativeGet("match")){}
            Console.WriteLine(JsonSerializer.Serialize(new{type="ready",api="http://127.0.0.1:5274",bridgeSession=Generation,playerMode=true}));Console.Out.Flush();
            var stop=Task.Run(()=>{while(Console.ReadLine() is { } line)if(line=="stop")return;});
            var parentExit=parent.WaitForExitAsync();var attempts=0;
            while(!stop.IsCompleted&&!parentExit.IsCompleted){
                if(engine.HasExited)throw new IOException("The local rules engine stopped. The match cannot be restored from UI snapshots.");
                if(api.HasExited)throw new IOException("The local application backend stopped. Restart the desktop client to pair a fresh session.");
                if(bridge.HasExited){
                    RemoveCredential();if(++attempts>3||!File.Exists(Path.Combine(privateRoot,"recovery.enc")))throw new IOException("The gameplay bridge stopped and no owned recovery is available. No action was replayed.");
                    bridge=StartBridge(job,java,bridgeJar,work,common,recovery,true);await WaitPort(5280,bridge,TimeSpan.FromSeconds(50));
                    Console.WriteLine("{\"type\":\"bridgeRestoring\",\"automaticGameplayReplays\":0}");Console.Out.Flush();
                }
                await Task.Delay(200);
            }
            await ShutdownBridge();return 0;
        }catch(Exception error){
            // Messages here are our fixed launch diagnostics, never remote payloads or native tokens.
            var message=error is IOException?error.Message:"The portable client could not start its owned local services. Restart MTGO Next or extract a fresh copy.";
            Console.WriteLine(JsonSerializer.Serialize(new{type="error",message}));Console.Out.Flush();return 1;
        }finally{
            await ShutdownBridge();job.Dispose();
            foreach(var child in Children){try{if(!child.HasExited)await child.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(3));}catch(TimeoutException){}finally{child.Dispose();}}
            for(var attempt=0;attempt<20;attempt++){
                RemoveCredential();if(string.IsNullOrEmpty(Credential)||!File.Exists(Credential))break;
                using(var current=JsonDocument.Parse(await File.ReadAllTextAsync(Credential)))if(current.RootElement.GetProperty("sessionId").GetString()!=Generation)break;
                await Task.Delay(50);
            }
            if(recovery is not null)CryptographicOperations.ZeroMemory(recovery);
        }
    }
    private static string Option(string[] args,string name){var i=Array.IndexOf(args,name);return i>=0&&i+1<args.Length?args[i+1]:throw new ArgumentException("Missing launcher option");}
    private static string Absolute(string path){if(!Path.IsPathFullyQualified(path))throw new ArgumentException("An absolute application path is required");var p=Path.TrimEndingDirectorySeparator(Path.GetFullPath(path));if(p==Path.GetPathRoot(p))throw new ArgumentException("Invalid application path");return p;}
    private static void Secure(string path){
        Directory.CreateDirectory(path);if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Application data must be an owned directory, not a link.");
        var acl=new DirectorySecurity();acl.SetAccessRuleProtection(true,false);acl.AddAccessRule(new FileSystemAccessRule(WindowsIdentity.GetCurrent().User!,FileSystemRights.FullControl,InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));new DirectoryInfo(path).SetAccessControl(acl);
    }
    private static void WritePrivate(string path,string text){if(File.Exists(path)){if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Credential links are not allowed.");File.Delete(path);}File.WriteAllText(path,text,new UTF8Encoding(false));}
    private static byte[] RecoveryKey(string root){
        var path=Path.Combine(root,"recovery-key.bin");if(File.Exists(path)&&(File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Recovery links are not allowed.");
        if(!File.Exists(path)){var key=RandomNumberGenerator.GetBytes(32);try{File.WriteAllBytes(path,ProtectedData.Protect(key,Entropy,DataProtectionScope.CurrentUser));}finally{CryptographicOperations.ZeroMemory(key);}}
        // A new rules-engine process cannot resume a previous engine's tables. Keep encrypted metadata for diagnosis.
        var stale=Path.Combine(root,"recovery.enc");if(File.Exists(stale)){if((File.GetAttributes(stale)&FileAttributes.ReparsePoint)!=0)throw new IOException("Recovery links are not allowed.");File.Move(stale,Path.Combine(root,"previous-engine-recovery.enc"),true);}
        return ProtectedData.Unprotect(File.ReadAllBytes(path),Entropy,DataProtectionScope.CurrentUser);
    }
    private static Process StartBridge(OwnedProcessJob job,string java,string jar,string work,string[] common,byte[] recovery,bool restore){
        Token=Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+','-').Replace('/','_');Generation=Guid.NewGuid().ToString();
        WritePrivate(Credential,JsonSerializer.Serialize(new{token=Token,sessionId=Generation}));
        var env=new Dictionary<string,string>{["MTGONEXT_BRIDGE_TOKEN"]=Token,["MTGONEXT_BRIDGE_SESSION"]=Generation,["MTGONEXT_BRIDGE_SCENARIO"]="play",["MTGONEXT_PLAYER_MODE"]="1",["MTGONEXT_TEST_CONTROL"]="0",["MTGONEXT_MANAGED_RECOVERY"]="1",["MTGONEXT_RECOVERY_KEY"]=Convert.ToBase64String(recovery),["MTGONEXT_RECOVERY_OWNER"]=WindowsIdentity.GetCurrent().User!.Value,["MTGONEXT_RECOVERY_PATH"]=Path.Combine(Path.GetDirectoryName(Credential)!,"recovery.enc"),["MTGONEXT_RECOVERY_MODE"]=restore?"restore":"fresh"};
        return Launch(job,java,work,common.Concat(new[]{"-Dsun.net.httpserver.maxReqTime=10","-Dsun.net.httpserver.maxRspTime=30","-Djdk.httpserver.maxConnections=32","-cp",jar+";"+Path.Combine(work,"lib","*"),"HeadlessBridge"}),env,"bridge");
    }
    private static Process Launch(OwnedProcessJob job,string executable,string working,IEnumerable<string> args,Dictionary<string,string>? env,string role){
        var info=new ProcessStartInfo(executable){WorkingDirectory=working,UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
        foreach(var arg in args)info.ArgumentList.Add(arg);foreach(var key in RemovedEnvironment)info.Environment.Remove(key);if(env is not null)foreach(var entry in env)info.Environment[entry.Key]=entry.Value;
        var process=Process.Start(info)??throw new IOException("Unable to start a bundled runtime.");job.Assign(process);Children.Add(process);
        // Upstream output can contain native session secrets. Never forward it into UI/logs.
        process.OutputDataReceived+=(_,_)=>{};process.ErrorDataReceived+=(_,_)=>{};process.BeginOutputReadLine();process.BeginErrorReadLine();
        return process;
    }
    private static async Task<bool> Listening(int port){using var tcp=new TcpClient();try{await tcp.ConnectAsync("127.0.0.1",port).WaitAsync(TimeSpan.FromMilliseconds(300));return true;}catch(Exception e)when(e is SocketException or TimeoutException){return false;}}
    private static async Task WaitPort(int port,Process child,TimeSpan timeout){var end=Stopwatch.StartNew();while(!await Listening(port)){if(child.HasExited||end.Elapsed>timeout)throw new IOException($"Bundled local service on port {port} did not become ready. No existing process was adopted.");await Task.Delay(150);}}
    private static async Task WaitApiAccess(Process api){var end=Stopwatch.StartNew();while(!File.Exists(Path.Combine(Data,"app-private","access.json"))){if(api.HasExited||end.Elapsed>TimeSpan.FromSeconds(15))throw new IOException("Local desktop pairing did not become ready.");await Task.Delay(100);}}
    private static async Task<JsonDocument> NativeGet(string path){using var request=new HttpRequestMessage(HttpMethod.Get,"http://127.0.0.1:5280/"+path);request.Headers.Authorization=new("Bearer",Token);using var response=await Http.SendAsync(request);response.EnsureSuccessStatusCode();return JsonDocument.Parse(await response.Content.ReadAsStringAsync());}
    private static async Task ShutdownBridge(){if(string.IsNullOrEmpty(Token))return;try{using var request=new HttpRequestMessage(HttpMethod.Post,"http://127.0.0.1:5280/shutdown"){Content=new StringContent("{}",Encoding.UTF8,"application/json")};request.Headers.Authorization=new("Bearer",Token);using var response=await Http.SendAsync(request);await Task.Delay(500);}catch(HttpRequestException){}catch(TaskCanceledException){}Token="";}
    private static void RemoveCredential(){if(!string.IsNullOrEmpty(Credential)&&File.Exists(Credential)){try{using var json=JsonDocument.Parse(File.ReadAllText(Credential));if(json.RootElement.GetProperty("sessionId").GetString()==Generation)File.Delete(Credential);}catch(IOException){}catch(JsonException){}}}
    private static async Task VerifyBundle(){
        using var manifest=JsonDocument.Parse(await File.ReadAllTextAsync(Path.Combine(Assets,"manifest.json")));
        foreach(var entry in manifest.RootElement.GetProperty("files").EnumerateObject()){
            var file=Path.GetFullPath(Path.Combine(Assets,entry.Name));if(!file.StartsWith(Assets+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("Invalid bundle manifest path.");
            using var stream=File.OpenRead(file);var hash=Convert.ToHexString(await SHA256.HashDataAsync(stream)).ToLowerInvariant();if(hash!=entry.Value.GetString())throw new IOException("A bundled runtime is incomplete or changed. Extract a fresh copy of MTGO Next.");
        }
    }
    private static async Task<string> PrepareEngine(){
        var root=Path.Combine(Data,"engine","1.4.63-V2");var source=Path.Combine(Assets,"engine","server");
        NoLinks(root);
        NativeCacheMigration.RequireSafeInitialCopy(root);
        if(!File.Exists(Path.Combine(root,".ready"))){
            Directory.CreateDirectory(root);foreach(var file in Directory.EnumerateFiles(source,"*",SearchOption.AllDirectories)){
                var target=Path.Combine(root,Path.GetRelativePath(source,file));NoLinks(target);Directory.CreateDirectory(Path.GetDirectoryName(target)!);await using var input=File.OpenRead(file);await using var output=File.Create(target);await input.CopyToAsync(output);
            }await File.WriteAllTextAsync(Path.Combine(root,".ready"),"Pinned runtime copied; user data remains separate from the portable bundle.");
        }
        // The writable engine cache may hold databases, but executable jars/config stay pinned.
        var expected=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach(var file in Directory.EnumerateFiles(source,"*",SearchOption.AllDirectories)){
            var relative=Path.GetRelativePath(source,file);expected.Add(relative);var cached=Path.Combine(root,relative);NoLinks(cached);
            using var original=File.OpenRead(file);using var copy=File.OpenRead(cached);
            var sourceHash=await SHA256.HashDataAsync(original);var cachedHash=await SHA256.HashDataAsync(copy);
            if(!CryptographicOperations.FixedTimeEquals(sourceHash,cachedHash))throw new IOException("The cached engine runtime changed. Restore the pinned local runtime before launching.");
        }
        var refreshed=await NativeCacheMigration.RefreshAsync(root,Path.Combine(Data,"engine-backups"),expected);
        if(refreshed is not null){
            var notice=Path.Combine(Data,"native-cache-refresh.json");NoLinks(notice);
            await File.WriteAllTextAsync(notice,JsonSerializer.Serialize(new{version=1,at=refreshed.At,count=refreshed.Files.Count,backupDirectory=refreshed.BackupDirectory,files=refreshed.Files}));
            Console.WriteLine(JsonSerializer.Serialize(new{type="cacheRefreshed",count=refreshed.Files.Count,message="Obsolete application-managed configuration was backed up. Decks, accounts, credentials and native databases were preserved."}));Console.Out.Flush();
        }
        return root;
    }
    private static void NoLinks(string path){
        for(string? current=path;current is not null;current=Path.GetDirectoryName(current))if((File.Exists(current)||Directory.Exists(current))&&(File.GetAttributes(current)&FileAttributes.ReparsePoint)!=0)throw new IOException("Application runtime paths cannot contain links.");
    }
}
