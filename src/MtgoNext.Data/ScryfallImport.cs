using System.IO.Compression;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using MtgoNext.Domain;

namespace MtgoNext.Data;

public static class ScryfallImport
{
    public static CatalogCard Normalize(JsonElement e)
    {
        string Text(string key) => String(e, key);
        var id = Text("id"); var name = Text("name");
        if (id.Length == 0 || name.Length == 0) throw new InvalidDataException("Card missing printing ID or name.");
        var faces = e.TryGetProperty("card_faces", out var f) ? f.EnumerateArray().Select(face => new CardFace(
            String(face, "name"), String(face, "mana_cost"), String(face, "type_line"), String(face, "oracle_text"), Strings(face, "colors"), Map(face, "image_uris"))).ToArray() : [];
        var colors = Strings(e, "colors");
        if (!e.TryGetProperty("colors", out _)) colors = faces.SelectMany(face => face.Colors).Distinct().ToArray();
        return new(id, EmptyToNull(Text("oracle_id")), name,
            e.TryGetProperty("mana_cost", out _) ? Text("mana_cost") : string.Join(" // ", faces.Select(face => face.ManaCost)),
            e.TryGetProperty("cmc", out var cmc) ? cmc.GetDouble() : 0,
            colors, Strings(e, "color_identity"), Text("type_line"),
            e.TryGetProperty("oracle_text", out _) ? Text("oracle_text") : string.Join("\n\n", faces.Select(face => face.Name + "\n" + face.OracleText)),
            Text("set"), Text("collector_number"), Text("rarity"), Map(e, "legalities"), Map(e, "image_uris"), faces,
            Text("layout"), Text("lang"), Text("released_at"), Strings(e, "finishes"), EmptyToNull(Text("artist")),
            e.TryGetProperty("digital", out var digital) && digital.ValueKind == JsonValueKind.True,
            e.TryGetProperty("mtgo_id", out var mtgo) && mtgo.TryGetInt64(out var mtgoId) ? mtgoId : null, "scryfall");
    }
    private static string? EmptyToNull(string s) => s.Length == 0 ? null : s;
    private static string String(JsonElement e, string key) => e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";
    private static string[] Strings(JsonElement e, string key) => e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Array ? v.EnumerateArray().Select(x => x.GetString()!).ToArray() : [];
    private static Dictionary<string, string> Map(JsonElement e, string key) => e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Object ? v.EnumerateObject().Where(x => x.Value.ValueKind == JsonValueKind.String).ToDictionary(x => x.Name, x => x.Value.GetString()!) : [];

    public static async IAsyncEnumerable<CatalogCard> ReadAsync(Stream input, [EnumeratorCancellation] CancellationToken ct = default)
    {
        // Probe by bytes, not a dated URL or Content-Encoding header. Callers supply seekable local files.
        if (!input.CanSeek) throw new ArgumentException("Import requires a seekable local stream.");
        var first = input.ReadByte(); var second = input.ReadByte(); input.Position = 0;
        using var gzip = first == 0x1f && second == 0x8b ? new GZipStream(input, CompressionMode.Decompress, leaveOpen: true) : null;
        Stream payload = gzip ?? input;
        // A buffered seekable wrapper is unnecessary: inspect the first line and preserve it for JSONL.
        using var reader = new StreamReader(payload, Encoding.UTF8, detectEncodingFromByteOrderMarks: true, bufferSize: 65536, leaveOpen: true);
        string? line;
        do { line = await reader.ReadLineAsync(ct); } while (line is not null && string.IsNullOrWhiteSpace(line));
        if (line is null) throw new InvalidDataException("Bulk file is empty.");
        if (line.TrimStart().StartsWith('['))
        {
            // Reopen the payload from the beginning for the legacy JSON-array streaming reader.
            reader.DiscardBufferedData();
            if (gzip is not null) { gzip.Dispose(); input.Position = 0; }
            else input.Position = 0;
            using var arrayGzip = first == 0x1f && second == 0x8b ? new GZipStream(input, CompressionMode.Decompress, leaveOpen: true) : null;
            await foreach (var item in JsonSerializer.DeserializeAsyncEnumerable<JsonElement>(arrayGzip ?? input, cancellationToken: ct)) yield return Normalize(item);
        }
        else
        {
            do
            {
                ct.ThrowIfCancellationRequested();
                if (string.IsNullOrWhiteSpace(line)) continue;
                if (line.Length > 2_000_000) throw new InvalidDataException("A bulk record exceeds the supported size.");
                using var document = JsonDocument.Parse(line); yield return Normalize(document.RootElement);
            } while ((line = await reader.ReadLineAsync(ct)) is not null);
        }
    }
}

