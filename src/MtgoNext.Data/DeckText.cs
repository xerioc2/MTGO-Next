using System.Text.RegularExpressions;
using MtgoNext.Application;
using MtgoNext.Domain;

namespace MtgoNext.Data;

public static class DeckText
{
    public static DeckEntry[] Parse(string text, ICardCatalog catalog)
    {
        if (text.Length > 100_000) throw new ArgumentException("Deck text exceeds 100 KB.");
        var entries = new List<DeckEntry>(); var region="main";
        foreach (var (raw, lineNumber) in text.Split('\n').Select((line, i) => (line.Trim(), i + 1)))
        {
            if (raw.Length == 0 || raw.StartsWith('#') || raw.StartsWith("//")) continue;
            if(raw.StartsWith("NAME:",StringComparison.OrdinalIgnoreCase))continue;
            if (Regex.IsMatch(raw, "^sideboard:?$", RegexOptions.IgnoreCase)) { region="sideboard"; continue; }
            if (Regex.IsMatch(raw,"^(deck|mainboard|main deck):?$",RegexOptions.IgnoreCase)){region="main";continue;}
            if(Regex.IsMatch(raw,"^(commander|commanders):?$",RegexOptions.IgnoreCase)){region="commander";continue;}
            if(Regex.IsMatch(raw,"^background:?$",RegexOptions.IgnoreCase)){region="background";continue;}
            if(Regex.IsMatch(raw,"^companion:?$",RegexOptions.IgnoreCase)){region="companion";continue;}
            var role=raw.StartsWith("SB:",StringComparison.OrdinalIgnoreCase)?"sideboard":region;
            var sb=role=="sideboard";
            var line = Regex.Replace(raw, "^SB:\\s*", "", RegexOptions.IgnoreCase);
            var native=Regex.Match(line,@"^(\d+)\s+\[([A-Za-z0-9]+):([^\]\s]+)\]\s+(.+)$");
            if(native.Success)line=$"{native.Groups[1].Value} {native.Groups[4].Value} ({native.Groups[2].Value}) {native.Groups[3].Value}";
            var match = Regex.Match(line, @"^(\d+)\s*x?\s+(.+?)(?:\s+\(([A-Za-z0-9]+)\)\s+([^\s]+))?$");
            if (!match.Success || !int.TryParse(match.Groups[1].Value, out var qty) || qty is < 1 or > 9999) throw new ArgumentException($"Line {lineNumber}: expected a positive quantity and card name.");
            var name = match.Groups[2].Value;
            // Exact name match is an interchange lookup, never a database key. Unqualified lists choose a deterministic printing.
            var card = catalog.FindName(name,match.Groups[3].Value,match.Groups[4].Value);
            if(card is null&&name.Contains(" // ",StringComparison.Ordinal)){
                var halves=name.Split(" // ",2);var front=catalog.FindName(halves[0],match.Groups[3].Value,match.Groups[4].Value);
                if(front?.Faces.Any(f=>f.Name.Equals(halves[1],StringComparison.OrdinalIgnoreCase))==true)card=front;
            }
            if (card is null) throw new ArgumentException($"Line {lineNumber}: '{name}' or the requested printing is not in this pinned XMage catalog. Check the spelling, set/collector number and engine implementation.");
            var existing = entries.FindIndex(e => e.CardId == card.Id && DeckRoles.Region(e)==role);
            if (existing >= 0) { var sum = entries[existing].Quantity + qty; if (sum > 9999) throw new ArgumentException("Quantity exceeds 9999."); entries[existing] = entries[existing] with { Quantity = sum }; }
            else entries.Add(new(card.Id, qty, sb,role is "main" or "sideboard"?null:role));
            if (entries.Count > 1000) throw new ArgumentException("Too many deck entries.");
        }
        if (entries.Count == 0) throw new ArgumentException("Deck text is empty.");
        return entries.ToArray();
    }
    public static string Export(LibraryDeck deck, ICardCatalog catalog, bool printings = false)
    {
        IEnumerable<string> Lines(string region) => deck.Entries.Where(e => DeckRoles.Region(e)==region).Select(e => {
            var c = catalog.Get(e.CardId) ?? throw new ArgumentException("Missing catalog printing.");
            return $"{e.Quantity} {c.Name}" + (printings && c.SetCode != "mock" ? $" ({c.SetCode.ToUpperInvariant()}) {c.CollectorNumber}" : "");
        });
        var lines=new List<string>();
        foreach(var (role,title) in new[]{("commander","Commander"),("background","Background"),("companion","Companion")})if(deck.Entries.Any(e=>DeckRoles.Region(e)==role)){lines.Add(title);lines.AddRange(Lines(role));lines.Add("");}
        if(lines.Count>0)lines.Add("Deck");lines.AddRange(Lines("main"));lines.AddRange(["","Sideboard"]);lines.AddRange(Lines("sideboard"));return string.Join('\n',lines);
    }
}
