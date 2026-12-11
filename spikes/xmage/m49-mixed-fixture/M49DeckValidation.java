import com.google.gson.*;import java.util.*;
/** External check of the exact fixture deck with the installed native validator. */
public final class M49DeckValidation {
 public static void main(String[] args)throws Exception{
  var entries=new JsonArray();var resolved=new ArrayList<Map<String,Object>>();int count=0;
  for(var entry:RulesFixtures.DECK.entrySet()){var p=MatchLane.find(entry.getKey(),"mock","");var row=new JsonObject();row.addProperty("name",entry.getKey());row.addProperty("set",p.getSetCode());row.addProperty("number",p.getCardNumber());row.addProperty("quantity",entry.getValue());row.addProperty("sideboard",false);entries.add(row);resolved.add(Map.of("name",entry.getKey(),"set",p.getSetCode(),"number",p.getCardNumber(),"quantity",entry.getValue()));count+=entry.getValue();}
  if(count!=60)throw new AssertionError("Mixed native deck must contain exactly 60 cards");var result=CompetitionTool.validate("Vintage",entries);if(!Boolean.TRUE.equals(result.get("valid")))throw new AssertionError(result.get("error"));
  System.out.println("MTGONEXT_M49_DECK "+new Gson().toJson(Map.of("format","Vintage","valid",true,"cards",count,"entries",resolved,"scope","Installed native validator; subsequent external game uses Freeform/custom hand")));
 }
}
