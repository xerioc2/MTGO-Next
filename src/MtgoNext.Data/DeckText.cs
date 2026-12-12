using System.Text.RegularExpressions;
using MtgoNext.Application;
using MtgoNext.Domain;

namespace MtgoNext.Data;

public static class DeckText
{
    public static DeckEntry[] Parse(string text, ICardCatalog catalog,string syntax="auto")
    {
        var review=Review(text,catalog,syntax);
        if(!review.CanImport)throw new ArgumentException(string.Join(" ",review.Issues.Where(i=>i.Severity=="error").Take(3).Select(i=>i.Message)));
        return review.Entries;
    }
    // Interchange syntax only. Deck size, bans, colors, copies and role eligibility belong to XMage.
    public static DeckImportReview Review(string? text,ICardCatalog catalog,string syntax="auto")
    {
        var issues=new List<DeckImportIssue>();
        if(text is null)return new([], [new(0,"empty","Paste a supported text export.")],0,0,0);
        if(syntax is not ("auto" or "mtgo"))return new([], [new(0,"syntax","Choose explicit headers/tags or MTGO blank-line sideboard syntax.")],0,0,0);
        if(text.Length>100_000)return new([], [new(0,"text_limit","Deck text exceeds 100,000 characters. Split the file or remove annotations.")],0,0,0);
        if(text.Count(c=>c=='\n')>2000)return new([], [new(0,"line_limit","Deck text exceeds 2000 lines. Remove extra annotations or split the file.")],0,0,0);
        var entries = new List<DeckEntry>(); var region="main";bool separated=false;
        foreach (var (raw, lineNumber) in text.TrimStart('\uFEFF').Split('\n').Select((line, i) => (line.Trim(), i + 1)))
        {
            if(issues.Count(i=>i.Severity=="error")>=100){issues.Add(new(lineNumber,"issue_limit","More than 100 import notices. Correct these lines and review again."));break;}
            if(raw.Length==0){if(entries.Count>0)separated=true;continue;}
            if(raw.StartsWith('#')||raw.StartsWith("//"))continue;
            if(separated&&syntax=="mtgo"){
                if(region=="sideboard")issues.Add(new(lineNumber,"mtgo_blocks",$"Line {lineNumber}: more than two MTGO blocks. Remove extra breaks or use explicit headers."));
                region="sideboard";
            }
            separated=false;
            if(syntax=="mtgo"&&Regex.IsMatch(raw,"^(deck|mainboard|main deck|sideboard|commanders?|background|companion):?$",RegexOptions.IgnoreCase)){
                issues.Add(new(lineNumber,"syntax",$"Line {lineNumber}: this list has named sections. Choose explicit headers/tags syntax."));continue;
            }
            if(Regex.IsMatch(raw,"^(NAME:|AUTHOR:|COMMENT:)",RegexOptions.IgnoreCase))continue;
            if (Regex.IsMatch(raw, "^sideboard:?$", RegexOptions.IgnoreCase)) { region="sideboard"; continue; }
            if (Regex.IsMatch(raw,"^(deck|mainboard|main deck):?$",RegexOptions.IgnoreCase)){region="main";continue;}
            if(Regex.IsMatch(raw,"^(commander|commanders):?$",RegexOptions.IgnoreCase)){region="commander";continue;}
            if(Regex.IsMatch(raw,"^background:?$",RegexOptions.IgnoreCase)){region="background";continue;}
            if(Regex.IsMatch(raw,"^companion:?$",RegexOptions.IgnoreCase)){region="companion";continue;}
            var role=raw.StartsWith("SB:",StringComparison.OrdinalIgnoreCase)?"sideboard":region;
            var line = Regex.Replace(raw, "^SB:\\s*", "", RegexOptions.IgnoreCase);
            var tags=Regex.Matches(line,@"\[([^\]]+)\]|\*(CMDR|COMMANDER|COMPANION|BACKGROUND|F|E)\*",RegexOptions.IgnoreCase);
            var taggedRoles=new HashSet<string>();
            foreach(Match tag in tags){
                // A leading [SET:collector] is XMage printing syntax, not an annotation.
                if(tag.Value.StartsWith('[')&&tag.Groups[1].Value.Contains(':'))continue;
                foreach(var label in (tag.Groups[1].Success?tag.Groups[1].Value:tag.Groups[2].Value).Split(',')){
                    var clean=Regex.Replace(label.Trim(),@"\{.*\}$","").ToLowerInvariant();
                    if(clean is "maybeboard" or "maybe" or "considering")issues.Add(new(lineNumber,"excluded_category",$"Line {lineNumber}: remove Maybeboard/Considering entries before importing a playable deck."));
                    var tagged=clean switch{"cmdr" or "commander" or "commanders"=>"commander","sideboard"=>"sideboard","companion"=>"companion","background"=>"background",_=>null};
                    if(tagged is not null)taggedRoles.Add(tagged);
                }
                line=line.Replace(tag.Value,"").Trim();
            }
            line=Regex.Replace(line,@"\s+\^[^\^\r\n]{0,200}\^$","");
            if(taggedRoles.Count>1||taggedRoles.Count==1&&role!="main"&&role!=taggedRoles.Single()){
                issues.Add(new(lineNumber,"role_conflict",$"Line {lineNumber}: conflicting section and role annotations. Choose one explicit role."));continue;
            }
            if(taggedRoles.Count==1)role=taggedRoles.Single();
            if(tags.Count>0)issues.Add(new(lineNumber,"annotations",$"Line {lineNumber}: role tags honored and printing identifiers preserved. Finish, label and non-role categories are not imported.","notice"));
            var native=Regex.Match(line,@"^(\d+)\s+\[([A-Za-z0-9]+):([^\]\s]+)\]\s+(.+)$");
            if(native.Success)line=$"{native.Groups[1].Value} {native.Groups[4].Value} ({native.Groups[2].Value}) {native.Groups[3].Value}";
            var match = Regex.Match(line, @"^(\d+)\s*x?\s+(.+?)(?:\s+\(([A-Za-z0-9]+)\)(?:\s+([^\s]+))?)?$",RegexOptions.IgnoreCase);
            if (!match.Success || !int.TryParse(match.Groups[1].Value, out var qty) || qty is < 1 or > 9999){issues.Add(new(lineNumber,"quantity",$"Line {lineNumber}: expected a quantity from 1 to 9999 followed by a card name."));continue;}
            var name = match.Groups[2].Value;var set=match.Groups[3].Value;var number=match.Groups[4].Value;
            if(set.Length>0&&number.Length==0){
                var candidates=catalog.Search(new(Search:name,Set:set,Limit:200)).Items.Where(c=>c.Name.Equals(name,StringComparison.OrdinalIgnoreCase)&&c.SetCode.Equals(set,StringComparison.OrdinalIgnoreCase)).ToArray();
                if(candidates.Length>1){issues.Add(new(lineNumber,"ambiguous_printing",$"Line {lineNumber}: '{name}' has multiple printings in {set.ToUpperInvariant()}. Add the collector number, for example ({set.ToUpperInvariant()}) {candidates[0].CollectorNumber}. No printing was substituted."));continue;}
                if(candidates.Length==1)number=candidates[0].CollectorNumber;
            }
            // Exact name match is an interchange lookup, never a database key. Unqualified lists choose a deterministic printing.
            var card = catalog.FindName(name,set,number);
            if(card is null&&name.Contains(" // ",StringComparison.Ordinal)){
                var halves=name.Split(" // ",2);var front=catalog.FindName(halves[0],set,number);
                if(front?.Faces.Any(f=>f.Name.Equals(halves[1],StringComparison.OrdinalIgnoreCase))==true)card=front;
            }
            if (card is null){var known=catalog.FindName(name);issues.Add(new(lineNumber,known is null?"card_unavailable":"printing_unavailable",known is null?$"Line {lineNumber}: '{name}' is not in the installed catalog. Check the spelling/front-face name; newer or unimplemented cards require an engine dataset update.":$"Line {lineNumber}: '{name}' exists, but ({set}) {number} is unavailable. Check the collector number or explicitly remove the printing qualifier to choose a default."));continue;}
            if(set.Length==0)issues.Add(new(lineNumber,"default_printing",$"Line {lineNumber}: no printing supplied; selected {card.Name} ({card.SetCode.ToUpperInvariant()}) {card.CollectorNumber}.","notice"));
            var existing = entries.FindIndex(e => e.CardId == card.Id && DeckRoles.Region(e)==role);
            if (existing >= 0) { var sum = entries[existing].Quantity + qty; if (sum > 9999){issues.Add(new(lineNumber,"quantity",$"Line {lineNumber}: combined quantity exceeds 9999."));continue;} entries[existing] = entries[existing] with { Quantity = sum }; }
            else entries.Add(new(card.Id, qty, role=="sideboard",role is "main" or "sideboard"?null:role));
            if (entries.Count > 1000){issues.Add(new(lineNumber,"entry_limit","Too many deck entries (maximum 1000)."));break;}
        }
        if (entries.Count == 0&&issues.Count==0)issues.Add(new(0,"empty","Deck text is empty. Paste a supported text export."));
        int Count(string role)=>entries.Where(e=>DeckRoles.Region(e)==role).Sum(e=>e.Quantity);
        return new(entries.ToArray(),issues.ToArray(),Count("main"),Count("sideboard"),entries.Where(e=>DeckRoles.Region(e) is not ("main" or "sideboard")).Sum(e=>e.Quantity));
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
