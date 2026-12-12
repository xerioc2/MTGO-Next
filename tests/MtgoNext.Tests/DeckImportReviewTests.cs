using System.Text.Json;
using MtgoNext.Data;
using MtgoNext.Domain;
using Xunit;

public sealed class DeckImportReviewTests : IDisposable
{
    readonly string root=Path.Combine(Path.GetTempPath(),"mtgo-import-review-"+Guid.NewGuid());
    LocalStore Catalog(){
        Directory.CreateDirectory(root);var file=Path.Combine(root,"cards.ndjson");
        CatalogCard Card(string id,string name,string number)=>new("xmage:tst:"+number,null,name,"",0,[],[],"Land","","tst",number,"common",[],[],[],"normal","en","",[],null,false,null,"xmage");
        File.WriteAllLines(file,new[]{JsonSerializer.Serialize(new{version=1,pin="test",source="xmage"})}.Concat(new[]{Card("one","Forest","1"),Card("two","Forest","2"),Card("leader","Omnath, Locus of Mana","3")}.Select(c=>JsonSerializer.Serialize(c,new JsonSerializerOptions(JsonSerializerDefaults.Web)))));
        var store=new LocalStore(Path.Combine(root,"library.sqlite"));store.ImportEngineCatalog(file);return store;
    }
    [Theory]
    [InlineData("4 Forest (TST) 1\n\nSideboard\n2 Forest (TST) 2")]
    [InlineData("Deck\n4 Forest (TST) 1\nSideboard\n2 Forest (TST) 2")]
    [InlineData("NAME:XMage\n4 [TST:1] Forest\nSB: 2 [TST:2] Forest")]
    [InlineData("4 Forest (TST) 1 *F*\nSB: 2 Forest (TST) 2")]
    [InlineData("4x Forest (TST) 1 [Land] ^Green,#008800^\n2x Forest (TST) 2 [Sideboard]")]
    public void PracticalTextVariantsPreservePrintingsAndRegions(string text){var review=DeckText.Review(text,Catalog());Assert.True(review.CanImport);Assert.Equal(4,review.Main);Assert.Equal(2,review.Sideboard);Assert.Equal("xmage:tst:1",review.Entries[0].CardId);Assert.Equal("xmage:tst:2",review.Entries[1].CardId);}
    [Fact] public void ReviewCollectsErrorsWithoutSavingOrSubstitutingPrintings(){var store=Catalog();var review=DeckText.Review("0 Forest\n1 No Such Card\n1 Forest (TST) 99\n1 Forest (TST)",store);Assert.False(review.CanImport);Assert.Equal(new[]{"quantity","card_unavailable","printing_unavailable","ambiguous_printing"},review.Issues.Select(i=>i.Code));Assert.Empty(review.Entries);Assert.Empty(store.ReadLibrary().Decks);Assert.Throws<ArgumentException>(()=>DeckText.Parse("1 Forest (TST) 99",store));}
    [Fact] public void RoleTagsAreExplicitAndMaybeboardCannotBecomePlayable(){var store=Catalog();var review=DeckText.Review("1 Omnath, Locus of Mana (TST) 3 *CMDR*\n99 Forest (TST) 1",store);Assert.True(review.CanImport);Assert.Equal("commander",review.Entries[0].Role);Assert.Equal(99,review.Main);Assert.Equal(1,review.Special);Assert.False(DeckText.Review("1 Forest [Maybeboard]",store).CanImport);Assert.False(DeckText.Review("Sideboard\n1 Omnath, Locus of Mana *CMDR*",store).CanImport);}
    [Fact] public void MtgoBlankLineInterpretationRequiresExplicitSyntaxAndDoesNotInventCommanders(){var store=Catalog();const string text="4 Forest (TST) 1\n\n1 Omnath, Locus of Mana (TST) 3";var explicitList=DeckText.Review(text,store);Assert.Equal(5,explicitList.Main);var mtgo=DeckText.Review(text,store,"mtgo");Assert.True(mtgo.CanImport);Assert.Equal(4,mtgo.Main);Assert.Equal(1,mtgo.Sideboard);Assert.Equal(0,mtgo.Special);Assert.False(DeckText.Review("Deck\n4 Forest",store,"mtgo").CanImport);Assert.False(DeckText.Review(text+"\n\n1 Forest",store,"mtgo").CanImport);Assert.False(DeckText.Review(text,store,"guess").CanImport);Assert.False(DeckText.Review(null,store).CanImport);}
    [Fact] public void UnqualifiedNamesExposeTheirDefaultAndExportRoundTrips(){var store=Catalog();var review=DeckText.Review("\uFEFF1 Forest",store);Assert.True(review.CanImport);Assert.Contains(review.Issues,i=>i.Code=="default_printing");var saved=store.CreateWithEntries("kept","Modern","",review.Entries);Assert.Equal(review.Entries,DeckText.Parse(DeckText.Export(saved,store,true),store));Assert.Equal(saved.Id,store.ReadLibrary().Decks.Single().Id);Assert.Equal(saved.Revision,store.ReadLibrary().Decks.Single().Revision);Assert.Equal(saved.Entries,store.ReadLibrary().Decks.Single().Entries);}
    public void Dispose(){if(Directory.Exists(root))Directory.Delete(root,true);}
}
