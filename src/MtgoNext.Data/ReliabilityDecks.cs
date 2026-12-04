using MtgoNext.Domain;
namespace MtgoNext.Data;
public sealed partial class LocalStore
{
    public void SeedReliabilityDecks()
    {
        var blue=new[]{"Counterspell","Mana Leak","Cancel","Unsummon","Opt","Serum Visions","Wind Drake","Air Elemental","Horned Turtle"};
        var mill=new[]{"Hedron Crab","Ruin Crab","Tome Scour","Mind Sculpt","Glimpse the Unthinkable","Archive Trap","Surgical Extraction","Opt","Thought Scour"};
        var names=blue.Concat(mill).Concat(new[]{"Island","Swamp","Evolving Wilds","Negate","Dispel"}).Distinct().ToArray();
        string Id(string name)=>"m26-"+Array.IndexOf(names,name);
        Seed(names.Select(name=>new CollectionCard(Id(name),name,new[]{"Island","Swamp","Evolving Wilds"}.Contains(name)?"Land":"Card","Colorless",40)));
        using var db=Open();using var tx=db.BeginTransaction();using var marker=Command(db,"SELECT value FROM settings WHERE key='m26_decks_seeded'");if(marker.ExecuteScalar() is not null)return;
        foreach(var kind in new[]{"blue control","mill"}){
            var entries=(kind=="mill"?mill:blue).Select(name=>new DeckEntry(Id(name),4,false)).ToList();
            if(kind=="mill"){entries.Add(new(Id("Island"),12,false));entries.Add(new(Id("Swamp"),8,false));entries.Add(new(Id("Evolving Wilds"),4,false));}
            else entries.Add(new(Id("Island"),24,false));
            entries.Add(new(Id("Island"),7,true));entries.Add(new(Id("Negate"),4,true));entries.Add(new(Id("Dispel"),4,true));
            var deck=new LibraryDeck(Guid.NewGuid(),"Modern "+kind+" starter","Modern","Local reliability/decision coverage list. Engine validates card support and construction; original placeholder artwork.",false,entries.ToArray(),1,DateTimeOffset.UtcNow.ToString("O"));Validate(deck);InsertDeck(db,deck);
        }
        using var done=Command(db,"INSERT INTO settings VALUES('m26_decks_seeded','1')");done.ExecuteNonQuery();tx.Commit();
    }
}
