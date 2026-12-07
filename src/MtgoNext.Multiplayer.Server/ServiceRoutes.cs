namespace MtgoNext.Multiplayer.Server;

public static class ServiceRoutes
{
    // ASP.NET route matching ignores case; authorization must classify the same aliases.
    public static bool Operator(string path)=>path.StartsWith("/control/",StringComparison.OrdinalIgnoreCase);
}
