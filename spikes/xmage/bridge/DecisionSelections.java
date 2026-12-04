import mage.view.GameClientMessage;
import java.util.*;

/** Reads the native selection contract. Does not derive eligibility from names, types or rules. */
final class DecisionSelections {
    static Set<UUID> provided(GameClientMessage message,boolean abilityOrder){
        if(message.getTargets()!=null)return message.getTargets();
        if(message.getOptions()!=null&&message.getOptions().get("possibleTargets") instanceof Collection<?> ids){
            var result=new LinkedHashSet<UUID>();for(Object id:ids)if(id instanceof UUID uuid)result.add(uuid);return result;
        }
        if(message.getCardsView1()!=null&&(abilityOrder||message.getOptions()==null||!message.getOptions().containsKey("chosenTargets")))return message.getCardsView1().keySet();
        return Set.of();
    }
}
