using System.Text.Json;
using MtgoNext.Domain;

namespace MtgoNext.Data;

public sealed partial class LocalStore
{
    // Trusted, manifest-verified build asset, not a browser-supplied file/path. Inventory/decks are untouched.
    public int ImportEngineCatalog(string path)
    {
        using var input=new StreamReader(path);
        using var header=JsonDocument.Parse(input.ReadLine()??throw new InvalidDataException("Empty engine catalog"));
        if(header.RootElement.GetProperty("version").GetInt32()!=1||header.RootElement.GetProperty("source").GetString()!="xmage")throw new InvalidDataException("Unsupported engine catalog");
        var pin=header.RootElement.GetProperty("pin").GetString()??throw new InvalidDataException("Missing engine catalog pin");
        using var db=Open();using var tx=db.BeginTransaction();
        using(var stamp=Command(db,"SELECT value FROM settings WHERE key='engine_catalog_pin'"))if((string?)stamp.ExecuteScalar()==pin)return 0;
        using(var old=Command(db,"UPDATE cards SET active=0 WHERE source='xmage'"))old.ExecuteNonQuery();
        using(var fts=Command(db,"DELETE FROM card_search WHERE id IN (SELECT id FROM cards WHERE source='xmage')"))fts.ExecuteNonQuery();
        using var insert=Command(db,"""
            INSERT INTO cards VALUES($id,NULL,$name,$mana,$colors,$type,$set,$rarity,'xmage',1,$data)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name,mana_value=excluded.mana_value,colors=excluded.colors,
            type_line=excluded.type_line,set_code=excluded.set_code,rarity=excluded.rarity,source='xmage',active=1,data=excluded.data
            """,("$id",""),("$name",""),("$mana",0),("$colors",""),("$type",""),("$set",""),("$rarity",""),("$data",""));
        using var add=Command(db,"INSERT INTO card_search VALUES($id,$name)",("$id",""),("$name",""));
        insert.Prepare();add.Prepare();int count=0;
        while(input.ReadLine() is { } line){
            var card=JsonSerializer.Deserialize<CatalogCard>(line,Json)??throw new InvalidDataException("Invalid engine card");
            if(card.Source!="xmage"||!card.Id.StartsWith("xmage:",StringComparison.Ordinal)||card.Id.Length>150||string.IsNullOrWhiteSpace(card.Name)||card.Name.Length>200||card.Images.Count!=0||card.Faces.Any(f=>f.Images.Count!=0))throw new InvalidDataException("Invalid engine catalog projection");
            insert.Parameters["$id"].Value=card.Id;insert.Parameters["$name"].Value=card.Name;insert.Parameters["$mana"].Value=card.ManaValue;
            insert.Parameters["$colors"].Value=string.Join(',',card.Colors);insert.Parameters["$type"].Value=card.TypeLine;insert.Parameters["$set"].Value=card.SetCode;insert.Parameters["$rarity"].Value=card.Rarity;insert.Parameters["$data"].Value=line;insert.ExecuteNonQuery();
            add.Parameters["$id"].Value=card.Id;add.Parameters["$name"].Value=card.Name;add.ExecuteNonQuery();count++;
        }
        if(count==0)throw new InvalidDataException("No implemented engine cards; previous catalog preserved");
        using(var stamp=Command(db,"INSERT INTO settings VALUES('engine_catalog_pin',$pin) ON CONFLICT(key) DO UPDATE SET value=excluded.value",("$pin",pin)))stamp.ExecuteNonQuery();
        tx.Commit();return count;
    }
    public CatalogCard? FindName(string name,string set="",string number="")
    {
        using var db=Open();using var command=Command(db,"""
            SELECT data FROM cards WHERE active=1 AND name=$name COLLATE NOCASE
            AND ($set='' OR set_code=$set) AND ($number='' OR json_extract(data,'$.collectorNumber')=$number)
            ORDER BY CASE source WHEN 'xmage' THEN 0 WHEN 'scryfall' THEN 1 ELSE 2 END,id LIMIT 1
            """,("$name",name),("$set",set.ToLowerInvariant()),("$number",number));
        return command.ExecuteScalar() is string json?JsonSerializer.Deserialize<CatalogCard>(json,Json):null;
    }
}
