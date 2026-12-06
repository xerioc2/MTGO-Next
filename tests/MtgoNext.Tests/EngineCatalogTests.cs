using System.Text.Json;
using MtgoNext.Data;
using MtgoNext.Domain;
using Xunit;

public sealed class EngineCatalogTests : IDisposable
{
    private readonly string root=Path.Combine(Path.GetTempPath(),"mtgo-engine-catalog-"+Guid.NewGuid());
    private static readonly JsonSerializerOptions Json=new(JsonSerializerDefaults.Web);
    private LocalStore Store()=>new(Path.Combine(root,"library.sqlite"));
    private static CatalogCard Card(string number,string name="Fireblast")=>new("xmage:vis:"+number,null,name,"{4}{R}{R}",6,["R"],["R"],"Instant","You may sacrifice two Mountains rather than pay this spell's mana cost.","vis",number,"common",[],[],[],"normal","en","",[],null,false,null,"xmage");
    private string Export(string pin,params CatalogCard[] cards){Directory.CreateDirectory(root);var file=Path.Combine(root,"cards.ndjson");File.WriteAllLines(file,new[]{JsonSerializer.Serialize(new{version=1,pin,source="xmage"})}.Concat(cards.Select(c=>JsonSerializer.Serialize(c,Json))));return file;}
    [Fact] public void NativeRefreshPreservesInventorySavedDeckIdentityAndInactivePrintings()
    {
        var store=Store();store.Seed([new("old","Mountain","Land","Red",19)]);store.SeedPlayableDecks();var deck=store.ReadLibrary().Decks.Single();
        Assert.Equal(2,store.ImportEngineCatalog(Export("one",Card("1"),Card("2"))));
        Assert.Equal(19,store.Get("old")!.Owned);Assert.Equal(deck.Id,store.ReadLibrary().Decks.Single().Id);
        Assert.Equal(0,store.ImportEngineCatalog(Export("one",Card("1"))));
        Assert.Equal(1,store.ImportEngineCatalog(Export("two",Card("2"))));
        Assert.NotNull(store.Get("xmage:vis:1"));Assert.Single(store.Search(new(Source:"xmage")).Items);
    }
    [Fact] public void ExactPrintingLookupIsNotLimitedToTheFirstSearchPageAndImportsNativeDeckSyntax()
    {
        var store=Store();store.ImportEngineCatalog(Export("printings",Enumerable.Range(1,240).Select(n=>Card(n.ToString())).ToArray()));
        var entries=DeckText.Parse("NAME:Native deck\nDeck\n4 [VIS:239] Fireblast\nSideboard\n2 Fireblast (VIS) 240",store);
        Assert.Equal("xmage:vis:239",entries[0].CardId);Assert.True(entries[1].Sideboard);Assert.Equal("xmage:vis:240",entries[1].CardId);
        Assert.Contains("(VIS) 239",DeckText.Export(store.CreateWithEntries("Native","Pauper","",entries),store,true));
    }
    [Fact] public void DeduplicatedSearchRetainsFiltersAndCorruptRefreshRollsBack()
    {
        var store=Store();store.ImportEngineCatalog(Export("one",Card("1"),Card("2"),Card("3","Lightning Bolt")));
        var page=store.Search(new(Search:"Fire",Color:"R",Type:"Instant",Set:"vis",Source:"xmage",UniqueNames:true));Assert.Single(page.Items);Assert.Equal(1,page.Total);
        Assert.Throws<InvalidDataException>(()=>store.ImportEngineCatalog(Export("bad",Card("4") with{Images=new(){{"normal","https://unapproved.invalid/art"}}})));
        Assert.Equal(3,store.Search(new(Source:"xmage")).Total);Assert.Null(store.Get("xmage:vis:4"));
    }
    [Fact] public void ManaAndRaritySortingRespectDeduplicationAndBounds()
    {
        var store=Store();store.ImportEngineCatalog(Export("sorting",Card("1","Low") with{ManaValue=1,Rarity="rare"},Card("2","High") with{ManaValue=8,Rarity="common"},Card("3","Middle") with{ManaValue=3,Rarity="uncommon"},Card("4","Low") with{ManaValue=1,Rarity="rare"}));
        Assert.Equal(new[]{"High","Middle","Low"},store.Search(new(Source:"xmage",UniqueNames:true,Sort:"mana",Descending:true)).Items.Select(c=>c.Name));
        Assert.Equal(new[]{"High","Middle","Low"},store.Search(new(Source:"xmage",UniqueNames:true,Sort:"rarity")).Items.Select(c=>c.Name));
        Assert.Equal("Middle",Assert.Single(store.Search(new(Source:"xmage",MinMana:2,MaxMana:4)).Items).Name);
        Assert.Throws<ArgumentException>(()=>store.Search(new(MinMana:5,MaxMana:1)));
        Assert.Throws<ArgumentException>(()=>store.Search(new(MinMana:double.NaN)));
        Assert.Throws<ArgumentException>(()=>store.Search(new(MaxMana:double.PositiveInfinity)));
        Assert.Equal(4,store.Search(new(Source:"xmage",Sort:"mana; DROP TABLE cards")).Total);
    }
    [Fact] public void QuantitySortingWorksForDeduplicatedNativeCatalogWithoutInventingOwnership()
    {
        var store=Store();store.Seed([new("xmage:vis:1","Fireblast","Instant","Red",5)]);store.ImportEngineCatalog(Export("counts",Card("1"),Card("2"),Card("3","Lightning Bolt")));
        var page=store.Search(new(Source:"xmage",UniqueNames:true,Sort:"quantity",Descending:true));
        Assert.Equal("Fireblast",page.Items[0].Name);Assert.Equal(5,page.Items[0].Owned);Assert.Equal(0,page.Items[1].Owned);
    }
    public void Dispose(){if(Directory.Exists(root))Directory.Delete(root,true);}
}
