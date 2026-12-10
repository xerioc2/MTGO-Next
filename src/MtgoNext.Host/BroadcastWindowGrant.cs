namespace MtgoNext.Host.Security;
public record BroadcastWindowGrant(Guid CompetitionId);
public record BroadcastWindowClose(string Cookie);
