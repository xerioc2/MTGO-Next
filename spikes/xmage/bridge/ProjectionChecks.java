import com.google.gson.JsonParser;
import java.lang.reflect.Method;
import java.util.Map;
import mage.view.CardView;

/** Small boundary regression check, independent of server startup. */
public final class ProjectionChecks {
    private static final class Hidden extends CardView {
        Hidden(){super(true);faceDown=true;name="Must never cross the bridge";overrideId(java.util.UUID.randomUUID());}
        public java.util.List<String> getRules(){return java.util.List.of("Private rules");}
        public String getTypeText(){return "Private type";}
        public String getManaCostStr(){return "{9}";}
    }
    public static void main(String[] args) throws Exception {
        Method projection=HeadlessBridge.class.getDeclaredMethod("card",CardView.class,String.class,String.class,boolean.class);
        projection.setAccessible(true);
        CardView hidden=new Hidden();
        @SuppressWarnings("unchecked") Map<String,Object> result=(Map<String,Object>)projection.invoke(null,hidden,"opponent","battlefield",false);
        if(Boolean.TRUE.equals(result.get("visible"))||result.get("name")!=null)throw new AssertionError("Face-down projection revealed identity");
        if(result.get("power")!=null||result.get("toughness")!=null||!Integer.valueOf(0).equals(result.get("damage")))throw new AssertionError("Hidden characteristics exposed");
        if(result.get("manaCost")!=null||result.get("typeLine")!=null||result.get("attachedTo")!=null||!java.util.List.of().equals(result.get("rules"))||!java.util.List.of().equals(result.get("types"))||!Map.of().equals(result.get("counters")))throw new AssertionError("Hidden inspection metadata exposed");
        if(!result.keySet().equals(java.util.Set.of("id","name","owner","controller","zone","visible","tapped","power","toughness","damage","attachedTo","manaCost","typeLine","rules","types","counters")))throw new AssertionError("Unexpected engine field crossed projection");
        if(!JsonParser.parseString("{\"sequence\":17}").getAsJsonObject().get("sequence").toString().equals("17"))throw new AssertionError("Integer representation regressed");
        System.out.println("PASS Java boundary: face-down identity redaction, explicit field whitelist and integer JSON.");
    }
}
