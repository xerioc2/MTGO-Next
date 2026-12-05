import mage.view.GameClientMessage;
import mage.view.GameView;
import java.util.*;

/** Reads the native selection contract. Does not derive eligibility from names, types or rules. */
final class DecisionSelections {
    // HumanPlayer's combat UUID gesture also accepts already-declared creatures. A tapped
    // attacker can disappear from POSSIBLE_ATTACKERS while remaining removable in combat.
    static Set<UUID> combatSelected(GameView view,boolean attackers){
        if(view==null||view.getMyPlayer()==null)return Set.of();
        var selected=new LinkedHashSet<UUID>();
        view.getCombat().forEach(group->selected.addAll((attackers?group.getAttackers():group.getBlockers()).keySet()));
        return controlledCombat(view.getMyPlayer().getBattlefield().keySet(),selected);
    }
    static Set<UUID> controlledCombat(Set<UUID> controlled,Collection<UUID> declared){
        var result=new LinkedHashSet<UUID>();for(UUID id:declared)if(controlled.contains(id))result.add(id);return result;
    }
    static Set<UUID> provided(GameClientMessage message,boolean abilityOrder){
        if(message.getTargets()!=null)return message.getTargets();
        if(message.getOptions()!=null&&message.getOptions().get("possibleTargets") instanceof Collection<?> ids){
            var result=new LinkedHashSet<UUID>();for(Object id:ids)if(id instanceof UUID uuid)result.add(uuid);return result;
        }
        if(message.getCardsView1()!=null&&(abilityOrder||message.getOptions()==null||!message.getOptions().containsKey("chosenTargets")))return message.getCardsView1().keySet();
        return Set.of();
    }
}
