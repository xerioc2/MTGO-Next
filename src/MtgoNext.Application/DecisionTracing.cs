namespace MtgoNext.Application;

public sealed record DecisionTraceEntry(DateTimeOffset At,string Stage,string? SessionId,string? GameId,string? PlayerId,string? DecisionId,long Revision,string? CommandId,string Status,int Count=0);
public interface IDecisionTrace
{
    bool Enabled { get; }
    void Write(DecisionTraceEntry entry);
}