public sealed partial class LocalStore
{
    public async Task<CatalogImportResult> ImportAsync(Stream input, string updatedAt, CancellationToken ct = default)
    {
        using var db = Open(); using var tx = db.BeginTransaction();
        using (var deactivate = Command(db, "UPDATE cards SET active=0 WHERE source='scryfall'")) deactivate.ExecuteNonQuery();
        using var insert = Command(db, """
            INSERT INTO cards VALUES($id,$oracle,$name,$mana,$colors,$type,$set,$rarity,'scryfall',1,$data)
            ON CONFLICT(id) DO UPDATE SET oracle_id=excluded.oracle_id,name=excluded.name,mana_value=excluded.mana_value,
            colors=excluded.colors,type_line=excluded.type_line,set_code=excluded.set_code,rarity=excluded.rarity,source='scryfall',active=1,data=excluded.data
            """, ("$id", ""), ("$oracle", ""), ("$name", ""), ("$mana", 0), ("$colors", ""), ("$type", ""), ("$set", ""), ("$rarity", ""), ("$data", ""));
        using var removeFts = Command(db, "DELETE FROM card_search WHERE id=$id", ("$id", ""));
        using var addFts = Command(db, "INSERT INTO card_search VALUES($id,$name)", ("$id", ""), ("$name", ""));
        insert.Prepare(); removeFts.Prepare(); addFts.Prepare();
        var count = 0;
        await foreach (var card in ScryfallImport.ReadAsync(input, ct))
        {
            // Do not silently accept a malformed/cancelled partial refresh. The entire transaction rolls back.
            if (card.Id.Length > 100 || card.Source != "scryfall") throw new InvalidDataException("Invalid printing identifier.");
            insert.Parameters["$id"].Value = card.Id; insert.Parameters["$oracle"].Value = (object?)card.OracleId ?? DBNull.Value;
            insert.Parameters["$name"].Value = card.Name; insert.Parameters["$mana"].Value = card.ManaValue;
            insert.Parameters["$colors"].Value = string.Join(',', card.Colors); insert.Parameters["$type"].Value = card.TypeLine;
            insert.Parameters["$set"].Value = card.SetCode; insert.Parameters["$rarity"].Value = card.Rarity;
            insert.Parameters["$data"].Value = JsonSerializer.Serialize(card, Json); insert.ExecuteNonQuery();
            removeFts.Parameters["$id"].Value = card.Id; removeFts.ExecuteNonQuery();
            addFts.Parameters["$id"].Value = card.Id; addFts.Parameters["$name"].Value = card.Name; addFts.ExecuteNonQuery();
            count++;
        }
        if (count == 0) throw new InvalidDataException("No cards found; existing catalog preserved.");
        // Reconcile the 24 simulated identities once to Oracle IDs, never to a chosen owned printing.
        using (var reconcile = Command(db, """
            UPDATE inventory SET oracle_id=(SELECT c.oracle_id FROM cards c JOIN cards m ON m.id=inventory.card_id
              WHERE c.source='scryfall' AND c.active=1 AND c.name=m.name AND c.oracle_id IS NOT NULL ORDER BY c.id LIMIT 1)
            WHERE oracle_id IS NULL;
            UPDATE cards SET active=0 WHERE source='mock' AND id IN (SELECT card_id FROM inventory WHERE oracle_id IS NOT NULL);
            """)) reconcile.ExecuteNonQuery();
        using (var stamp = Command(db, "INSERT INTO settings VALUES('catalog_updated',$stamp) ON CONFLICT(key) DO UPDATE SET value=excluded.value", ("$stamp", updatedAt))) stamp.ExecuteNonQuery();
        ct.ThrowIfCancellationRequested(); tx.Commit();
        return new(count, updatedAt);
    }
}
