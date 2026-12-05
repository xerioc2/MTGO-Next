using MtgoNext.Domain;

namespace MtgoNext.Application;

public interface ICardCatalog
{
    CatalogPage Search(CatalogQuery query, CancellationToken cancellationToken = default);
    CatalogCard? Get(string id);
    CatalogStatus Status();
    CatalogCard? FindName(string name,string set="",string number="") => Search(new CatalogQuery(Search:name,Set:set,Limit:200)).Items.FirstOrDefault(c=>c.Name.Equals(name,StringComparison.OrdinalIgnoreCase)&&(number.Length==0||c.CollectorNumber==number));
}
public interface IInventoryProvider { int Owned(CatalogCard card); }
public interface IDeckLibrary
{
    DeckLibrary ReadLibrary();
    LibraryDeck Save(LibraryDeck deck);
    LibraryDeck Create(string name);
    LibraryDeck Duplicate(Guid id);
    void Delete(Guid id, long revision);
    void SetActive(Guid id);
}
public sealed class RevisionConflictException(string message) : Exception(message);
