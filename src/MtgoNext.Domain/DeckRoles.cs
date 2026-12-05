namespace MtgoNext.Domain;

/// <summary>Interchange regions, not card legality or commander rules.</summary>
public static class DeckRoles
{
    public static readonly string[] Names=["main","sideboard","commander","background","companion"];
    public static string Region(DeckEntry entry)=>entry.Role??(entry.Sideboard?"sideboard":"main");
    public static bool Valid(DeckEntry entry)=>Names.Contains(Region(entry))&&entry.Sideboard==(Region(entry)=="sideboard");
}
