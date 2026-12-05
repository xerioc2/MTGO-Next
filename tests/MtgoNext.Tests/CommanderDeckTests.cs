using System.Text.Json;
using MtgoNext.Data;
using MtgoNext.Domain;
using MtgoNext.XMage;
using Xunit;

public sealed class CommanderDeckTests : IDisposable
{
    private readonly string root=Path.Combine(Path.GetTempPath(),"mtgo-roles-"+Guid.NewGuid());
    private LocalStore Store(){var store=new LocalStore(Path.Combine(root,"library.sqlite"));store.Seed([new("rog","Rograkh, Son of Rohgahh","Legendary Creature","Red",1),new("ked","Kediss, Emberclaw Familiar","Legendary Creature","Red",1),new("bg","Master Chef","Legendary Enchantment","Green",1),new("land","Mountain","Land","Red",38)]);return store;}
    [Fact] public void MultipleCommanderAndSpecialRolesRoundTripWithoutBecomingOrdinarySideboard()
    {
        var store=Store();var parsed=DeckText.Parse("Commander\n1 Rograkh, Son of Rohgahh\n1 Kediss, Emberclaw Familiar\nBackground\n1 Master Chef\nDeck\n97 Mountain",store);
        Assert.Equal(2,parsed.Count(e=>DeckRoles.Region(e)=="commander"));Assert.Single(parsed,e=>DeckRoles.Region(e)=="background");Assert.All(parsed,e=>Assert.False(e.Sideboard));
        var saved=store.CreateWithEntries("Role interchange","Commander","Not a claim of a legal combination",parsed);var exported=DeckText.Export(saved,store,true);Assert.Equal(parsed,DeckText.Parse(exported,store));
        Assert.Equal(JsonSerializer.Serialize(saved),JsonSerializer.Serialize(store.ReadLibrary().Decks.Single()));Assert.Equal(38,store.Get("land")!.Owned);
    }
    [Fact] public void LegacyJsonKeepsItsRegionsAndNeedsNoDestructiveMigration()
    {
        var entries=JsonSerializer.Deserialize<DeckEntry[]>("[{\"cardId\":\"land\",\"quantity\":60,\"sideboard\":false},{\"cardId\":\"rog\",\"quantity\":1,\"sideboard\":true}]",new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        Assert.Equal("main",DeckRoles.Region(entries[0]));Assert.Equal("sideboard",DeckRoles.Region(entries[1]));Assert.Null(entries[1].Role);
        var store=Store();var deck=store.CreateWithEntries("Old constructed","Modern","",entries);Assert.Equal(deck.Entries,store.ReadLibrary().Decks.Single().Entries);
    }
    [Fact] public void ExplicitRoleIdentityIsPreservedThroughOptimisticSaveAndDuplicate()
    {
        var store=Store();var original=store.CreateWithEntries("Partners","Commander","",[new("rog",1,false,"commander"),new("ked",1,false,"commander"),new("land",98,false)]);
        var saved=store.Save(original with{Name="My partners"});var copy=store.Duplicate(saved.Id);Assert.Equal(saved.Entries,copy.Entries);Assert.NotEqual(saved.Id,copy.Id);
        Assert.Throws<MtgoNext.Application.RevisionConflictException>(()=>store.Save(original));
        Assert.Throws<ArgumentException>(()=>store.Save(saved with{Entries=[new("rog",1,true,"commander")]}));
        Assert.Throws<ArgumentException>(()=>store.Save(saved with{Entries=[new("rog",1,false,"invented")]}));
    }
    [Fact] public void FourPlayerProjectionRejectsEveryOtherPrivateHandAndInvalidSeatOrder()
    {
        var players=new[]{new Player("me","You",40,300,[],1),new Player("a","A",40,300,[],2),new Player("b","B",40,300,[],3),new Player("c","C",40,300,[],4)};
        var state=new GameSnapshot("game",1,"Native query",1,"Main","b","c","connected",[..players],[],[],[],[],[],SeatOrder:["me","a","b","c"]);
        XMageAdapter.ValidateProjection(state);
        foreach(var other in players.Skip(1))Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Cards=[new("hidden","Secret",other.Id,other.Id,"hand",true)]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{SeatOrder=["me","a","b","b"]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Players=[players[0],players[1],players[2],players[2]]}));
    }
    public void Dispose(){if(Directory.Exists(root))Directory.Delete(root,true);}
}
