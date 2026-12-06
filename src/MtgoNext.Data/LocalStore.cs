using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;
using MtgoNext.Application;
using MtgoNext.Domain;

namespace MtgoNext.Data;

public sealed partial class LocalStore : ICardCatalog, IInventoryProvider, IDeckLibrary
{
    internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly string connectionString;

    public LocalStore(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);
        connectionString = new SqliteConnectionStringBuilder { DataSource = path, Pooling = false, DefaultTimeout = 30 }.ToString();
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = """
            PRAGMA journal_mode=WAL;
            PRAGMA synchronous=FULL;
            CREATE TABLE IF NOT EXISTS cards(
                id TEXT PRIMARY KEY, oracle_id TEXT, name TEXT NOT NULL COLLATE NOCASE,
                mana_value REAL NOT NULL, colors TEXT NOT NULL, type_line TEXT NOT NULL,
                set_code TEXT NOT NULL, rarity TEXT NOT NULL, source TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1, data TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS ix_cards_name ON cards(name, id);
            CREATE INDEX IF NOT EXISTS ix_cards_oracle ON cards(oracle_id, name);
            CREATE INDEX IF NOT EXISTS ix_cards_set ON cards(set_code, name);
            CREATE INDEX IF NOT EXISTS ix_cards_rarity ON cards(rarity, name);
            CREATE INDEX IF NOT EXISTS ix_cards_mana ON cards(mana_value, name);
            CREATE VIRTUAL TABLE IF NOT EXISTS card_search USING fts5(id UNINDEXED, name, tokenize='unicode61 remove_diacritics 2', prefix='2 3 4');
            CREATE TABLE IF NOT EXISTS inventory(card_id TEXT PRIMARY KEY, oracle_id TEXT, quantity INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS ix_inventory_oracle ON inventory(oracle_id);
            CREATE TABLE IF NOT EXISTS decks(id TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS limited_deck_archives(id TEXT PRIMARY KEY,saved_at TEXT NOT NULL,data TEXT NOT NULL);
            PRAGMA user_version=1;
            """;
        command.ExecuteNonQuery();
    }

    internal SqliteConnection Open() { var db = new SqliteConnection(connectionString); db.Open(); return db; }
    internal static SqliteCommand Command(SqliteConnection db, string sql, params (string, object?)[] parameters)
    {
        var command = db.CreateCommand(); command.CommandText = sql;
        foreach (var (key, value) in parameters) command.Parameters.AddWithValue(key, value ?? DBNull.Value);
        return command;
    }

    public void Seed(IEnumerable<CollectionCard> cards)
    {
        using var db = Open(); using var tx = db.BeginTransaction();
        foreach (var item in cards)
        {
            var colors = item.Color switch { "White" => new[] { "W" }, "Blue" => ["U"], "Black" => ["B"], "Red" => ["R"], "Green" => ["G"], _ => [] };
            var card = new CatalogCard(item.Id, null, item.Name, "", 0, colors, colors, item.Type, "", "mock", "", "unknown", [], [], [], "normal", "en", "", [], null, false, null, "mock");
            using var insert = Command(db, "INSERT OR IGNORE INTO cards VALUES($id,NULL,$name,0,$colors,$type,'mock','unknown','mock',1,$data)",
                ("$id", item.Id), ("$name", item.Name), ("$colors", string.Join(',', colors)), ("$type", item.Type), ("$data", JsonSerializer.Serialize(card, Json)));
            if (insert.ExecuteNonQuery() > 0)
            {
                using var fts = Command(db, "INSERT INTO card_search VALUES($id,$name)", ("$id", item.Id), ("$name", item.Name)); fts.ExecuteNonQuery();
            }
            using var owned = Command(db, "INSERT OR IGNORE INTO inventory VALUES($id,NULL,$qty)", ("$id", item.Id), ("$qty", item.Quantity)); owned.ExecuteNonQuery();
        }
        tx.Commit();
    }

    private const string OwnedSql = "COALESCE((SELECT SUM(i.quantity) FROM inventory i WHERE i.card_id=c.id OR (c.oracle_id IS NOT NULL AND i.oracle_id=c.oracle_id)),0)";

    public CatalogPage Search(CatalogQuery query, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (query.Offset < 0 || query.Limit is < 1 or > 200 || query.Search.Length > 160) throw new ArgumentException("Invalid catalog query range.");
        if(query.MinMana is {} min&&(!double.IsFinite(min)||min<0||min>100)||query.MaxMana is {} max&&(!double.IsFinite(max)||max<0||max>100)||query.MinMana>query.MaxMana)throw new ArgumentException("Invalid mana-value range.");
        using var db = Open(); using var count = db.CreateCommand();
        var where = new List<string> { "c.active=1" };
        void Filter(string sql, string key, object value) { where.Add(sql); count.Parameters.AddWithValue(key, value); }
        if(query.Source.Length>0){if(query.Source is not ("mock" or "scryfall" or "xmage"))throw new ArgumentException("Invalid catalog source");Filter("c.source=$source","$source",query.Source);}
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var words = Regex.Matches(query.Search, @"[\p{L}\p{N}]+").Select(m => '"' + m.Value + '"' + '*').ToArray();
            if (words.Length > 0) Filter("c.id IN (SELECT id FROM card_search WHERE card_search MATCH $search)", "$search", string.Join(" AND ", words));
        }
        if (query.Color == "C") where.Add("c.colors=''");
        else if (query.Color.Length > 0) Filter("instr(c.colors,$color)>0", "$color", query.Color);
        if (query.Type.Length > 0) Filter("c.type_line LIKE $type ESCAPE '\\'", "$type", "%" + EscapeLike(query.Type) + "%");
        if (query.Set.Length > 0) Filter("c.set_code=$set", "$set", query.Set.ToLowerInvariant());
        if (query.Rarity.Length > 0) Filter("c.rarity=$rarity", "$rarity", query.Rarity);
        if (query.OracleId.Length > 0) Filter("c.oracle_id=$oracle", "$oracle", query.OracleId);
        if(query.MinMana is {} minimum)Filter("c.mana_value >= $minimum","$minimum",minimum);
        if(query.MaxMana is {} maximum)Filter("c.mana_value <= $maximum","$maximum",maximum);
        if (query.Format.Length > 0)
        {
            if (!Regex.IsMatch(query.Format, "^[a-z_]{1,30}$")) throw new ArgumentException("Invalid format.");
            Filter("json_extract(c.data,$format) IN ('legal','restricted')", "$format", "$.legalities." + query.Format);
        }
        if (query.OwnedOnly) where.Add(OwnedSql + ">0");
        var predicate = string.Join(" AND ", where);
        // One read transaction keeps count and page consistent during catalog refresh.
        using var tx = db.BeginTransaction(deferred: true);
        count.Transaction = tx;
        count.CommandText = "SELECT "+(query.UniqueNames?"COUNT(DISTINCT c.name COLLATE NOCASE)":"COUNT(*)")+" FROM cards c WHERE " + predicate;
        using var registration = cancellationToken.Register(count.Cancel);
        var total = Convert.ToInt32(count.ExecuteScalar());
        using var page = db.CreateCommand();
        foreach (SqliteParameter parameter in count.Parameters) page.Parameters.AddWithValue(parameter.ParameterName, parameter.Value);
        var direction=query.Descending?" DESC":" ASC";
        var primary=query.Sort switch {"mana"=>"c.mana_value","set"=>"c.set_code","rarity"=>"CASE c.rarity WHEN 'common' THEN 0 WHEN 'uncommon' THEN 1 WHEN 'rare' THEN 2 WHEN 'mythic' THEN 3 ELSE 4 END","quantity"=>OwnedSql,_=>"c.name COLLATE NOCASE"};
        var order=primary+direction+",c.name COLLATE NOCASE,c.id";
        page.CommandText = query.UniqueNames
            ? $"WITH matched AS (SELECT c.*,{OwnedSql} AS owned_count FROM cards c WHERE {predicate}), ranked AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY name COLLATE NOCASE ORDER BY id) AS rank FROM matched) SELECT c.data,c.owned_count FROM ranked c WHERE c.rank=1 ORDER BY {order} LIMIT $limit OFFSET $offset"
            : $"SELECT c.data,{OwnedSql} FROM cards c WHERE {predicate} ORDER BY {order} LIMIT $limit OFFSET $offset";
        page.Parameters.AddWithValue("$limit", query.Limit); page.Parameters.AddWithValue("$offset", query.Offset);
        using var pageCancellation = cancellationToken.Register(page.Cancel);
        using var reader = page.ExecuteReader(); var result = new List<CatalogCard>();
        while (reader.Read()) result.Add(JsonSerializer.Deserialize<CatalogCard>(reader.GetString(0), Json)! with { Owned = reader.GetInt32(1) });
        return new(result.ToArray(), total, query.Offset, query.Limit);
    }

    public CatalogCard? Get(string id)
    {
        using var db = Open(); using var command = Command(db, $"SELECT c.data,{OwnedSql} FROM cards c WHERE c.id=$id", ("$id", id));
        using var reader = command.ExecuteReader();
        return reader.Read() ? JsonSerializer.Deserialize<CatalogCard>(reader.GetString(0), Json)! with { Owned = reader.GetInt32(1) } : null;
    }
    public int Owned(CatalogCard card) => Get(card.Id)?.Owned ?? 0;
    public CatalogStatus Status()
    {
        using var db = Open(); using var count = Command(db, "SELECT COUNT(*) FROM cards WHERE active=1");
        using var inventory = Command(db, "SELECT SUM(quantity) FROM inventory");
        using var updated = Command(db, "SELECT value FROM settings WHERE key='catalog_updated'");
        using var engine = Command(db,"SELECT value FROM settings WHERE key='engine_catalog_pin'");
        var timestamp = updated.ExecuteScalar() as string;
        var owned=inventory.ExecuteScalar();return new(Convert.ToInt32(count.ExecuteScalar()),owned is null or DBNull?0:Convert.ToInt32(owned),engine.ExecuteScalar() is string?"Pinned XMage catalog and preserved local inventory":timestamp is null ? "Offline mock fallback" : "Scryfall bulk (local SQLite)", timestamp);
    }
    private static string EscapeLike(string value) => value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
