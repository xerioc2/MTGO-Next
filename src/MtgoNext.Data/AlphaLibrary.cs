using MtgoNext.Domain;
namespace MtgoNext.Data;
public sealed partial class LocalStore {
    public void SeedPlayableDecks() {
        var names=new[]{"Raging Goblin","Goblin Piker","Hill Giant","Lightning Bolt","Shock","Lava Axe","Volcanic Hammer","Incinerate","Spark Elemental"};
        Seed(names.Select((name,i)=>new CollectionCard("m25-red-"+i,name,i<3||i==8?"Creature":i is 3 or 4 or 7?"Instant":"Sorcery","Red",4)));
        Seed([new("m25-mountain","Mountain","Land","Colorless",40),new("m25-side-shatter","Shatter","Instant","Red",4),new("m25-side-goblin","Goblin Balloon Brigade","Creature","Red",4)]);
        using var db=Open();using var tx=db.BeginTransaction();
        using var marker=Command(db,"SELECT value FROM settings WHERE key='m25_example_seeded'");if(marker.ExecuteScalar() is not null)return;
        var entries=names.Select((_,i)=>new DeckEntry("m25-red-"+i,4,false)).Append(new("m25-mountain",24,false)).Concat(new[]{new DeckEntry("m25-side-shatter",4,true),new("m25-side-goblin",4,true),new("m25-mountain",7,true)}).ToArray();
        var deck=new LibraryDeck(Guid.NewGuid(),"Modern red starter","Modern","Local practice deck; original placeholder artwork. XMage validates format and implementation at start.",false,entries,1,DateTimeOffset.UtcNow.ToString("O"));
        Validate(deck);InsertDeck(db,deck);using var done=Command(db,"INSERT INTO settings VALUES('m25_example_seeded',$id)",("$id",deck.Id.ToString()));done.ExecuteNonQuery();tx.Commit();
    }
}
