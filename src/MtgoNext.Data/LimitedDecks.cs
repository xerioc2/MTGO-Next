using System.Collections.Immutable;
using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Domain;
namespace MtgoNext.Data;

public sealed partial class LocalStore : ILimitedDeckArchive
{
    public ImmutableArray<LimitedDeckArchive> ReadLimitedDecks()
    {
        using var db=Open();using var command=Command(db,"SELECT data FROM limited_deck_archives ORDER BY saved_at DESC,id LIMIT 500");using var reader=command.ExecuteReader();var result=ImmutableArray.CreateBuilder<LimitedDeckArchive>();while(reader.Read())result.Add(JsonSerializer.Deserialize<LimitedDeckArchive>(reader.GetString(0),Json)??throw new InvalidDataException("Invalid local Limited deck copy"));return result.ToImmutable();
    }
    public LimitedDeckArchive SaveLimitedDeck(LimitedDeckArchive deck)
    {
        if(deck.Id==Guid.Empty||string.IsNullOrWhiteSpace(deck.Name)||deck.Name.Length>120||deck.Pool.IsDefaultOrEmpty||deck.Basics.IsDefault)throw new ArgumentException("Invalid local Limited deck record");
        using var db=Open();using(var prior=Command(db,"SELECT data FROM limited_deck_archives WHERE id=$id",("$id",deck.Id.ToString()))){if(prior.ExecuteScalar() is string json){var old=JsonSerializer.Deserialize<LimitedDeckArchive>(json,Json)!;if(JsonSerializer.Serialize(old with{SavedAt=deck.SavedAt},Json)!=JsonSerializer.Serialize(deck,Json))throw new ArgumentException("Deck copy ID was reused with different content");return old;}}
        using var command=Command(db,"INSERT INTO limited_deck_archives(id,saved_at,data) VALUES($id,$at,$data)",("$id",deck.Id.ToString()),("$at",deck.SavedAt.ToString("O")),("$data",JsonSerializer.Serialize(deck,Json)));command.ExecuteNonQuery();return deck;
    }
}
