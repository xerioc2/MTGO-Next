using Xunit;
using MtgoNext.Domain;
using MtgoNext.Mock;
using MtgoNext.Application;
using System.Collections.Immutable;
public class ReplayTests
{
    [Fact]
    public async Task MalformedDuplicateIsRejectedWithoutMutation()
    {
        var adapter = Create();
        var command = Next(adapter);
        Assert.True((await adapter.DispatchAsync(command, default)).Accepted);
        Assert.False((await adapter.DispatchAsync(command with { Choices = default }, default)).Accepted);
        Assert.Equal(2, adapter.Snapshot.Sequence);
    }
    static ReplayAdapter Create() => new(Path.Combine(AppContext.BaseDirectory, "match.json"));
    static GameCommand Next(ReplayAdapter a) => new(Guid.NewGuid(), a.Snapshot.GameId, a.Snapshot.Sequence, a.Snapshot.Actions[0].Id, a.Snapshot.Actions[0].Choices.Take(a.Snapshot.Actions[0].MinChoices).Select(c => c.Id).ToImmutableArray());
    [Fact] public async Task AllTwelveScenariosReplayAndRecover() { var a = Create(); var cursor = new StateCursor(); cursor.Apply(a.Snapshot, true); for (int i = 0; i < 12; i++) { var r = await a.DispatchAsync(Next(a), default); Assert.True(r.Accepted, r.Error); Assert.True(cursor.Apply(r.Snapshot, true)); Assert.False(cursor.NeedsSnapshot); } Assert.Equal("Replay complete", a.Snapshot.Scenario); }
    [Fact] public async Task DuplicateDoesNotAdvance() { var a = Create(); var c = Next(a); var first = await a.DispatchAsync(c, default); Assert.Equal(first, await a.DispatchAsync(c, default)); Assert.Equal(2, a.Snapshot.Sequence); Assert.False((await a.DispatchAsync(c with { ActionId = "other" }, default)).Accepted); }
    [Fact] public async Task RejectStaleAndUnknown() { var a = Create(); Assert.False((await a.DispatchAsync(Next(a) with { ExpectedSequence = 99 }, default)).Accepted); Assert.False((await a.DispatchAsync(Next(a) with { ActionId = "fabricated" }, default)).Accepted); Assert.Equal(1, a.Snapshot.Sequence); }
    [Fact] public void HiddenIdentityNeverLeavesAdapter() { Assert.All(Create().Snapshot.Cards.Where(c => !c.Visible), c => Assert.Null(c.Name)); }
    [Fact] public void GapRequiresSnapshot() { var s = Create().Snapshot; var c = new StateCursor(); c.Apply(s, true); Assert.False(c.Apply(s with { Sequence = 5 }, false)); Assert.True(c.NeedsSnapshot); Assert.True(c.Apply(s with { Sequence = 5 }, true)); Assert.False(c.Apply(s, true)); }
    [Fact] public async Task CancellationDoesNotMutate() { var a = Create(); await Assert.ThrowsAsync<OperationCanceledException>(() => a.DispatchAsync(Next(a), new CancellationToken(true))); Assert.Equal(1, a.Snapshot.Sequence); }
    [Fact] public void DeckRespectsOwnedQuantity() { var a = Create(); Assert.Throws<ArgumentException>(() => a.SaveDeck(new("Invalid", [new("scout", 5, false)]))); Assert.Single(a.SaveDeck(new("Valid", [new("scout", 1, false)])).Entries); }
    [Fact] public async Task InvalidTargetRejected() { var a = Create(); for (int i = 0; i < 7; i++) await a.DispatchAsync(Next(a), default); Assert.False((await a.DispatchAsync(Next(a) with { Choices = ["hidden-1"] }, default)).Accepted); }
    [Fact] public async Task ConcurrentCommandsAdvanceOnce() { var a = Create(); var c = Next(a); var results = await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => Task.Run(() => a.DispatchAsync(c with { Id = Guid.NewGuid() }, default)))); Assert.Single(results, r => r.Accepted); }
    [Fact] public async Task RepeatedSessionsRemainDeterministic() { for (int session = 0; session < 100; session++) { var a = Create(); for (int i = 0; i < 12; i++) Assert.True((await a.DispatchAsync(Next(a), default)).Accepted); Assert.Equal(14, a.Snapshot.Sequence); } }
}


