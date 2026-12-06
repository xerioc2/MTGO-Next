using System.Collections.Immutable;
using System.Text.Json;
using MtgoNext.Application;
using MtgoNext.Data;
using MtgoNext.Domain;
using MtgoNext.XMage;
using Xunit;

public sealed class DraftTests
{
    static DraftCard Card()=>new(Guid.NewGuid().ToString(),"printing","Runeclaw Bear","M10","195","{1}{G}",2,["G"],["creature"],"Creature - Bear","common",[],"2","2");
    static DraftState State()=>new(1,"generation",1,"picking",Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),Guid.NewGuid().ToString(),"m10-draft-swiss",1,1,3,"left",["You","Native AI"],["M10","M10","M10"],Guid.NewGuid().ToString(),1,150,DateTimeOffset.UtcNow.AddSeconds(150),false,true,[Card()],[],0,0,"none",null,null,null);
    [Fact] public void PrivateDraftCardsRequireOwnedNativeIdentitiesAndFreshDecisions()
    {
        var s=State();XMageAdapter.ValidateDraft(s,"generation");Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateDraft(s,"retired"));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateDraft(s with{DraftId=null},"generation"));Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateDraft(s with{Authority=false},"generation"));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateDraft(s with{Pending=true},"generation"));Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateDraft(s with{PlayerId="unknown"},"generation"));
    }
    [Fact] public void DraftedInstancesCannotAlsoRemainInTheOfferedPackOrMisstateSelectionCounts()
    {
        var s=State();Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateDraft(s with{Picks=s.Booster,ManualPicksObserved=1},"generation"));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateDraft(s with{ManualPicksObserved=1},"generation"));
        var native=s with{Picks=[Card()],EngineSelectionsObserved=1};XMageAdapter.ValidateDraft(native,"generation");
    }
    static LimitedEvent Pool()=>JsonSerializer.Deserialize<LimitedEvent>("""
    {"protocolVersion":1,"sessionId":"owned","revision":1,"status":"constructing","nativeState":"Constructing","configurations":[],"configuration":"m10-draft-swiss","playerCount":8,"roundCount":3,"eventId":"event","playerId":"player","decisionRevision":1,"timeRemaining":0,"pending":false,"submission":"none","poolFingerprint":"native-pool","pool":[{"id":"p1","name":"Runeclaw Bear","set":"M10","number":"195","manaCost":"{1}{G}","manaValue":2,"colors":["G"],"types":["creature"],"typeLine":"Creature - Bear","rarity":"common","rules":[],"quantity":2,"main":0}],"basics":[{"id":"b1","name":"Forest","set":"M10","number":"246","manaCost":"","manaValue":0,"colors":[],"types":["land"],"typeLine":"Basic Land - Forest","rarity":"land","rules":[],"quantity":0,"main":0}],"standings":[],"games":[],"recovery":"none"}
    """,new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
    [Fact] public void ALocalCopyDoesNotSubmitOrModifyTheNativePoolAndMayPreserveAnIncompleteProposal()
    {
        var state=Pool();var command=new ArchiveLimitedDeck(Guid.NewGuid(),"My draft","event","player","native-pool",[new("p1",1),new("b1",17)]);
        var copy=LimitedDeckCopies.Create(command,state,DateTimeOffset.UtcNow);Assert.Equal(0,state.Pool[0].Main);Assert.Equal(1,copy.Pool[0].Main);Assert.Equal(17,copy.Basics[0].Main);
        Assert.Throws<ArgumentException>(()=>LimitedDeckCopies.Create(command with{PlayerId="other"},state,DateTimeOffset.UtcNow));Assert.Throws<ArgumentException>(()=>LimitedDeckCopies.Create(command with{PoolFingerprint="old"},state,DateTimeOffset.UtcNow));
        Assert.Throws<ArgumentException>(()=>LimitedDeckCopies.Create(command with{Cards=[new("p1",3),new("b1",17)]},state,DateTimeOffset.UtcNow));
    }
    [Fact] public void LocalDraftDeckRecordsSurviveStoreRecreationAndRejectChangedIdReuse()
    {
        var folder=Path.Combine(Path.GetTempPath(),"mtgo-next-m31",Guid.NewGuid().ToString("N"));Directory.CreateDirectory(folder);var path=Path.Combine(folder,"library.sqlite");
        try{
            var command=new ArchiveLimitedDeck(Guid.NewGuid(),"Saved native draft","event","player","native-pool",[new("p1",1),new("b1",17)]);var copy=LimitedDeckCopies.Create(command,Pool(),DateTimeOffset.UtcNow);
            new LocalStore(path).SaveLimitedDeck(copy);var store=new LocalStore(path);var loaded=Assert.Single(store.ReadLimitedDecks());Assert.Equal(copy.Name,loaded.Name);Assert.Equal(JsonSerializer.Serialize(copy.Pool[0]),JsonSerializer.Serialize(loaded.Pool[0]));
            Assert.Throws<ArgumentException>(()=>store.SaveLimitedDeck(copy with{Name="Changed reused ID"}));
        }finally{foreach(var suffix in new[]{"","-wal","-shm"})if(File.Exists(path+suffix))File.Delete(path+suffix);Directory.Delete(folder);}
    }
}
