import com.google.gson.*;
import java.util.*;

/** Installed validators, never a reimplementation of legality. No native server/game results are fabricated. */
public final class CompetitionValidationChecks {
 static JsonArray lands(int count){var a=new JsonArray();var r=new JsonObject();r.addProperty("name","Mountain");r.addProperty("set","mock");r.addProperty("number","");r.addProperty("quantity",count);r.addProperty("sideboard",false);a.add(r);return a;}
 public static void main(String[] args)throws Exception{
  var policies=CompetitionTool.legality();if(policies.size()!=6||!policies.keySet().equals(new LinkedHashSet<>(ConstructedFormats.NAMES.subList(0,6)))||!policies.equals(CompetitionTool.legality()))throw new AssertionError("Effective native legality metadata must be complete and deterministic");
  for(String format:ConstructedFormats.NAMES){if(format.equals("Commander"))continue;
   if(!Boolean.TRUE.equals(CompetitionTool.validate(format,lands(60)).get("valid")))throw new AssertionError(format+" native legal basic-land deck rejected");
   var invalid=CompetitionTool.validate(format,lands(40));if(!Boolean.FALSE.equals(invalid.get("valid"))||invalid.get("error").toString().isBlank())throw new AssertionError(format+" invalid deck accepted without native explanation");
  }
  for(String name:List.of("Commander","Modern;Runtime","java.lang.Runtime"))try{CompetitionTool.validate(name,lands(60));throw new AssertionError("Unverified validator accepted");}catch(IllegalArgumentException expected){}
  var missing=lands(60);missing.get(0).getAsJsonObject().addProperty("name","Not an implemented card");if(!Boolean.FALSE.equals(CompetitionTool.validate("Pauper",missing).get("valid")))throw new AssertionError("Unknown card accepted");
  System.out.println("PASS all six installed constructed validators: legal/invalid size, bounded native explanations, exact card resolution and closed validator allowlist.");
 }
}
