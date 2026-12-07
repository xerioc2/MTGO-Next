namespace MtgoNext.Domain;

// Gateway contracts contain application identities and public table metadata, never native credentials.
public record MultiplayerIdentity(int ProtocolVersion,Guid PlayerId,string DisplayName,DateTimeOffset ExpiresUtc,string ServiceRunId="");
public record MultiplayerDeck(Guid Id,long Revision,EngineDeckEntry[] Entries);
public record MultiplayerCreate(Guid Id,int ProtocolVersion,string Format,int PlayerCount,MultiplayerDeck Deck);
public record MultiplayerJoin(Guid Id,int ProtocolVersion,string Invite,MultiplayerDeck Deck);
public record MultiplayerControl(Guid Id,int ProtocolVersion,Guid TableId,long ExpectedRevision,string Operation);
public record MultiplayerSlot(Guid PlayerId,string DisplayName,bool Ready,bool Connected,bool DeckSubmitted,bool You,bool QuitRequested=false);
public record MultiplayerTable(int ProtocolVersion,Guid Id,long Revision,string Format,int PlayerCount,Guid OwnerId,
 string Status,MultiplayerSlot[] Players,string? Invite,DateTimeOffset? InviteExpiresUtc,string? Result,string? Error);
public record MultiplayerLobby(int ProtocolVersion,MultiplayerIdentity? Identity,MultiplayerTable? Table,string[] Formats,
 bool Connected,string? Error=null);
public record MultiplayerResult(bool Accepted,string? Error,MultiplayerLobby? Lobby);
public record MultiplayerInvitePreview(int ProtocolVersion,string Format,int PlayerCount,int OpenSeats,DateTimeOffset ExpiresUtc);
public record MultiplayerPreviewRequest(int ProtocolVersion,string Invite);
public record MultiplayerConnectionSummary(string Address,string Fingerprint,DateTimeOffset ExpiresUtc,string ServiceRunId);
public record MultiplayerConnectionCheck(int ProtocolVersion,bool Succeeded,string Code,string Message,string Address,string? ServiceRunId=null);
