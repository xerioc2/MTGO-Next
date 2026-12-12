import com.google.gson.*;
public final class DeckPreflightChecks {
 static JsonObject request(String format,String rows){return JsonParser.parseString("{\"format\":\""+format+"\",\"deck\":"+rows+"}").getAsJsonObject();}
 static String row(String name,int count,String role){return "{\"name\":\""+name+"\",\"set\":\"\",\"number\":\"\",\"quantity\":"+count+",\"sideboard\":"+role.equals("sideboard")+",\"role\":\""+role+"\"}";}
 static void check(boolean test){if(!test)throw new AssertionError("Native preflight regression");}
 public static void main(String[] args)throws Exception{
   var practice=ConstructedFormats.localPracticeOptions("check","Two Player Duel");check(practice.getQuitRatio()==100);check(!practice.isRated());
   check((boolean)DeckPreflight.validate(request("Modern","["+row("Mountain",60,"main")+"]"),"generation","pinned").get("valid"));
   check(!(boolean)DeckPreflight.validate(request("Modern","["+row("Mountain",59,"main")+"]"),"generation","pinned").get("valid"));
   check(!(boolean)DeckPreflight.validate(request("Modern","["+row("Mountain",60,"main")+","+row("Forest",16,"sideboard")+"]"),"generation","pinned").get("valid"));
   check(!(boolean)DeckPreflight.validate(request("Modern","["+row("Mountain",59,"main")+","+row("Black Lotus",1,"main")+"]"),"generation","pinned").get("valid"));
   check(!(boolean)DeckPreflight.validate(request("Commander","["+row("Forest",100,"main")+"]"),"generation","pinned").get("valid"));
   check((boolean)DeckPreflight.validate(request("Commander","["+row("Forest",99,"main")+","+row("Omnath, Locus of Mana",1,"commander")+"]"),"generation","pinned").get("valid"));
   try{DeckPreflight.validate(request("arbitrary.class","[]"),"generation","pinned");throw new AssertionError();}catch(IllegalArgumentException expected){}
   System.out.println("DeckPreflightChecks passed: native size, sideboard, banned card, commander and format constraints");
 }
}
