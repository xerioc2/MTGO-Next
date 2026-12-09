using MtgoNext.Domain;
namespace MtgoNext.Multiplayer.Server;

/// <summary>Shared result boundary. Only the native engine adapter supplies results; no HTTP result ingress exists.</summary>
public static class CompetitionResultAuthority {
 public static void Bound(CompetitionNativeResult r,CompetitionNativeBinding b,Guid first,Guid second,int winsNeeded){
  if(r.Games is { } games&&(games.Any(g=>!r.GameIds.Contains(g.GameId))||games.Select(g=>g.GameId).Distinct().Count()!=games.Length))throw new InvalidDataException("Per-game history does not belong to this native game lineage.");
  if(first==second||r.First!=first||r.Second!=second||r.TableId!=b.TableId||r.NativeTableId!=b.NativeTableId||r.Generation!=b.Generation||r.SessionId!=b.SessionId||r.GameIds.Length==0||r.GameIds.Any(string.IsNullOrWhiteSpace)||r.GameIds.Distinct().Count()!=r.GameIds.Length||r.FirstWins<0||r.SecondWins<0||Math.Max(r.FirstWins,r.SecondWins)!=winsNeeded||r.FirstWins==r.SecondWins||r.Winner!=(r.FirstWins>r.SecondWins?first:second)||string.IsNullOrWhiteSpace(r.Key))throw new InvalidDataException("The result does not match its authoritative native match binding.");
 }
 public static bool Claimed(ServiceDatabase db,string key)=>db.Competitions.Any(e=>e.Results.Any(r=>r.Native.Key==key))||db.Leagues.Any(e=>e.Matches.Any(m=>m.Result?.Key==key));
}
