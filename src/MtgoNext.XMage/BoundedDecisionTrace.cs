using System.Text.Json;
using System.Diagnostics;
using MtgoNext.Application;
namespace MtgoNext.XMage;

/// <summary>Optional metadata journal; four 8 MiB segments. Never accepts a game view or command payload.</summary>
public sealed class BoundedDecisionTrace(string? directory):IDecisionTrace
{
    private readonly object gate=new();
    private readonly string? path=directory is null?null:Path.Combine(directory,"api.ndjson");
    public bool Enabled=>path is not null;
    public long WriteErrors { get; private set; }
    public void Write(DecisionTraceEntry entry)
    {
        if(path is null)return;
        var observed=Stopwatch.GetTimestamp();
        if(!ValidWord(entry.Stage,true)||!ValidWord(entry.Status,false)||new[]{entry.SessionId,entry.GameId,entry.PlayerId,entry.DecisionId,entry.CommandId}.Any(id=>id is not null&&!Guid.TryParse(id,out _))){lock(gate)WriteErrors++;return;}
        lock(gate)try{
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            if(File.Exists(path)&&new FileInfo(path).Length>=8*1024*1024)for(var i=3;i>=1;i--){var from=i==1?path:path+"."+(i-1);if(File.Exists(from))File.Move(from,path+"."+i,true);}
            var row=JsonSerializer.SerializeToNode(entry,new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
            row["monotonicTicks"]=observed;row["monotonicFrequency"]=Stopwatch.Frequency;
            File.AppendAllText(path,row.ToJsonString()+"\n");
        }catch(IOException){WriteErrors++;}catch(UnauthorizedAccessException){WriteErrors++;}
    }
    private static bool ValidWord(string s,bool dot)=>s.Length is >0 and <=64&&s.All(c=>c is >= 'a' and <= 'z'||c=='_'||(dot&&c=='.'));
}
