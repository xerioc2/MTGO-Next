namespace MtgoNext.Host.Security;

// Selected by the trusted launcher, never by a browser request. Development keeps its existing paths.
public sealed class ApplicationStorage
{
    public string Root { get; }
    public ApplicationStorage(string contentRoot,string? configuredRoot=null)
    {
        if(configuredRoot is not null&&!Path.IsPathFullyQualified(configuredRoot))throw new ArgumentException("Application data root must be absolute.");
        Root=Path.TrimEndingDirectorySeparator(Path.GetFullPath(configuredRoot??Path.Combine(contentRoot,"../../.local")));
        if(Root==Path.GetPathRoot(Root))throw new ArgumentException("A filesystem root cannot be application storage.");
    }
    public string Resolve(string relative)=>Path.Combine(Root,relative);
    public string? Trace(string? configured)
    {
        if(string.IsNullOrWhiteSpace(configured))return null;
        var path=Path.GetFullPath(configured);
        if(!path.StartsWith(Root+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new ArgumentException("Diagnostic trace must remain in the application data directory.");
        return path;
    }
}
