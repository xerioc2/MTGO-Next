using MtgoNext.Domain;

namespace MtgoNext.Application;

public interface ICardCatalog
{
    CatalogPage Search(CatalogQuery query, CancellationToken cancellationToken = default);
    CatalogCard? Get(string id);
    CatalogStatus Status();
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
