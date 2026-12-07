import com.google.gson.JsonObject;
import mage.constants.PlayerAction;
import mage.players.net.SkipPrioritySteps;
import mage.players.net.UserSkipPrioritySteps;
import java.util.Set;
import java.util.UUID;

/** Native human priority preferences, separate from callback-supplied legal actions. */
final class PriorityPreferences {
    record Steps(boolean upkeep,boolean draw,boolean main1,boolean beforeCombat,boolean endOfCombat,boolean main2,boolean endOfTurn) {
        static Steps all(){return new Steps(true,true,true,true,true,true,true);}
        void apply(SkipPrioritySteps value){value.setUpkeep(upkeep);value.setDraw(draw);value.setMain1(main1);value.setBeforeCombat(beforeCombat);value.setEndOfCombat(endOfCombat);value.setMain2(main2);value.setEndOfTurn(endOfTurn);}
    }
    record Settings(Steps mine,Steps opponents) {
        static Settings defaults(){return new Settings(Steps.all(),Steps.all());}
        UserSkipPrioritySteps nativeSettings(){
            var result=new UserSkipPrioritySteps();mine.apply(result.getYourTurn());opponents.apply(result.getOpponentTurn());
            result.setStopOnAllMainPhases(false);result.setStopOnAllEndPhases(false);
            result.setStopOnDeclareAttackersDuringSkipActions(true);result.setStopOnDeclareBlockersWithAnyPermanents(true);result.setStopOnDeclareBlockersWithZeroPermanents(true);result.setStopOnStackNewObjects(true);
            return result;
        }
    }
    record Request(String id,String operation,Settings stops) {
        PlayerAction action(){return switch(operation){case "yield-stack"->PlayerAction.PASS_PRIORITY_UNTIL_STACK_RESOLVED;case "cancel"->PlayerAction.PASS_PRIORITY_CANCEL_ALL_ACTIONS;default->null;};}
        boolean yields(){return operation.startsWith("yield-");}
    }
    static Request parse(JsonObject input){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","gameId","playerId","expectedSequence","operation","stops")))throw new IllegalArgumentException("Invalid priority fields");
        for(String field:Set.of("id","sessionId","gameId","playerId")){String value=string(input,field);if(!UUID.fromString(value).toString().equals(value)||UUID.fromString(value).equals(new UUID(0,0)))throw new IllegalArgumentException("Invalid priority identity");}
        if(!input.get("protocolVersion").isJsonPrimitive()||!input.get("protocolVersion").getAsJsonPrimitive().isNumber()||input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1||!input.get("expectedSequence").isJsonPrimitive()||!input.get("expectedSequence").getAsJsonPrimitive().isNumber()||input.get("expectedSequence").getAsBigDecimal().longValueExact()<0)throw new IllegalArgumentException("Invalid priority version/revision");
        String operation=string(input,"operation");if(!Set.of("configure","yield-stack","yield-stops","cancel").contains(operation))throw new IllegalArgumentException("Unsupported priority operation");
        Settings settings=null;if(operation.equals("configure")){JsonObject stops=input.getAsJsonObject("stops");if(!stops.keySet().equals(Set.of("mine","opponents")))throw new IllegalArgumentException("Invalid stop settings");settings=new Settings(steps(stops.getAsJsonObject("mine")),steps(stops.getAsJsonObject("opponents")));}else if(!input.get("stops").isJsonNull())throw new IllegalArgumentException("Configure stops separately");
        return new Request(string(input,"id"),operation,settings);
    }
    private static String string(JsonObject value,String key){if(!value.get(key).isJsonPrimitive()||!value.get(key).getAsJsonPrimitive().isString())throw new IllegalArgumentException("Invalid priority text");return value.get(key).getAsString();}
    private static Steps steps(JsonObject value){if(!value.keySet().equals(Set.of("upkeep","draw","main1","beforeCombat","endOfCombat","main2","endOfTurn")))throw new IllegalArgumentException("Invalid phase stops");return new Steps(flag(value,"upkeep"),flag(value,"draw"),flag(value,"main1"),flag(value,"beforeCombat"),flag(value,"endOfCombat"),flag(value,"main2"),flag(value,"endOfTurn"));}
    private static boolean flag(JsonObject value,String key){if(!value.get(key).isJsonPrimitive()||!value.get(key).getAsJsonPrimitive().isBoolean())throw new IllegalArgumentException("Stops must be booleans");return value.get(key).getAsBoolean();}
}
