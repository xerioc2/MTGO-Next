using System.Security.Cryptography;
using System.Text.Json;

namespace MtgoNext.Desktop;

public record CacheRefreshFile(string RelativePath,long Bytes,string Sha256);
public record CacheRefreshNotice(DateTimeOffset At,string BackupDirectory,IReadOnlyList<CacheRefreshFile> Files);

// Only exact historical application-managed files may retire. Changed pinned
// files, unknown extras, native databases and user records are never repaired.
public static class NativeCacheMigration
{
    public static void RequireSafeInitialCopy(string cache){NoLinks(cache);NoLinks(Path.Combine(cache,".ready"));if(Directory.Exists(cache)&&!File.Exists(Path.Combine(cache,".ready"))&&Directory.EnumerateFileSystemEntries(cache).Any())throw new IOException("The native cache was not fully initialized. Existing files were preserved; automatic replacement is unavailable.");}
    private static readonly Dictionary<string,(long Bytes,string Sha256)> Obsolete = new(StringComparer.OrdinalIgnoreCase) {
        ["config/init.example.txt"]=(1715,"bce66cc1c5156ea1d726d39e9e0847b1b686e34a29d7521a43657daef7b03b2a"),
        ["config/log4j.properties"]=(1676,"74cd3b8a023c9c1111113ef6808e95949bae5f021461beabd7ac388849808a75"),
        ["config/readme.txt"]=(238,"b1353c68e52fb526855a4059125df82e6534eff26c7d011afbbecb0d02eda720"),
        ["config/security.policy"]=(56,"a199491e46f2e98d5c8ef7cb535522fe3753a93c96363c353842d51597c755d3")
    };
    public static async Task<CacheRefreshNotice?> RefreshAsync(string cache,string backupRoot,IReadOnlySet<string> expected)
    {
        cache=Path.TrimEndingDirectorySeparator(Path.GetFullPath(cache));backupRoot=Path.TrimEndingDirectorySeparator(Path.GetFullPath(backupRoot));
        if(cache==Path.GetPathRoot(cache)||backupRoot==Path.GetPathRoot(backupRoot)||
            backupRoot.Equals(cache,StringComparison.OrdinalIgnoreCase)||backupRoot.StartsWith(cache+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||
            cache.StartsWith(backupRoot+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("Invalid native cache backup location.");
        NoLinks(cache);NoLinks(backupRoot);NoLinks(Path.Combine(cache,".ready"));
        if(!File.Exists(Path.Combine(cache,".ready")))throw new IOException("The native cache is not initialized; no obsolete configuration was changed.");
        var pinned=expected.Select(Normalize).ToHashSet(StringComparer.OrdinalIgnoreCase);var candidates=new List<CacheRefreshFile>();
        // Inspect every protected directory before moving anything. Enumeration
        // refuses links before descending. Native data is outside these folders.
        foreach(var file in ProtectedFiles(cache)){
            var relative=Normalize(Path.GetRelativePath(cache,file));if(pinned.Contains(relative))continue;
            if(!Obsolete.TryGetValue(relative,out var known)||new FileInfo(file).Length!=known.Bytes||!await Matches(file,known.Sha256))
                throw new IOException("An unrecognized executable or configuration file is present in the local engine cache. Nothing was refreshed. Restore the pinned local runtime before launching.");
            candidates.Add(new(relative,known.Bytes,known.Sha256));
        }
        if(candidates.Count==0)return null;
        var destination=Path.Combine(backupRoot,"config-refresh-"+DateTimeOffset.UtcNow.ToString("yyyyMMddTHHmmssfffZ")+"-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(destination);NoLinks(destination);
        foreach(var candidate in candidates){
            var from=Path.Combine(cache,candidate.RelativePath.Replace('/',Path.DirectorySeparatorChar));var to=Path.Combine(destination,candidate.RelativePath.Replace('/',Path.DirectorySeparatorChar));
            NoLinks(from);NoLinks(to);if(!await Matches(from,candidate.Sha256))throw new IOException("An obsolete configuration file changed during refresh. Startup was stopped; backups were preserved.");
            Directory.CreateDirectory(Path.GetDirectoryName(to)!);NoLinks(to);File.Move(from,to,false);
            if(!await Matches(to,candidate.Sha256))throw new IOException("Native cache backup verification failed. Startup was stopped; no backup was deleted.");
        }
        foreach(var file in ProtectedFiles(cache))if(!pinned.Contains(Normalize(Path.GetRelativePath(cache,file))))throw new IOException("The local engine cache changed during refresh. Startup was stopped; backups were preserved.");
        var notice=new CacheRefreshNotice(DateTimeOffset.UtcNow,destination,candidates);
        await using(var journal=new FileStream(Path.Combine(destination,"inventory.json"),FileMode.CreateNew,FileAccess.Write,FileShare.None))await JsonSerializer.SerializeAsync(journal,notice);
        return notice;
    }
    private static string Normalize(string value)=>value.Replace('\\','/');
    private static async Task<bool> Matches(string file,string expected){await using var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read);return CryptographicOperations.FixedTimeEquals(await SHA256.HashDataAsync(stream),Convert.FromHexString(expected));}
    private static IEnumerable<string> ProtectedFiles(string cache){
        var pending=new Stack<string>();foreach(var name in new[]{"lib","plugins","config"}){var folder=Path.Combine(cache,name);NoLinks(folder);if(Directory.Exists(folder))pending.Push(folder);}
        var entries=0;while(pending.TryPop(out var folder)){NoLinks(folder);foreach(var entry in Directory.EnumerateFileSystemEntries(folder)){
            if(++entries>8192)throw new IOException("The native cache exceeds its bounded configuration inventory.");NoLinks(entry);if(Directory.Exists(entry))pending.Push(entry);else yield return entry;
        }}
    }
    private static void NoLinks(string path){for(string? current=path;current is not null;current=Path.GetDirectoryName(current))if((File.Exists(current)||Directory.Exists(current))&&(File.GetAttributes(current)&FileAttributes.ReparsePoint)!=0)throw new IOException("Native cache and backup paths cannot contain links.");}
}
