using System.Diagnostics;
using MtgoNext.Desktop;
using Xunit;

namespace MtgoNext.Tests;

public sealed class NativeCacheMigrationTests:IDisposable
{
    private readonly string root=Path.Combine(Path.GetTempPath(),"MTGONext-cache-test-"+Guid.NewGuid().ToString("N"));
    private string Cache=>Path.Combine(root,"engine");
    private string Backups=>Path.Combine(root,"backups");
    private readonly HashSet<string> expected=new(StringComparer.OrdinalIgnoreCase){"lib/pinned.jar","config/config.xml"};
    public NativeCacheMigrationTests(){Directory.CreateDirectory(Path.Combine(Cache,"config"));Directory.CreateDirectory(Path.Combine(Cache,"lib"));File.WriteAllText(Path.Combine(Cache,".ready"),"test initialized cache");File.WriteAllText(Path.Combine(Cache,"lib","pinned.jar"),"pinned runtime fixture");File.WriteAllText(Path.Combine(Cache,"config","config.xml"),"loopback-only fixture");}
    private void Legacy(){foreach(var file in Directory.GetFiles(Path.Combine(AppContext.BaseDirectory,"Fixtures","LegacyCache"),"*.fixture"))File.Copy(file,Path.Combine(Cache,"config",Path.GetFileNameWithoutExtension(file)));}
    private Task<CacheRefreshNotice?> Refresh()=>NativeCacheMigration.RefreshAsync(Cache,Backups,expected);
    [Fact]public async Task RetiresOnlyFourExactHistoricalFilesWithVerifiedReversibleBackups(){
        Legacy();Directory.CreateDirectory(Path.Combine(Cache,"db"));var database=Path.Combine(Cache,"db","cards.h2.mv.db");var library=Path.Combine(root,"library.sqlite");File.WriteAllText(database,"native data sentinel");File.WriteAllText(library,"user data sentinel");
        var before=Directory.GetFiles(Path.Combine(Cache,"config")).ToDictionary(file=>Path.GetFileName(file)!,File.ReadAllBytes);
        var notice=await Refresh();Assert.NotNull(notice);Assert.Equal(4,notice.Files.Count);Assert.True(File.Exists(Path.Combine(notice.BackupDirectory,"inventory.json")));
        foreach(var entry in notice.Files){Assert.False(File.Exists(Path.Combine(Cache,entry.RelativePath)));Assert.Equal(before[Path.GetFileName(entry.RelativePath)],File.ReadAllBytes(Path.Combine(notice.BackupDirectory,entry.RelativePath)));}
        Assert.Equal("native data sentinel",File.ReadAllText(database));Assert.Equal("user data sentinel",File.ReadAllText(library));Assert.Equal("pinned runtime fixture",File.ReadAllText(Path.Combine(Cache,"lib","pinned.jar")));
    }
    [Fact]public async Task IsIdempotentAndPreservesTheFirstBackup(){Legacy();var first=await Refresh();Assert.Null(await Refresh());Assert.Single(Directory.GetDirectories(Backups));Assert.NotNull(first);Assert.Equal(4,Directory.GetFiles(Path.Combine(first.BackupDirectory,"config")).Length);}
    [Fact]public async Task UnknownExtraBlocksTheWholeRefreshBeforeAnyMove(){Legacy();File.WriteAllText(Path.Combine(Cache,"config","unknown.xml"),"unknown");await Assert.ThrowsAsync<IOException>(()=>Refresh());Assert.False(Directory.Exists(Backups));Assert.True(File.Exists(Path.Combine(Cache,"config","security.policy")));}
    [Fact]public async Task ChangedKnownContentFailsClosedWithoutDeletingIt(){Legacy();var file=Path.Combine(Cache,"config","security.policy");File.AppendAllText(file,"changed");await Assert.ThrowsAsync<IOException>(()=>Refresh());Assert.EndsWith("changed",File.ReadAllText(file));Assert.False(Directory.Exists(Backups));}
    [Fact]public async Task SameLengthModifiedKnownContentAlsoFailsClosed(){Legacy();var file=Path.Combine(Cache,"config","readme.txt");var bytes=File.ReadAllBytes(file);bytes[0]^=1;File.WriteAllBytes(file,bytes);await Assert.ThrowsAsync<IOException>(()=>Refresh());Assert.Equal(bytes,File.ReadAllBytes(file));Assert.False(Directory.Exists(Backups));}
    [Fact]public async Task NamesOutsideTheExactConfigLocationsAreNotRecognized(){Directory.CreateDirectory(Path.Combine(Cache,"plugins"));File.Copy(Path.Combine(AppContext.BaseDirectory,"Fixtures","LegacyCache","readme.txt.fixture"),Path.Combine(Cache,"plugins","readme.txt"));await Assert.ThrowsAsync<IOException>(()=>Refresh());Assert.False(Directory.Exists(Backups));}
    [Fact]public async Task CurrentBundleEntriesAreNeverRetired(){Legacy();expected.Add("config/security.policy");var notice=await Refresh();Assert.Equal(3,notice!.Files.Count);Assert.True(File.Exists(Path.Combine(Cache,"config","security.policy")));}
    [Fact]public async Task UninitializedAndNestedBackupLocationsAreRejected(){File.Delete(Path.Combine(Cache,".ready"));await Assert.ThrowsAsync<IOException>(()=>Refresh());File.WriteAllText(Path.Combine(Cache,".ready"),"ready");await Assert.ThrowsAsync<IOException>(()=>NativeCacheMigration.RefreshAsync(Cache,Path.Combine(Cache,"backup"),expected));Assert.False(Directory.Exists(Backups));}
    [Fact]public void InterruptedInitialCopyCannotOverwriteExistingFilesOrDatabases(){File.Delete(Path.Combine(Cache,".ready"));Directory.CreateDirectory(Path.Combine(Cache,"db"));var database=Path.Combine(Cache,"db","native.mv.db");File.WriteAllText(database,"preserve native data");Assert.Throws<IOException>(()=>NativeCacheMigration.RequireSafeInitialCopy(Cache));Assert.Equal("preserve native data",File.ReadAllText(database));var fresh=Path.Combine(root,"fresh");NativeCacheMigration.RequireSafeInitialCopy(fresh);Directory.CreateDirectory(fresh);NativeCacheMigration.RequireSafeInitialCopy(fresh);}
    [Fact]public async Task DirectoryLinksAreRejectedBeforeTraversalOrMutation(){
        Legacy();var target=Path.Combine(root,"unrelated");var link=Path.Combine(Cache,"config","link");Directory.CreateDirectory(target);File.WriteAllText(Path.Combine(target,"sentinel.txt"),"preserve");
        if(OperatingSystem.IsWindows()){
            var start=new ProcessStartInfo("cmd.exe"){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};foreach(var arg in new[]{"/c","mklink","/J",link,target})start.ArgumentList.Add(arg);using var process=Process.Start(start)!;await process.WaitForExitAsync();Assert.Equal(0,process.ExitCode);
        }else Directory.CreateSymbolicLink(link,target);
        try{await Assert.ThrowsAsync<IOException>(()=>Refresh());Assert.Equal("preserve",File.ReadAllText(Path.Combine(target,"sentinel.txt")));Assert.False(Directory.Exists(Backups));}finally{Directory.Delete(link);}
    }
    public void Dispose(){var full=Path.GetFullPath(root);if(full.StartsWith(Path.Combine(Path.GetTempPath(),"MTGONext-cache-test-"),StringComparison.OrdinalIgnoreCase)&&Directory.Exists(full))Directory.Delete(full,true);}
}
