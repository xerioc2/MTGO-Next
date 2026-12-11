import com.google.gson.JsonParser;
import java.lang.reflect.Method;
import java.util.Map;
import mage.view.CardView;

/** Small boundary regression check, independent of server startup. */
public final class ProjectionChecks {
    private static final class Shown extends CardView {
        Shown(){super(true);faceDown=false;overrideId(java.util.UUID.randomUUID());}
        public boolean hideInfo(){return false;}
    }
    private static final class Hidden extends CardView {
        Hidden(){super(true);faceDown=true;name="Must never cross the bridge";overrideId(java.util.UUID.randomUUID());}
        public java.util.List<String> getRules(){return java.util.List.of("Private rules");}
        public String getTypeText(){return "Private type";}
        public String getManaCostStr(){return "{9}";}
        public String getExpansionSetCode(){return "PRIVATE";}
        public String getCardNumber(){return "secret-printing";}
        public String getLoyalty(){return "9";}
        public String getDefense(){return "8";}
        public boolean isToken(){return true;}
        public boolean isTransformed(){return true;}
    }
    public static void main(String[] args) throws Exception {
        Method projection=HeadlessBridge.class.getDeclaredMethod("card",CardView.class,String.class,String.class,boolean.class);
        projection.setAccessible(true);
        CardView hidden=new Hidden();
        var graveyard=new mage.view.CardsView();var first=new Shown();var last=new Shown();
        graveyard.put(first.getId(),first);graveyard.put(last.getId(),last);
        if(!last.getId().toString().equals(VisibleCardProjection.graveyard(graveyard,"viewer").get("topCardId")))throw new AssertionError("Native graveyard top order lost");
        graveyard.put(hidden.getId(),hidden);
        if(VisibleCardProjection.graveyard(graveyard,"viewer").get("topCardId")!=null)throw new AssertionError("A hidden top borrowed another card's identity");
        @SuppressWarnings("unchecked") Map<String,Object> result=(Map<String,Object>)projection.invoke(null,hidden,"opponent","battlefield",false);
        if(Boolean.TRUE.equals(result.get("visible"))||result.get("name")!=null)throw new AssertionError("Face-down projection revealed identity");
        if(result.get("power")!=null||result.get("toughness")!=null||!Integer.valueOf(0).equals(result.get("damage")))throw new AssertionError("Hidden characteristics exposed");
        if(result.get("manaCost")!=null||result.get("typeLine")!=null||result.get("attachedTo")!=null||!java.util.List.of().equals(result.get("rules"))||!java.util.List.of().equals(result.get("types"))||!Map.of().equals(result.get("counters")))throw new AssertionError("Hidden inspection metadata exposed");
        for(String field:java.util.List.of("printingId","loyalty","defense","nativeParentId","zoneId"))if(result.get(field)!=null)throw new AssertionError("Hidden artwork or characteristics exposed: "+field);
        if(!java.util.List.of().equals(result.get("attachments")))throw new AssertionError("Hidden attachment identities exposed");
        if(!java.util.List.of().equals(result.get("colors")))throw new AssertionError("Hidden colors exposed");
        for(String field:java.util.List.of("token","transformed","flipped"))if(!Boolean.FALSE.equals(result.get(field)))throw new AssertionError("Hidden presentation flag exposed: "+field);
        if(!result.keySet().equals(java.util.Set.of("id","name","owner","controller","zone","visible","tapped","power","toughness","damage","attachedTo","manaCost","typeLine","rules","types","counters","printingId","colors","loyalty","defense","token","transformed","flipped","nativeParentId","attachments","zoneId")))throw new AssertionError("Unexpected engine field crossed projection");
        if(!JsonParser.parseString("{\"sequence\":17}").getAsJsonObject().get("sequence").toString().equals("17"))throw new AssertionError("Integer representation regressed");
        Class<?> peerClass=java.util.Arrays.stream(HeadlessBridge.class.getDeclaredClasses()).filter(c->c.getSimpleName().equals("Peer")).findFirst().orElseThrow();
        var constructor=peerClass.getDeclaredConstructor(String.class,boolean.class);constructor.setAccessible(true);
        mage.interfaces.MageClient peer=(mage.interfaces.MageClient)constructor.newInstance("projection-check",false);
        var captured=new java.io.ByteArrayOutputStream();var previous=System.out;
        try(var output=new java.io.PrintStream(captured, true,java.nio.charset.StandardCharsets.UTF_8)){System.setOut(output);peer.showMessage("NATIVE_SESSION_SENTINEL");peer.showError("NATIVE_SESSION_SENTINEL");}finally{System.setOut(previous);}
        if(captured.toString(java.nio.charset.StandardCharsets.UTF_8).contains("NATIVE_SESSION_SENTINEL"))throw new AssertionError("Raw native notice leaked into bridge diagnostics");
        var gameField=peerClass.getDeclaredField("gameId");gameField.setAccessible(true);var game=java.util.UUID.randomUUID();gameField.set(peer,game);
        var noticeField=HeadlessBridge.class.getDeclaredField("nativeNotice");noticeField.setAccessible(true);
        peer.onCallback(new mage.interfaces.callback.ClientCallback(mage.interfaces.callback.ClientCallbackMethod.GAME_INFORM_PERSONAL,java.util.UUID.randomUUID(),new mage.view.GameClientMessage(null,null,"Foreign game private message")));
        if(noticeField.get(null)!=null)throw new AssertionError("Foreign game personal message exposed");
        var personal=new mage.interfaces.callback.ClientCallback(mage.interfaces.callback.ClientCallbackMethod.GAME_INFORM_PERSONAL,game,new mage.view.GameClientMessage(null,null,"<b>Native explanation</b>"));personal.setMessageId(1);peer.onCallback(personal);
        if(!"Native explanation".equals(noticeField.get(null)))throw new AssertionError("Authorized native feedback was not normalized");
        System.out.println("PASS Java boundary: face-down identity redaction, explicit field whitelist and integer JSON.");
    }
}
