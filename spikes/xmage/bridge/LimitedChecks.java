import com.google.gson.*;
import mage.cards.*;
import mage.cards.decks.*;
import mage.view.*;
import java.util.*;

/** Transfer-boundary fixtures only. Actual booster/game evidence is captured by the external event tests. */
public final class LimitedChecks {
    static void check(boolean condition,String message){if(!condition)throw new AssertionError(message);}
    static void rejects(Runnable operation){try{operation.run();throw new AssertionError("Unowned allocation accepted");}catch(IllegalArgumentException expected){}}
    static Card card(String name){var set=Sets.findSet("M10");var info=set.getSetCardInfo().stream().filter(c->c.getName().equals(name)).findFirst().orElseThrow();return CardImpl.createCard(info.getCardClass(),new CardSetInfo(info.getName(),set.getCode(),info.getCardNumber(),info.getRarity()));}
    static Deck materialize(DeckCardLists list){var result=new Deck();for(boolean side:List.of(false,true))for(var row:side?list.getSideboard():list.getCards())for(int i=0;i<row.getAmount();i++){var set=Sets.findSet(row.getSetCode());var info=set.getSetCardInfo().stream().filter(c->c.getCardNumber().equals(row.getCardNumber())).findFirst().orElseThrow();(side?result.getSideboard():result.getCards()).add(CardImpl.createCard(info.getCardClass(),new CardSetInfo(info.getName(),set.getCode(),info.getCardNumber(),info.getRarity())));}return result;}
    public static void main(String[] args){
        var options=LimitedLane.options("m10-six",2);check(options.getLimitedOptions().getConstructionTime()==0,"Human construction has no native auto-submit timer");check(options.getPassword().isEmpty()&&options.getLimitedOptions().getSetCodes().size()==6,"Required tournament defaults and native six-pack configuration");check(LimitedLane.options("m15-six",4).getNumberRounds()==2,"Explicit four-entrant Swiss configuration");rejects(()->LimitedLane.options("invented",2));rejects(()->LimitedLane.options("m10-six",3));
        var lane=new LimitedLane();lane.reset("m10-six",2,UUID.randomUUID().toString());lane.roomId=UUID.randomUUID();lane.tableId=UUID.randomUUID();lane.tournamentId=UUID.randomUUID();lane.playerId=UUID.randomUUID();
        var source=new Deck();source.getSideboard().addAll(List.of(card("Raging Goblin"),card("Raging Goblin"),card("Mountain"),card("Mountain")));lane.capture(new TableClientMessage().withDeck(source).withTable(lane.tableId,null),"construction");
        var choices=new JsonArray();for(var row:lane.pool.values()){var c=new JsonObject();c.addProperty("id",row.id());c.addProperty("main",row.name().equals("Raging Goblin")?2:0);choices.add(c);}for(var row:lane.basics.values()){var c=new JsonObject();c.addProperty("id",row.id());c.addProperty("main",row.name().equals("Mountain")?17:0);choices.add(c);}
        var duplicate=choices.deepCopy();duplicate.set(1,duplicate.get(0).deepCopy());rejects(()->lane.answer(duplicate));var foreign=choices.deepCopy();foreign.get(0).getAsJsonObject().addProperty("id","unowned");rejects(()->lane.answer(foreign));var excess=choices.deepCopy();excess.get(0).getAsJsonObject().addProperty("main",999);rejects(()->lane.answer(excess));
        var answer=lane.answer(choices);String fingerprint=lane.fingerprint;lane.capture(new TableClientMessage().withDeck(materialize(answer)).withTable(lane.tableId,null),"sideboard");
        check(lane.pool.values().stream().filter(r->r.name().equals("Mountain")).allMatch(r->lane.main.get(r.id())==0),"Original pooled basics stay in the sideboard when extra basics share the printing");check(lane.basics.values().stream().filter(r->r.name().equals("Mountain")).allMatch(r->lane.extra.get(r.id())==17),"Added basics retain the exact separate count");check(fingerprint.equals(lane.fingerprint),"Native sideboarding does not change the original pool fingerprint");
        var restored=new LimitedLane();restored.restore(lane.record());check(!restored.authority&&restored.projection("session",List.of()).get("pool").equals(List.of()),"Cached recovery data alone never exposes a live authorized pool");
        System.out.println("PASS native Sealed options, private allocation bounds, printing/extra-basic conservation and nonauthoritative recovery cache.");
    }
}
