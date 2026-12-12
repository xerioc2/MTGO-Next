namespace MtgoNext.Domain;

public record CardFace(string Name, string ManaCost, string TypeLine, string OracleText,
    string[] Colors, Dictionary<string, string> Images);
public record CatalogCard(string Id, string? OracleId, string Name, string ManaCost, double ManaValue,
    string[] Colors, string[] ColorIdentity, string TypeLine, string OracleText, string SetCode,
    string CollectorNumber, string Rarity, Dictionary<string, string> Legalities,
    Dictionary<string, string> Images, CardFace[] Faces, string Layout, string Language,
    string ReleasedAt, string[] Finishes, string? Artist, bool Digital, long? MtgoId,
    string Source, int Owned = 0);
public record CatalogQuery(string Search = "", string Color = "", string Type = "", string Set = "",
    string Rarity = "", string Format = "", bool OwnedOnly = false, string Sort = "name", int Offset = 0, int Limit = 100,
    string OracleId = "",string Source="",bool UniqueNames=false,double? MinMana=null,double? MaxMana=null,bool Descending=false);
public record CatalogPage(CatalogCard[] Items, int Total, int Offset, int Limit);
public record CatalogStatus(int Cards, int OwnedCards, string Source, string? UpdatedAt);
public record LibraryDeck(Guid Id, string Name, string Format, string Description, bool Favorite,
    DeckEntry[] Entries, long Revision, string UpdatedAt);
public record DeckLibrary(LibraryDeck[] Decks, Guid? ActiveId);
public record DeckImport(string Text, string Name,string Format="Modern",string Syntax="auto");
public record CatalogImportResult(int Imported, string UpdatedAt);
public record CardLookup(string Id);
public record DeckDelete(long Revision);
public record DeckCreate(string Name,string Format);
public record DeckImportIssue(int Line,string Code,string Message,string Severity="error");
public record DeckImportReview(DeckEntry[] Entries,DeckImportIssue[] Issues,int Main,int Sideboard,int Special)
{
    public bool CanImport => Entries.Length>0&&!Issues.Any(i=>i.Severity=="error");
}
public record DeckPreflightRequest(Guid DeckId,long DeckRevision,string Format);
public record DeckPreflightResult(int ProtocolVersion,string SessionId,string Format,bool Valid,string Error,string EngineVersion,string CheckedAt);
