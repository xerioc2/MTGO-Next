import com.google.gson.*;
import mage.cards.*;
import mage.game.draft.*;
import mage.view.*;
import java.util.*;

/** Synthetic native wire-contract checks only; complete drafting/gameplay is tested separately. */
public final class DraftChecks {
 static void check(boolean value,String why){if(!value)throw new AssertionError(why);}
 static Card card(String name){var set=Sets.findSet("M10");var info=set.getSetCardInfo().stream().filter(c->c.getName().equals(name)).findFirst().orElseThrow();return CardImpl.createCard(info.getCardClass(),new CardSetInfo(info.getName(),set.getCode(),info.getCardNumber(),info.getRarity()));}
 static final BoosterDraft NATIVE=new BoosterDraft((DraftOptions)LimitedLane.options("m10-draft-swiss",8).getLimitedOptions(),List.of(Sets.findSet("M10"),Sets.findSet("M10"),Sets.findSet("M10")));
 static DraftClientMessage view(int pack,int pick,List<Card> booster,List<Card> picks,int timeout){var snapshot=new DraftPlayerSnapshot(pack,pick,List.of("You","Native AI"),booster,picks,true,List.of());return new DraftClientMessage(new DraftView(NATIVE,snapshot),new DraftPickView(snapshot,timeout));}
 static JsonObject command(DraftLane draft,LimitedLane event,UUID card){return new Gson().toJsonTree(Map.ofEntries(Map.entry("id",UUID.randomUUID()),Map.entry("protocolVersion",1),Map.entry("sessionId","generation"),Map.entry("expectedRevision",draft.decisionRevision),Map.entry("eventId",event.tournamentId),Map.entry("tableId",event.tableId),Map.entry("playerId",event.playerId),Map.entry("draftId",draft.id),Map.entry("decisionId",draft.decisionId),Map.entry("pack",draft.pack),Map.entry("pick",draft.pick),Map.entry("cardId",card))).getAsJsonObject();}
 public static void main(String[] args){
  var event=new LimitedLane();event.reset("m10-draft-swiss",8,UUID.randomUUID().toString());event.tableId=UUID.randomUUID();event.tournamentId=UUID.randomUUID();event.playerId=UUID.randomUUID();
  var lane=new DraftLane();lane.begin(UUID.randomUUID());Card bear=card("Runeclaw Bear"),shock=card("Lightning Bolt"),forest=card("Forest");
  check(lane.observe(view(1,1,List.of(bear,shock),List.of(),120)),"Native offered booster missing");String decision=lane.decisionId;long deadline=lane.deadlineMillis;lane.observe(view(1,1,List.of(bear,shock),List.of(),150));check(lane.decisionId.equals(decision)&&lane.deadlineMillis<=deadline,"Duplicate booster reset decision/deadline");
  var input=command(lane,event,bear.getId());check(lane.reject(input,"generation",event)==null,"Offered native instance rejected");var bad=input.deepCopy();bad.addProperty("cardId",UUID.randomUUID().toString());check(lane.reject(bad,"generation",event)!=null,"Unoffered instance accepted");bad=input.deepCopy();bad.addProperty("pack",2);check(lane.reject(bad,"generation",event)!=null,"Old/new pack borrowed a decision");bad=input.deepCopy();bad.addProperty("playerId",UUID.randomUUID().toString());check(lane.reject(bad,"generation",event)!=null,"Foreign seat accepted");check(lane.reject(input,"other",event)!=null,"Old generation accepted");
  String first=input.get("id").getAsString();lane.submitted(first,bear.getId());check(lane.reject(input,"generation",event)!=null,"Submitted decision reused");lane.observe(view(1,1,List.of(bear,shock),List.of(),100));check(lane.decisionId==null,"Late booster reopened a submitted pick");
  lane.observe(view(1,2,List.of(shock,forest),List.of(bear),100));String fresh=lane.decisionId;lane.answer(first,bear.getId(),new DraftPickView(new DraftPlayerSnapshot(1,1,List.of("You"),List.of(shock),List.of(bear),false,List.of()),0),true);check(lane.decisionId.equals(fresh)&&lane.status.equals("picking"),"Late RPC erased a fresh native pick");
  String second=UUID.randomUUID().toString();lane.submitted(second,shock.getId());lane.observe(view(1,3,List.of(shock),List.of(bear,forest),80));fresh=lane.decisionId;lane.answer(second,shock.getId(),null,true);check(lane.status.equals("picking")&&lane.decisionId.equals(fresh),"Unconfirmed older RPC erased the new native choice");
  var projected=lane.projection("generation",event);check(projected.get("manualPicksObserved").equals(1L)&&projected.get("engineSelectionsObserved").equals(1L),"Unrequested native selection was hidden or miscounted");
  var restored=new DraftLane();restored.restore(lane.record());var cached=restored.projection("new",event);check(cached.get("booster").equals(List.of())&&cached.get("picks").equals(List.of())&&cached.get("decisionId")==null,"Cached data alone authorized a draft");
  restored.observe(view(1,3,List.of(shock),List.of(bear,forest),120));check(restored.deadlineMillis<=lane.deadlineMillis,"A delayed fresh recovery callback extended the saved display deadline");long oldDeadline=restored.deadlineMillis;restored.observe(view(1,4,List.of(shock),List.of(bear,forest),120));check(restored.deadlineMillis>oldDeadline,"A previous pick deadline leaked into a different native pick");
  lane.complete();lane.observe(view(2,1,List.of(shock),List.of(bear),120));check(lane.status.equals("complete")&&lane.decisionId==null,"Late draft callback reopened a completed draft");
  check(LimitedLane.options("cube-pauper-swiss",4).getLimitedOptions().getDraftCubeName().equals("Cube Tutor 360 Pauper"),"Cube did not use native definition");
  System.out.println("PASS native draft instance ownership, pack/pick generations, duplicate deadlines, late replies, mandatory outcomes, cached-state privacy and Cube options.");
 }
}
