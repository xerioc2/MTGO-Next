namespace MtgoNext.Application;

/// <summary>Published community seeding policy. Does not determine game results or Swiss pairings.</summary>
public static class CompetitionBracket
{
    public const int MaximumEntrants=8;
    // Larger calculations are tested design capacity, not enabled hosting capacity.
    public static int Rounds(int entrants)
    {
        if(entrants is <2 or >64)throw new ArgumentOutOfRangeException(nameof(entrants));
        var rounds=1;while((1<<rounds)<entrants)rounds++;return rounds;
    }
    public static (Guid First,Guid? Second)[] Seed(IReadOnlyList<Guid> entrants)
    {
        var size=1<<Rounds(entrants.Count);
        if(entrants.Any(id=>id==Guid.Empty)||entrants.Distinct().Count()!=entrants.Count)throw new ArgumentException("Bracket entrants must be distinct accounts.");
        int[] order=[1,2];for(var n=4;n<=size;n*=2)order=order.SelectMany(seed=>new[]{seed,n+1-seed}).ToArray();
        return order.Chunk(2).Select(pair=>{
            Guid? a=pair[0]<=entrants.Count?entrants[pair[0]-1]:null,b=pair[1]<=entrants.Count?entrants[pair[1]-1]:null;
            return (a??b??throw new InvalidOperationException("Empty bracket slot."),a is null?null:b);
        }).ToArray();
    }
    public static (Guid First,Guid? Second)[] Advance(IReadOnlyList<Guid> winners,int expected)
    {
        if(expected is <2 or >32||(expected&(expected-1))!=0||winners.Count!=expected||winners.Any(id=>id==Guid.Empty)||winners.Distinct().Count()!=expected)
            throw new InvalidDataException("The verified bracket cannot advance.");
        return winners.Chunk(2).Select(pair=>(pair[0],(Guid?)pair[1])).ToArray();
    }
}
