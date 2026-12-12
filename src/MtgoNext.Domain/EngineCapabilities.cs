using System.Collections.Immutable;
namespace MtgoNext.Domain;
public record NativeCallbackCapability(string Method,string NativeType,string Availability,string Reason,bool CanComeInAnyOrder,bool IgnoreOutdated);
public record NativeFormatCapability(string Name,string Availability,string Reason);
public record NativeGameCapability(string Name,int MinPlayers,int MaxPlayers,int Teams,int PlayersPerTeam,string Availability);
public record NativeTournamentCapability(string Name,int MinPlayers,int MaxPlayers,bool Draft,bool Limited,string Availability);
public record EngineCapabilities(int ProtocolVersion,string SessionId,bool PlayerMode,int CallbackCount,
 ImmutableArray<NativeCallbackCapability> Callbacks,ImmutableArray<NativeFormatCapability> Formats,
 ImmutableArray<NativeGameCapability> GameTypes,ImmutableArray<NativeTournamentCapability> Tournaments,ImmutableArray<string> DraftCubes,bool PriorityPreferences=false,string EngineVersion="");
