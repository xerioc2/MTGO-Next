import com.google.gson.JsonObject;import com.google.gson.JsonParser;import mage.constants.PlayerAction;
public final class PriorityPreferenceChecks {
 static void check(boolean value){if(!value)throw new AssertionError();}
 static JsonObject command(){return JsonParser.parseString("{\"id\":\"11111111-1111-4111-8111-111111111111\",\"protocolVersion\":1,\"sessionId\":\"22222222-2222-4222-8222-222222222222\",\"gameId\":\"33333333-3333-4333-8333-333333333333\",\"playerId\":\"44444444-4444-4444-8444-444444444444\",\"expectedSequence\":3,\"operation\":\"yield-stack\",\"stops\":null}").getAsJsonObject();}
 static void rejected(JsonObject input){try{PriorityPreferences.parse(input);throw new AssertionError("Accepted invalid priority control");}catch(RuntimeException expected){}}
 public static void main(String[] args){
  check(PriorityPreferences.parse(command()).action()==PlayerAction.PASS_PRIORITY_UNTIL_STACK_RESOLVED);
  var input=command();input.addProperty("operation","yield-stops");check(PriorityPreferences.parse(input).yields()&&PriorityPreferences.parse(input).action()==null);input.addProperty("operation","cancel");check(PriorityPreferences.parse(input).action()==PlayerAction.PASS_PRIORITY_CANCEL_ALL_ACTIONS);
  input=command();input.addProperty("operation","PASS_PRIORITY_UNTIL_NEXT_TURN_SKIP_STACK");rejected(input);input=command();input.addProperty("expectedSequence",1.5);rejected(input);input=command();input.addProperty("protocolVersion","1");rejected(input);input=command();input.addProperty("unknown",true);rejected(input);input=command();input.addProperty("playerId","other-player");rejected(input);
  var settings=PriorityPreferences.Settings.defaults();var data=ManualPreferences.create(false,settings);check(data.getUserSkipPrioritySteps().getYourTurn().isUpkeep());check(data.getUserSkipPrioritySteps().getOpponentTurn().isEndOfTurn());check(data.getUserSkipPrioritySteps().isStopOnStackNewObjects());check(data.getUserSkipPrioritySteps().isStopOnDeclareAttackers());check(!data.isPassPriorityCast()&&!data.isPassPriorityActivation()&&!data.isAutoOrderTrigger()&&!data.isManaPoolAutomatic()&&!data.isManaPoolAutomaticRestricted()&&data.getAutoTargetLevel()==0&&!data.isUseSameSettingsForReplacementEffects()&&!data.isUseFirstManaAbility());
  input=command();input.addProperty("operation","configure");input.add("stops",new com.google.gson.Gson().toJsonTree(settings));check(PriorityPreferences.parse(input).stops().mine().draw());input.getAsJsonObject("stops").getAsJsonObject("mine").addProperty("draw","true");rejected(input);
  var custom=new PriorityPreferences.Settings(new PriorityPreferences.Steps(false,false,false,false,true,true,true),settings.opponents());check(!custom.nativeSettings().getYourTurn().isMain1());check(custom.nativeSettings().getYourTurn().isMain2());check(custom.nativeSettings().getOpponentTurn().isMain1());
  System.out.println("PASS explicit native priority preference contracts, strict scopes and preserved manual decisions");
 }
}
