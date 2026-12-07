import com.google.gson.JsonObject;
import java.util.*;

/** Correlates upstream queries; no rules or engine actions are inferred here. Called under the bridge lock. */
final class DecisionProtocol {
    static final int VERSION=1;
    final String sessionId;
    String decisionId,category,status="closed",playerId,gameId;
    boolean optional;
    AmountAnswer amount;
    ChoiceWindow choiceWindow;
    String nativeMethod,detail;
    List<String> selected=List.of();
    List<Object> candidates=List.of();
    List<Object> groups=List.of();
    int callbackId;
    String commandId,submittedDecision,submissionStatus,engineAcceptance="unconfirmed";
    Long observedRevision;
    DecisionProtocol(String sessionId){this.sessionId=sessionId;}
    void open(String game,String player,int callback,String kind,boolean maySkip){
        gameId=game;playerId=player;callbackId=callback;category=kind;optional=maySkip;
        amount=null;choiceWindow=null;nativeMethod=null;detail=null;selected=List.of();candidates=List.of();groups=List.of();decisionId=UUID.randomUUID().toString();status="open";
    }
    void invalidate(String reason){status=reason;if(Set.of("completed","disconnected","unsupported").contains(reason)&&("queued".equals(submissionStatus)||"sent".equals(submissionStatus)))submissionStatus="unknown";}
    String reject(JsonObject input,long revision,Set<String> allowed){
        if(!input.has("engine")||!input.get("engine").isJsonObject())return "Decision context required";
        JsonObject e=input.getAsJsonObject("engine");
        if(!e.keySet().equals(Set.of("protocolVersion","sessionId","playerId","decisionId")))return "Invalid context fields";
        if(e.get("protocolVersion").getAsInt()!=VERSION)return "Unsupported protocol version";
        if(!sessionId.equals(e.get("sessionId").getAsString()) || !Objects.equals(playerId,e.get("playerId").getAsString()))return "Wrong session or player";
        if(!Objects.equals(gameId,input.get("gameId").getAsString()) || !Objects.equals(decisionId,e.get("decisionId").getAsString()))return "Wrong game or decision";
        if(!status.equals("open"))return "Decision already submitted or inactive";
        if(input.get("expectedSequence").getAsLong()!=revision)return "Stale state revision";
        boolean payload=(amount!=null&&input.get("actionId").getAsString().equals("amount")) || (category.equals("sideboard")&&input.get("actionId").getAsString().equals("sideboard"));
        if((!payload && input.getAsJsonArray("choices").size()!=0) || !allowed.contains(input.get("actionId").getAsString()))return "Unavailable decision response";
        if(input.has("holdPriority")){
            if(!input.get("holdPriority").isJsonPrimitive()||!input.get("holdPriority").getAsJsonPrimitive().isBoolean())return "Hold priority must be an explicit boolean";
            if(input.get("holdPriority").getAsBoolean()&&(!category.equals("priority")||!input.get("actionId").getAsString().startsWith("uuid:")))return "Hold priority applies only to an offered play/activation";
        }
        return null;
    }
    void submitted(String id){commandId=id;submittedDecision=decisionId;status="submitted";submissionStatus="queued";observedRevision=null;}
    void sent(String id,boolean success){if(Objects.equals(commandId,id)&&("queued".equals(submissionStatus)||"sent".equals(submissionStatus))){submissionStatus=success?"sent":"failed";if(!success&&Objects.equals(decisionId,submittedDecision))invalidate("failed");}}
    void timeout(){submissionStatus="unknown";invalidate("unknown");}
    boolean waitingForOtherPriority(boolean nativeOtherOwnsPriority){return nativeOtherOwnsPriority&&"callbackObserved".equals(submissionStatus)&&"submitted".equals(status);}
    void observe(int callback,long nextRevision){
        if(commandId!=null && callback>callbackId && ("queued".equals(submissionStatus)||"sent".equals(submissionStatus)||"unknown".equals(submissionStatus))){submissionStatus="callbackObserved";observedRevision=nextRevision;}
    }
    Map<String,Object> context(long revision,List<Object> choices,List<String> objects){
        Map<String,Object> decision=decisionId==null?null:map("id",decisionId,"category",category,"status",status,"revision",revision,
            "minSelections",1,"maxSelections",1,"optional",optional,"choices",status.equals("open")?choices:List.of(),"selectableObjects",status.equals("open")?objects:List.of());
        if(decision!=null){decision.put("nativeMethod",nativeMethod);decision.put("detail",detail);if(choiceWindow!=null)decision.put("choicePage",choiceWindow.projection());decision.put("selectedObjects",selected);decision.put("candidates",status.equals("open")?candidates:List.of());decision.put("groups",status.equals("open")?groups:List.of());if(amount!=null){decision.put("amounts",amount.projection());decision.put("totalMin",amount.min);decision.put("totalMax",amount.max);}}
        return map("protocolVersion",VERSION,"sessionId",sessionId,"playerId",playerId,"decision",decision,
            "submission",commandId==null?null:map("commandId",commandId,"decisionId",submittedDecision,"status",submissionStatus,"engineAcceptance",engineAcceptance,"observedRevision",observedRevision));
    }
    private static Map<String,Object> map(Object... pairs){Map<String,Object> m=new LinkedHashMap<>();for(int i=0;i<pairs.length;i+=2)m.put((String)pairs[i],pairs[i+1]);return m;}
}
