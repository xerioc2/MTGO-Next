using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;

namespace MtgoNext.Data;

public sealed partial class LocalStore
{
    public void MigrateLegacy(string legacyPath)
    {
        using var db = Open(); using var tx = db.BeginTransaction();
        using var marker = Command(db, "SELECT value FROM settings WHERE key='legacy_migrated'");
        if (marker.ExecuteScalar() is not null) return;
        if (File.Exists(legacyPath))
        {
            var original = File.ReadAllText(legacyPath);
            var legacy = JsonSerializer.Deserialize<Deck>(original, Json) ?? throw new InvalidDataException("Legacy deck is empty. Original file preserved.");
            var deck = new LibraryDeck(Guid.NewGuid(), legacy.Name, "", "Migrated local deck", false,
                legacy.Entries.IsDefault ? throw new InvalidDataException("Legacy deck entries are missing.") : legacy.Entries.ToArray(), 1, DateTimeOffset.UtcNow.ToString("O"));
            Validate(deck);
            // A byte-for-byte backup is created once; neither original nor an existing backup is overwritten.
            if (!File.Exists(legacyPath + ".pre-library.bak")) File.Copy(legacyPath, legacyPath + ".pre-library.bak");
            InsertDeck(db, deck);
            using var active = Command(db, "INSERT OR IGNORE INTO settings VALUES('active_deck',$id)", ("$id", deck.Id.ToString())); active.ExecuteNonQuery();
        }
        using var done = Command(db, "INSERT INTO settings VALUES('legacy_migrated','1')"); done.ExecuteNonQuery();
        tx.Commit();
    }

    public DeckLibrary ReadLibrary()
    {
        using var db = Open(); using var tx = db.BeginTransaction(deferred: true);
        using var command = Command(db, "SELECT data FROM decks ORDER BY json_extract(data,'$.favorite') DESC,json_extract(data,'$.name') COLLATE NOCASE,id");
        using var reader = command.ExecuteReader(); var decks = new List<LibraryDeck>();
        while (reader.Read()) decks.Add(JsonSerializer.Deserialize<LibraryDeck>(reader.GetString(0), Json)!);
        reader.Close();
        using var active = Command(db, "SELECT value FROM settings WHERE key='active_deck'");
        return new(decks.ToArray(), Guid.TryParse(active.ExecuteScalar() as string, out var id) ? id : null);
    }

    public LibraryDeck Create(string name) => CreateWithEntries(name, "", "", []);

    public LibraryDeck CreateWithEntries(string name, string format, string description, DeckEntry[] entries)
    {
        var deck = new LibraryDeck(Guid.NewGuid(), name, format, description, false, entries, 1, DateTimeOffset.UtcNow.ToString("O"));
        Validate(deck);
        using var db = Open(); using var tx = db.BeginTransaction(); InsertDeck(db, deck);
        using var active = Command(db, "INSERT INTO settings VALUES('active_deck',$id) ON CONFLICT(key) DO UPDATE SET value=excluded.value", ("$id", deck.Id.ToString())); active.ExecuteNonQuery();
        tx.Commit(); return deck;
    }

    public LibraryDeck Save(LibraryDeck deck)
    {
        Validate(deck);
        var next = deck with { Revision = checked(deck.Revision + 1), UpdatedAt = DateTimeOffset.UtcNow.ToString("O") };
        using var db = Open(); using var command = Command(db, "UPDATE decks SET revision=$next,data=$data WHERE id=$id AND revision=$revision",
            ("$next", next.Revision), ("$data", JsonSerializer.Serialize(next, Json)), ("$id", deck.Id.ToString()), ("$revision", deck.Revision));
        if (command.ExecuteNonQuery() != 1) throw new RevisionConflictException("Deck changed or was deleted. Reopen it before saving; your editor draft is retained.");
        return next;
    }

    public LibraryDeck Duplicate(Guid id)
    {
        using var db = Open(); using var tx = db.BeginTransaction();
        using var read = Command(db, "SELECT data FROM decks WHERE id=$id", ("$id", id.ToString()));
        var source = read.ExecuteScalar() as string ?? throw new KeyNotFoundException("Deck not found.");
        var copy = JsonSerializer.Deserialize<LibraryDeck>(source, Json)!;
        copy = copy with { Id = Guid.NewGuid(), Name = (copy.Name.Length > 73 ? copy.Name[..73] : copy.Name) + " (copy)", Favorite = false, Revision = 1, UpdatedAt = DateTimeOffset.UtcNow.ToString("O") };
        InsertDeck(db, copy); tx.Commit(); return copy;
    }

    public void Delete(Guid id, long revision)
    {
        using var db = Open(); using var tx = db.BeginTransaction();
        using var command = Command(db, "DELETE FROM decks WHERE id=$id AND revision=$revision", ("$id", id.ToString()), ("$revision", revision));
        if (command.ExecuteNonQuery() != 1) throw new RevisionConflictException("Deck changed or was already deleted.");
        using var active = Command(db, "DELETE FROM settings WHERE key='active_deck' AND value=$id", ("$id", id.ToString())); active.ExecuteNonQuery(); tx.Commit();
    }

    public void SetActive(Guid id)
    {
        using var db = Open(); using var tx = db.BeginTransaction();
        using var exists = Command(db, "SELECT 1 FROM decks WHERE id=$id", ("$id", id.ToString()));
        if (exists.ExecuteScalar() is null) throw new KeyNotFoundException("Deck not found.");
        using var active = Command(db, "INSERT INTO settings VALUES('active_deck',$id) ON CONFLICT(key) DO UPDATE SET value=excluded.value", ("$id", id.ToString())); active.ExecuteNonQuery(); tx.Commit();
    }

    private void Validate(LibraryDeck deck)
    {
        if (deck.Id == Guid.Empty || string.IsNullOrWhiteSpace(deck.Name) || deck.Name.Length > 80 || deck.Description is null || deck.Description.Length > 4000 || deck.Format is null || deck.Format.Length > 30 || deck.Entries is null || deck.Entries.Length > 1000)
            throw new ArgumentException("Invalid deck name, description, format or entry count.");
        foreach (var entry in deck.Entries)
            if (entry is null || entry.Quantity is < 1 or > 9999 || string.IsNullOrEmpty(entry.CardId) || Get(entry.CardId) is null || !DeckRoles.Valid(entry))
                throw new ArgumentException("Unknown printing or invalid quantity in deck.");
        if (deck.Entries.GroupBy(e => (e.CardId,Region:DeckRoles.Region(e))).Any(g => g.Count() > 1)) throw new ArgumentException("Merge duplicate printings within each region.");
    }

    private static void InsertDeck(Microsoft.Data.Sqlite.SqliteConnection db, LibraryDeck deck)
    {
        using var insert = Command(db, "INSERT INTO decks VALUES($id,$revision,$data)", ("$id", deck.Id.ToString()), ("$revision", deck.Revision), ("$data", JsonSerializer.Serialize(deck, Json))); insert.ExecuteNonQuery();
    }
}
