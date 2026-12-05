using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.XMage;
using Xunit;

public sealed class DecisionTraceTests:IDisposable
{
    private readonly string directory=Path.Combine(Path.GetTempPath(),"mtgo-m27-trace-"+Guid.NewGuid());
    private static DecisionTraceEntry Entry()=>new(DateTimeOffset.UtcNow,"api.snapshot_received",Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),42,Guid.NewGuid().ToString(),"validated",2);
    [Fact]public void JournalContainsOnlyWhitelistedMetadataAndRejectsSecrets(){
        var writer=new BoundedDecisionTrace(directory);var entry=Entry();writer.Write(entry);
        using var json=JsonDocument.Parse(File.ReadAllText(Path.Combine(directory,"api.ndjson")));
        Assert.Equal(new[]{"at","stage","sessionId","gameId","playerId","decisionId","revision","commandId","status","count","monotonicTicks","monotonicFrequency"},json.RootElement.EnumerateObject().Select(p=>p.Name));
        Assert.True(json.RootElement.GetProperty("monotonicTicks").GetInt64()>0);Assert.True(json.RootElement.GetProperty("monotonicFrequency").GetInt64()>0);
        writer.Write(entry with{SessionId="PRIVATE_SESSION_SENTINEL"});
        writer.Write(entry with{Status="Untrusted prompt or token"});Assert.Equal(2,writer.WriteErrors);
        Assert.DoesNotContain("PRIVATE_SESSION_SENTINEL",File.ReadAllText(Path.Combine(directory,"api.ndjson")));
    }
    [Fact]public void RotationKeepsFourBoundedSegmentsAndTheNewestEvent(){
        Directory.CreateDirectory(directory);var path=Path.Combine(directory,"api.ndjson");
        for(var i=0;i<4;i++){using var f=File.Create(i==0?path:path+"."+i);f.SetLength(8*1024*1024);}
        var writer=new BoundedDecisionTrace(directory);var entry=Entry();writer.Write(entry);
        Assert.Equal(4,Directory.GetFiles(directory).Length);Assert.Equal(42,JsonDocument.Parse(File.ReadAllText(path)).RootElement.GetProperty("revision").GetInt64());
        Assert.All(Directory.GetFiles(directory),file=>Assert.True(new FileInfo(file).Length<=8*1024*1024));
    }
    [Fact]public void DisabledTracingCreatesNoFiles(){new BoundedDecisionTrace(null).Write(Entry());Assert.False(Directory.Exists(directory));}
    public void Dispose(){var root=Path.GetFullPath(Path.GetTempPath()).TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;var target=Path.GetFullPath(directory);if(!target.StartsWith(root,StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("Unexpected trace test path");if(Directory.Exists(target))Directory.Delete(target,true);}
}
