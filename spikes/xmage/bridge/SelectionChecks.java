import mage.view.*;
import java.util.*;
import java.io.Serializable;
public final class SelectionChecks {
    public static void main(String[] args){
        UUID allowed=UUID.randomUUID(),unavailable=UUID.randomUUID();var cards=new CardsView();cards.put(allowed,new CardView(true));cards.put(unavailable,new CardView(true));
        Map<String,Serializable> options=new HashMap<>();options.put("chosenTargets",new HashSet<UUID>());options.put("possibleTargets",new HashSet<>(List.of(allowed)));
        var selection=new GameClientMessage(null,options,"Library search",cards,(Set<UUID>)null,true);
        if(!DecisionSelections.provided(selection,false).equals(Set.of(allowed)))throw new AssertionError("Unprovided library card selectable");
        options.remove("possibleTargets");selection=new GameClientMessage(null,options,"No eligible card",cards,(Set<UUID>)null,false);if(!DecisionSelections.provided(selection,false).isEmpty())throw new AssertionError("Empty native eligibility replaced by a guess");
        selection=new GameClientMessage(null,null,"Ability order",cards,(Set<UUID>)null,true);if(DecisionSelections.provided(selection,true).size()!=2)throw new AssertionError("Explicit ability cards missing");
        selection=new GameClientMessage(null,options,"Explicit empty set",cards,Set.of(),true);if(!DecisionSelections.provided(selection,true).isEmpty())throw new AssertionError("Explicit empty target set overridden");
        var selected=DecisionSelections.controlledCombat(Set.of(allowed),List.of(allowed,unavailable,allowed));
        if(!selected.equals(Set.of(allowed)))throw new AssertionError("Combat removal must include own declared UUID once and exclude other seats");
        if(!DecisionSelections.controlledCombat(Set.of(),List.of(unavailable)).isEmpty())throw new AssertionError("Foreign combat gesture exposed");
        System.out.println("PASS native target precedence and controlled combat deselection; no inferred eligibility.");
    }
}
