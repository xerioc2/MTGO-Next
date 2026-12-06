using System.Collections.Immutable;
using MtgoNext.Domain;
namespace MtgoNext.Application;

public static class LimitedDeckCopies
{
    public static LimitedDeckArchive Create(ArchiveLimitedDeck command,LimitedEvent state,DateTimeOffset savedAt)
    {
        if(command.Id==Guid.Empty||string.IsNullOrWhiteSpace(command.Name)||command.Name.Length>120||command.Cards.IsDefault||command.Cards.Length>1005||state.Pool.IsDefaultOrEmpty||state.Basics.IsDefault||state.EventId!=command.EventId||state.PlayerId!=command.PlayerId||state.PoolFingerprint!=command.PoolFingerprint)throw new ArgumentException("A deck copy requires the currently authorized event pool");
        if(command.Cards.Select(c=>c.Id).Distinct().Count()!=command.Cards.Length||command.Cards.Length!=state.Pool.Length+state.Basics.Length)throw new ArgumentException("Every owned pool/basic allocation must appear once");
        var values=command.Cards.ToDictionary(c=>c.Id,c=>c.Main);var pool=state.Pool.Select(c=>c with{Main=values.TryGetValue(c.Id,out var count)&&count>=0&&count<=c.Quantity?count:throw new ArgumentException("Deck copy exceeds the owned pool")}).ToImmutableArray();
        var basics=state.Basics.Select(c=>c with{Main=values.TryGetValue(c.Id,out var count)&&count>=0&&count<=250?count:throw new ArgumentException("Invalid basic land allocation")}).ToImmutableArray();
        if(pool.Sum(c=>c.Quantity)+basics.Sum(c=>c.Main)>1000)throw new ArgumentException("Deck copy exceeds this client's resource limit");
        return new(command.Id,command.Name.Trim(),savedAt,state.Configuration,command.EventId,command.PoolFingerprint,pool,basics);
    }
}
