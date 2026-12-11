using System.Collections.Immutable;
using MtgoNext.Domain;
using MtgoNext.XMage;
using Xunit;

public sealed class XMageProjectionTests
{
    private static GameSnapshot State() => new("engine-game", 1, "Server prompt", 1, "Main", "me", "me", "connected",
        [new("me", "Player", 20, 900, ImmutableDictionary<string, int>.Empty), new("them", "Opponent", 20, 900, ImmutableDictionary<string, int>.Empty)],
        [new("card-1", "Mountain", "me", "me", "hand", true)], [new("them", "hand", 7)], [], [], []);

    [Fact] public void PlayerVisibleHandIsAccepted() => XMageAdapter.ValidateProjection(State());
    [Fact] public void ZoneTopMetadataCannotReferencePrivateMissingOrOtherPlayerCards()
    {
        var card=State().Cards[0] with{Zone="graveyard"};
        var state=State() with{Cards=[card],Zones=[new("me","graveyard",1,TopCardId:card.Id,OrderKnown:true)]};
        XMageAdapter.ValidateProjection(state);
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Zones=[state.Zones[0] with{Owner="them"}]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Zones=[state.Zones[0] with{Name="library"}]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Zones=[state.Zones[0] with{OrderKnown=false}]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Cards=[card with{Visible=false,Name=null}]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Zones=[state.Zones[0] with{TopCardId="missing"}]}));
    }
    [Fact] public void GraveyardReferencesUseFullViewWhileDecisionCandidatesRemainIndependent()
    {
        var grave=State().Cards[0] with{Zone="graveyard"};
        var candidate=grave with{Id="offered",Owner="",Controller="",Zone="choice"};
        var decision=new GameDecision("decision","target","open",1,1,1,false,[],[candidate.Id],Candidates:[],Groups:[]);
        var state=State() with{Cards=[grave],Zones=[new("me","graveyard",1,TopCardId:grave.Id,OrderKnown:true)],Engine=new(1,"session","me",decision,null)};
        XMageAdapter.ValidateProjection(state);
        XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Decision=decision with{Candidates=[candidate]}}});
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Cards=[]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Decision=decision with{Candidates=[candidate with{Owner="them"}]}}}));
    }
    [Fact] public void StackSourcesMustBeExplicitlyVisibleAndHistoryMustRemainChronological()
    {
        var source=new Card("source",null,"","","source",false);var item=new StackObject("ability","Ability","me","TRIGGERED",[],source,[]);
        XMageAdapter.ValidateProjection(State() with{Stack=[item],History=[new(1,"engine-game","Native event","game"),new(2,"engine-game","Native event","game")]});
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Stack=[item with{Source=source with{Name="HIDDEN_SOURCE"}}]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Stack=[item,item]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{History=[new(2,"engine-game","later","game"),new(1,"engine-game","earlier","game")]}));
    }
    [Fact] public void PublicNativeRelationshipsAndExileGroupsRemainStructured(){
        var card=State().Cards[0] with{Zone="battlefield",Owner="them",Controller="me",NativeParentId=Guid.NewGuid().ToString(),Attachments=[Guid.NewGuid().ToString()]};
        XMageAdapter.ValidateProjection(State() with{Cards=[card],Zones=[new("them","exile",2),new("","exile",2,Guid.NewGuid().ToString(),"Native exile group")]});
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Cards=[card with{NativeParentId="unverified-lineage"}]}));
    }
    [Fact] public void HiddenCardsCannotSmuggleLineageOrAttachmentMetadata(){
        var hidden=new Card("hidden",null,"them","them","exile",false,ZoneId:Guid.NewGuid().ToString());
        XMageAdapter.ValidateProjection(State() with{Cards=[hidden]});
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Cards=[hidden with{NativeParentId=Guid.NewGuid().ToString()}]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Cards=[hidden with{Attachments=[Guid.NewGuid().ToString()]}]}));
    }
    [Fact] public void AuthorizedTopCardRevealsNeverAuthorizeAWholeLibrary(){
        var reveal=State().Cards[0] with{Zone="revealed",ZoneId="library:me"};XMageAdapter.ValidateProjection(State() with{Cards=[reveal]});
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Cards=[reveal with{Zone="library"}]}));
    }
    [Fact] public void NativeZoneGroupsCannotCarryUnboundedLabelsOrNegativeCounts(){
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Zones=[new("me","exile",-1)]}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Zones=[new("","exile",1,"group",new string('x',401))]}));
    }
    [Fact] public void NativeConsentDoesNotRequireOrReplaceAnOpenGameDecision()
    {
        var request=new EngineRequest(Guid.NewGuid().ToString(),1,"handPermission","Native title","Native message","open",[new("button:1","Accept"),new("button:2","Decline")]);
        var state=State() with{Engine=new(1,"session","me",null,null,Requests:[request])};XMageAdapter.ValidateProjection(state);
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Requests=[request with{Revision=0}]}}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Requests=[request with{Status="sent"}]}}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Requests=[request with{Choices=[new("arbitrary-action","Unsafe")] }]}}));
    }
    [Fact] public void LargeNativeChoiceWindowsAreBoundedAndCannotMasqueradeAsTargets()
    {
        var decision=new GameDecision("decision","choice","open",1,1,1,false,[new("choice:80","Named card")],[],NativeMethod:"GAME_CHOOSE_CHOICE",ChoicePage:new(35000,80,40,""));
        var state=State() with{Actions=[new("choice:80","Named card","xmage",[])],Engine=new(1,"session","me",decision,null)};XMageAdapter.ValidateProjection(state);
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Decision=decision with{ChoicePage=new(35000,80,41,"")}}}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Decision=decision with{Category="target"}}}));
    }
    [Fact] public void APlayerWhoLostAGameMaySideboardOnlyInTheOwnedMatchPhase()
    {
        var match=new MatchInfo(true,"session",1,"sideboarding",["Modern"],["computer"],"table",1,["engine-game"],null,"Native game loss",Guid.NewGuid(),1,null,[],[],[],StartCommandId:"start");
        var decision=new GameDecision("decision","sideboard","open",1,1,1,false,[new("sideboard","Confirm sideboard")],[]);
        var state=State() with{Players=[State().Players[0] with{Eliminated=true},State().Players[1]],Actions=[new("sideboard","Confirm sideboard","xmage",[])],Engine=new(1,"session","me",decision,null,match)};
        XMageAdapter.ValidateProjection(state);
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Match=match with{Status="playing"},Decision=decision with{Category="priority"}}}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Actions=[new("uuid:card","Play card","xmage",[])]}));
    }
    [Fact] public void PileCardsRequireTheNativeGroupContractAndKeepHiddenIdentitiesRedacted()
    {
        var card=new Card("native-reveal","Island","","","choice",true);
        var decision=new GameDecision("decision","pile","open",1,1,1,false,[new("pile:1","Pile 1"),new("pile:2","Pile 2")],[],Groups:[new("pile:1","Pile 1",[card]),new("pile:2","Pile 2",[])]);
        var state=State() with{Actions=[new("pile:1","Pile 1","xmage",[]),new("pile:2","Pile 2","xmage",[])],Engine=new(1,"session","me",decision,null)};
        XMageAdapter.ValidateProjection(state);
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Decision=decision with{Category="priority"}}}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Decision=decision with{Groups=[new("pile:1","Pile 1",[card with{Visible=false}]),new("pile:2","Pile 2",[])]}}}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine with{Decision=decision with{Groups=[new("pile:1","Pile 1",[card with{Zone="hand",Owner="them"}]),new("pile:2","Pile 2",[])]}}}));
    }
    [Fact] public void OnlyExplicitlyOfferedDecisionCardsMayBeProjected(){
        var candidate=new Card("offered","Island","","","choice",true,ManaCost:"",TypeLine:"Basic Land — Island");
        var state=State() with{Actions=[new("uuid:offered","Select Island","xmage",[])],Engine=new(1,"session","me",new("decision","target","open",1,1,1,false,[new("uuid:offered","Select Island")],["offered"],Candidates:[candidate]),null)};
        XMageAdapter.ValidateProjection(state);
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine! with{Decision=state.Engine!.Decision! with{Candidates=[candidate with{Id="unoffered"}]}}}));
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(state with{Engine=state.Engine! with{Decision=state.Engine!.Decision! with{Candidates=[candidate with{Visible=false}]}}}));
    }
    [Fact] public void OpponentHandIdentityIsRejected()
    {
        var state = State();
        Assert.Throws<InvalidDataException>(() => XMageAdapter.ValidateProjection(state with { Cards = [new("secret", "Lightning Bolt", "them", "them", "hand", true)] }));
    }
    [Fact] public void FaceDownIdentityIsRejected()
    {
        Assert.Throws<InvalidDataException>(() => XMageAdapter.ValidateProjection(State() with { Cards = [new("secret", "Lightning Bolt", "them", "them", "battlefield", false)] }));
    }
    [Fact] public void LibraryObjectsAreRejected()
    {
        Assert.Throws<InvalidDataException>(() => XMageAdapter.ValidateProjection(State() with { Cards = [new("secret", null, "me", "me", "library", false)] }));
    }
    [Fact] public void MissingStateArraysAreRejected()
    {
        Assert.Throws<InvalidDataException>(() => XMageAdapter.ValidateProjection(State() with { Actions = default }));
    }
    [Fact] public void HiddenStatisticsAreRejected() => Assert.Throws<InvalidDataException>(() =>
        XMageAdapter.ValidateProjection(State() with { Cards = [new("hidden", null, "them", "them", "battlefield", false, Power: "5")] }));
    [Fact] public void VisibleInspectionAndAttachmentsAccepted() => XMageAdapter.ValidateProjection(State() with {
        Cards=[new("equipment","Basilisk Collar","me","me","battlefield",true,AttachedTo:"creature",ManaCost:"{1}",TypeLine:"Artifact — Equipment",Rules:["Equipped creature has deathtouch and lifelink."],Types:["ARTIFACT"])]
    });
    [Theory]
    [InlineData("cost")][InlineData("type")][InlineData("rules")][InlineData("types")][InlineData("attachment")][InlineData("counters")]
    [InlineData("printing")][InlineData("colors")][InlineData("loyalty")][InlineData("defense")][InlineData("token")][InlineData("transformed")][InlineData("flipped")][InlineData("phased")]
    public void HiddenInspectionMetadataRejected(string field) {
        var card=new Card("hidden",null,"them","them","battlefield",false);
        card=field switch {
            "cost"=>card with{ManaCost="{3}"}, "type"=>card with{TypeLine="Creature"}, "rules"=>card with{Rules=["Secret"]},
            "types"=>card with{Types=["CREATURE"]},"attachment"=>card with{AttachedTo="target"},
            "printing"=>card with{PrintingId="xmage:M10:146"},"colors"=>card with{Colors=["R"]},"loyalty"=>card with{Loyalty="3"},"defense"=>card with{Defense="7"},
            "token"=>card with{Token=true},"transformed"=>card with{Transformed=true},"flipped"=>card with{Flipped=true},"phased"=>card with{PhasedOut=true},
            _=>card with{Counters=ImmutableDictionary<string,int>.Empty.Add("private",1)}
        };
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(State() with{Cards=[card]}));
    }
    private static GameSnapshot AmountState() => State() with {
        Actions = [new("amount", "Confirm amounts", "xmage", [], 1, 1)],
        Engine = new(1, "session", "me", new("decision", "amount", "open", 1, 1, 1, false,
            [new("amount", "Confirm amounts")], [], [new("X", 0, 10)], 0, 10), null)
    };
    [Fact] public void BoundedAmountProjectionAccepted() => XMageAdapter.ValidateProjection(AmountState());
    [Fact] public void ReversedAmountBoundsRejected() {
        var s=AmountState();
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(s with { Engine=s.Engine! with { Decision=s.Engine.Decision! with { Amounts=[new("X",10,0)] } } }));
    }
    [Fact] public void AmountCardinalityMismatchRejected() => Assert.Throws<InvalidDataException>(()=>
        XMageAdapter.ValidateProjection(AmountState() with {Actions=[new("amount","Confirm","xmage",[],0,0)]}));
    [Fact] public void MissingAmountBoundsRejected() {
        var s=AmountState();
        Assert.Throws<InvalidDataException>(()=>XMageAdapter.ValidateProjection(s with {Engine=s.Engine! with {Decision=s.Engine.Decision! with {Amounts=null}}}));
    }
}
