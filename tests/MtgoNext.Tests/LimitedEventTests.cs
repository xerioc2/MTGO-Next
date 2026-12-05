using System.Text.Json;
using MtgoNext.Domain;
using MtgoNext.XMage;
using Xunit;

public sealed class LimitedEventTests
{
    static LimitedEvent Empty()=>JsonSerializer.Deserialize<LimitedEvent>("""
        {"protocolVersion":1,"sessionId":"owned","revision":0,"status":"idle","nativeState":"","configurations":[],"configuration":"m10-six","playerCount":2,"roundCount":1,"decisionRevision":0,"timeRemaining":0,"pending":false,"submission":"none","pool":[],"basics":[],"standings":[],"games":[],"recovery":"none"}
        """,new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
    static LimitedPoolCard Card(string id,int quantity,int main)=>new(id,"Grizzly Bears","M10","186","{1}{G}",2,["G"],["creature"],"Creature - Bear","common",[],quantity,main,"2","2");
    static LimitedEvent Owned()=>Empty() with{EventId=Guid.NewGuid().ToString(),TableId=Guid.NewGuid().ToString(),PlayerId=Guid.NewGuid().ToString(),StartCommandId=Guid.NewGuid().ToString(),PoolFingerprint="native"};
    [Fact] public void PoolRequiresOwnedNativeEventAndBoundedDistinctQuantities()
    {
        var empty=Empty();XMageAdapter.ValidateEvent(empty,"owned");Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(empty,"other"));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(empty with{Pool=[Card("p1",1,1)]},"owned"));
        var owned=empty with{EventId=Guid.NewGuid().ToString(),TableId=Guid.NewGuid().ToString(),PlayerId=Guid.NewGuid().ToString(),StartCommandId=Guid.NewGuid().ToString(),PoolFingerprint="native",Pool=[Card("p1",2,1)]};
        XMageAdapter.ValidateEvent(owned,"owned");Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(owned with{Pool=[Card("p1",1,2)]},"owned"));Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(owned with{Pool=[Card("p1",1,1),Card("p1",1,0)]},"owned"));
    }
    [Fact] public void EventDecisionCannotBorrowGameContextOrAnUnknownPhase()
    {
        var eventState=Owned() with{DecisionId=Guid.NewGuid().ToString(),DecisionTableId=Guid.NewGuid().ToString(),DecisionRevision=1,Phase="construction"};
        XMageAdapter.ValidateEvent(eventState,"owned");Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(eventState with{DecisionTableId="invented-game"},"owned"));Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(eventState with{Phase="draft"},"owned"));
    }
    [Fact] public void BasicLandAllowanceDoesNotPermitUnboundedOrDuplicatePoolEntries()
    {
        var state=Owned() with{Basics=[Card("b1",0,17)]};XMageAdapter.ValidateEvent(state,"owned");Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(state with{Basics=[Card("b1",0,251)]},"owned"));Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateEvent(state with{Basics=[Card("b1",1,1)]},"owned"));
    }
}
