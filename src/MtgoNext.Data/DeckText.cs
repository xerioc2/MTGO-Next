using System.Text.RegularExpressions;
using MtgoNext.Application;
using MtgoNext.Domain;

namespace MtgoNext.Data;

public static class DeckText
{
    public static DeckEntry[] Parse(string text, ICardCatalog catalog)
    {
        if (text.Length > 100_000) throw new ArgumentException("Deck text exceeds 100 KB.");
        var entries = new List<DeckEntry>(); var sideboard = false;
        foreach (var (raw, lineNumber) in text.Split('\n').Select((line, i) => (line.Trim(), i + 1)))
        {
            if (raw.Length == 0 || raw.StartsWith('#') || raw.StartsWith("//")) continue;
            if (Regex.IsMatch(raw, "^sideboard:?$", RegexOptions.IgnoreCase)) { sideboard = true; continue; }
            var sb = sideboard || raw.StartsWith("SB:", StringComparison.OrdinalIgnoreCase);
            var line = Regex.Replace(raw, "^SB:\\s*", "", RegexOptions.IgnoreCase);
            var match = Regex.Match(line, @"^(\d+)\s*x?\s+(.+?)(?:\s+\(([A-Za-z0-9]+)\)\s+([A-Za-z0-9★]+))?$");
            if (!match.Success || !int.TryParse(match.Groups[1].Value, out var qty) || qty is < 1 or > 9999) throw new ArgumentException($"Line {lineNumber}: expected a positive quantity and card name.");
            var name = match.Groups[2].Value;
            // Exact name match is an interchange lookup, never a database key. Unqualified lists choose a deterministic printing.
            var page = catalog.Search(new CatalogQuery(Search: name, Set: match.Groups[3].Value.ToLowerInvariant(), Limit: 200));
            var card = page.Items.Where(c => c.Name.Equals(name, StringComparison.OrdinalIgnoreCase) && (!match.Groups[4].Success || c.CollectorNumber == match.Groups[4].Value)).OrderBy(c => c.Source == "mock").ThenBy(c => c.Id, StringComparer.Ordinal).FirstOrDefault();
            if (card is null) throw new ArgumentException($"Line {lineNumber}: '{name}' or the requested printing is not in the local catalog.");
            var existing = entries.FindIndex(e => e.CardId == card.Id && e.Sideboard == sb);
            if (existing >= 0) { var sum = entries[existing].Quantity + qty; if (sum > 9999) throw new ArgumentException("Quantity exceeds 9999."); entries[existing] = entries[existing] with { Quantity = sum }; }
            else entries.Add(new(card.Id, qty, sb));
            if (entries.Count > 1000) throw new ArgumentException("Too many deck entries.");
        }
        if (entries.Count == 0) throw new ArgumentException("Deck text is empty.");
        return entries.ToArray();
    }
    public static string Export(LibraryDeck deck, ICardCatalog catalog, bool printings = false)
    {
        IEnumerable<string> Lines(bool sb) => deck.Entries.Where(e => e.Sideboard == sb).Select(e => {
            var c = catalog.Get(e.CardId) ?? throw new ArgumentException("Missing catalog printing.");
            return $"{e.Quantity} {c.Name}" + (printings && c.SetCode != "mock" ? $" ({c.SetCode.ToUpperInvariant()}) {c.CollectorNumber}" : "");
        });
        return string.Join('\n', Lines(false).Concat(["", "Sideboard"]).Concat(Lines(true)));
    }
}
