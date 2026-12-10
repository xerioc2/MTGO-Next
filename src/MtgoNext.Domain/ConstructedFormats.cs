namespace MtgoNext.Domain;

// Client workflow choices, never card/deck legality. XMage's selected validator decides legality.
public static class ConstructedFormats
{
    public static readonly string[] Names=["Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander"];
    public static readonly string[] HeadsUp=Names.Where(f=>f!="Commander").ToArray();
    public static string Require(string format)=>Names.Contains(format,StringComparer.Ordinal)?format:throw new ArgumentException("Choose an available constructed format: "+string.Join(", ",Names));
}
