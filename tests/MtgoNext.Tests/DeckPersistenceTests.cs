using MtgoNext.Domain;
using MtgoNext.Mock;
using Xunit;

public sealed class DeckPersistenceTests : IDisposable
{
    private readonly string directory = Path.Combine(Path.GetTempPath(), "mtgo-next-test-" + Guid.NewGuid());
    private string DeckPath => Path.Combine(directory, "deck.json");
    private ReplayAdapter Create() => new(Path.Combine(AppContext.BaseDirectory, "match.json"), DeckPath);

    [Fact]
    public void SavedDeckSurvivesNewAdapterInstance()
    {
        var adapter = Create();
        adapter.SaveDeck(new Deck("Local deck", [new("spark", 2, false), new("spark", 2, true)]));
        var restored = Create().ReadDeck();
        Assert.Equal("Local deck", restored.Name);
        Assert.Collection(restored.Entries, entry => Assert.False(entry.Sideboard), entry => Assert.True(entry.Sideboard));
    }

    [Fact]
    public void InvalidSaveDoesNotOverwriteValidDeck()
    {
        var adapter = Create();
        adapter.SaveDeck(new Deck("Keep me", [new("spark", 4, false)]));
        Assert.Throws<ArgumentException>(() => adapter.SaveDeck(new Deck("Too many", [new("spark", 4, false),new("spark", 1, true)])));
        Assert.Equal("Keep me", Create().ReadDeck().Name);
    }

    [Fact]
    public void CorruptFileIsPreservedAndReported()
    {
        Directory.CreateDirectory(directory);
        File.WriteAllText(DeckPath, "invalid json");
        Assert.Throws<System.Text.Json.JsonException>(() => Create());
        Assert.Equal("invalid json", File.ReadAllText(DeckPath));
    }

    public void Dispose()
    {
        // Only remove known files created by this test; no recursive directory removal.
        if (File.Exists(DeckPath)) File.Delete(DeckPath);
        if (Directory.Exists(directory)) Directory.Delete(directory);
    }
}
