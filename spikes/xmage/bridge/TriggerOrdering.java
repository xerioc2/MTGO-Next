import com.google.gson.JsonObject;
import mage.constants.PlayerAction;
import mage.view.*;
import java.util.*;
import java.util.function.BiPredicate;

/** Native trigger preferences only. Native targets/modes/costs still stop at their own dialogs. */
final class TriggerOrdering {
    record Offered(UUID id,String rule,String label){}
    record Request(String id,String operation,UUID ability){}
    final Map<UUID,Offered> offered=new LinkedHashMap<>();
    final Map<String,Boolean> saved=new LinkedHashMap<>();
    final Map<String,Boolean> temporaryRules=new LinkedHashMap<>();
    boolean temporary,resetPending;
    void offer(GameClientMessage message){
        offered.clear();if(message.getCardsView1()==null)return;
        for(CardView card:message.getCardsView1().values()){
            if(card.isFaceDown()||card.hideInfo())continue;
            CardView ability=card instanceof AbilityView?card:card.getAbility();if(ability==null||ability.getId()==null)continue;
            CardView source=card instanceof AbilityView a?a.getSourceCard():card;
            if(source==null||source.isFaceDown()||source.hideInfo())continue;
            String rule=ability.getRules()==null||ability.getRules().isEmpty()?null:ability.getRules().get(0);
            if(rule!=null)rule=rule.replace("{this}",Objects.toString(source.getName(),""));
            if(rule!=null&&(rule.isBlank()||rule.length()>4000||rule.contains("{this}")))rule=null;
            offered.put(ability.getId(),new Offered(ability.getId(),rule,Objects.toString(source.getName(),"Native source")+" — "+Objects.toString(VisibleCardProjection.plain(rule),"Native ability")));
        }
    }
    static Request parse(JsonObject input){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","gameId","playerId","expectedSequence","decisionId","operation","abilityId")))throw new IllegalArgumentException("Invalid trigger fields");
        for(String field:List.of("id","sessionId","gameId","playerId","decisionId","operation"))if(!input.get(field).isJsonPrimitive()||!input.getAsJsonPrimitive(field).isString())throw new IllegalArgumentException("Trigger identifiers must be strings");
        for(String field:List.of("id","sessionId","gameId","playerId","decisionId"))uuid(input.get(field).getAsString());
        for(String field:List.of("protocolVersion","expectedSequence"))if(!input.get(field).isJsonPrimitive()||!input.getAsJsonPrimitive(field).isNumber())throw new IllegalArgumentException("Trigger versions must be numbers");
        if(input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1||input.get("expectedSequence").getAsBigDecimal().longValueExact()<0)throw new IllegalArgumentException("Invalid trigger version");
        String id=uuid(input.get("id").getAsString()).toString();
        String operation=input.get("operation").getAsString();
        if(!Set.of("first","last","bulk","game-first","game-last","reset").contains(operation))throw new IllegalArgumentException("Unknown native trigger operation");
        UUID ability=input.get("abilityId").isJsonNull()?null:uuid(input.get("abilityId").getAsString());
        if(operation.equals("reset")?ability!=null:ability==null)throw new IllegalArgumentException("Invalid trigger identity");
        return new Request(id,operation,ability);
    }
    static UUID uuid(String value){UUID id=UUID.fromString(value);if(!id.toString().equals(value)||id.equals(new UUID(0,0)))throw new IllegalArgumentException("Canonical nonzero UUID required");return id;}
    static boolean applySaved(Map<String,Boolean> preferences,BiPredicate<PlayerAction,Object> send){
        if(!send.test(PlayerAction.TRIGGER_AUTO_ORDER_RESET_ALL,null))return false;
        for(var item:preferences.entrySet())if(!send.test(item.getValue()?PlayerAction.TRIGGER_AUTO_ORDER_NAME_FIRST:PlayerAction.TRIGGER_AUTO_ORDER_NAME_LAST,item.getKey()))return false;
        return true;
    }
    Map<String,Object> projection(){return VisibleCardProjection.map("resetPending",resetPending,"preferences",saved.entrySet().stream().map(e->VisibleCardProjection.map("label",VisibleCardProjection.plain(e.getKey()),"position",e.getValue()?"first":"last")).toList());}
}
