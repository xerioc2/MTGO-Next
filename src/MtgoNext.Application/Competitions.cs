using MtgoNext.Domain;
namespace MtgoNext.Application;

// Application-owned events, native-owned games. No Java objects or browser result claims.
public interface ICompetitionEngine {
 string LegalityVersion=>"test-engine-unversioned";
 bool LegacyLeagueLegalityCompatible=>false;
 Task<NativeDeckValidation> ValidateAsync(MultiplayerDeck deck,string format,CancellationToken ct);
 Task<NativeSwissResult> PairSwissAsync(NativeSwissRequest request,CancellationToken ct);
 Task<CompetitionNativeBinding> StartAsync(CompetitionNativeStart request,CancellationToken ct);
 Task<CompetitionNativeProgress> ReadAsync(CompetitionNativeBinding binding,Guid first,Guid second,int winsNeeded,CancellationToken ct);
 Task CloseAsync(CompetitionNativeBinding binding,CancellationToken ct);
}
