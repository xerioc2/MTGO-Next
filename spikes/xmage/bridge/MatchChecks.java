import com.google.gson.*;
import mage.cards.decks.*;
import java.util.*;

/** Transport, deck identity and pool-conservation checks. Native format validation is exercised separately. */
public final class MatchChecks {
    static void check(boolean value,String message){if(!value)throw new AssertionError(message);}
    static void rejects(Runnable run){try{run.run();throw new AssertionError("Invalid deck accepted");}catch(IllegalArgumentException expected){}}
    public static void main(String[] args){
        var entries=JsonParser.parseString("[{\"name\":\"Mountain\",\"set\":\"mock\",\"number\":\"\",\"quantity\":60,\"sideboard\":false}]").getAsJsonArray();
        var deck=MatchLane.resolve(entries);check(deck.getCards().get(0).getAmount()==60,"Quantity preserved");
        check(MatchLane.find("Lightning Bolt","M10","146")!=null,"Explicit printing resolves");
        rejects(()->MatchLane.find("Lightning Bolt","M10","0"));rejects(()->MatchLane.find("Not A Card","mock",""));
        check(ConstructedFormats.offered(new String[]{"Constructed - Pioneer","Constructed - Standard","Constructed - Commander","Constructed - Modern"}).equals(List.of("Standard","Pioneer","Modern")),"Only supported native validators offered in stable workflow order");
        rejects(()->ConstructedFormats.nativeName("Commander Tournament"));rejects(()->ConstructedFormats.nativeName("Modern\n"));
        var selectedLane=new MatchLane();selectedLane.formats=List.of("Pauper");selectedLane.format="Pauper";
        check(selectedLane.projection("generation",null).get("format").equals("Pauper"),"Actual match format projected for recovery and UI");
        var lane=new MatchLane();lane.deck=deck;lane.sideRows.put("sb0",new MatchLane.SideRow("sb0","Mountain","M10","244",60,15));
        var answers=new JsonArray();answers.add("sb0:61");var swapped=lane.sideboardAnswer(answers);check(swapped.getCards().get(0).getAmount()==61&&swapped.getSideboard().get(0).getAmount()==14,"Pool conserved; legality left to engine");
        answers.set(0,new JsonPrimitive("sb0:76"));rejects(()->lane.sideboardAnswer(answers));answers.set(0,new JsonPrimitive("other:60"));rejects(()->lane.sideboardAnswer(answers));
        answers.set(0,new JsonPrimitive("sb0:60.0"));rejects(()->lane.sideboardAnswer(answers));
        lane.result="Native result";lane.gameIds.add(UUID.randomUUID().toString());lane.state("finished");lane.reset();check(lane.result==null&&lane.gameIds.isEmpty()&&lane.status.equals("starting"),"Explicit new match resets metadata");
        System.out.println("PASS match identity, strict printing, pool conservation, invalid sideboard and new-match metadata checks.");
    }
}
