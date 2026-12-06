import com.google.gson.*;
import mage.view.*;
import java.time.Instant;
import java.util.*;

/** Player-specific native draft normalization. No packs, picks, passing, ratings or rules are generated here. */
final class DraftLane {
    UUID id;
    String status="idle",decisionId,error,lastCommand,lastCard,lastSubmission="none";
    long revision,decisionRevision,deadlineMillis,submittedNanos,restoredDeadlineMillis;
    int restoredPickKey;
    int pack,pick,packCount,reportedSeconds,lastSentKey;
    boolean authority,pending,joinRequested;
    final List<String> seats=new ArrayList<>(),setNames=new ArrayList<>();
    final LinkedHashMap<UUID,Map<String,Object>> booster=new LinkedHashMap<>(),picks=new LinkedHashMap<>();
    final Set<UUID> requested=new HashSet<>();
    static Map<String,Object> map(Object... values){return LimitedLane.map(values);}
    void reset(){id=null;status="idle";decisionId=null;error=null;lastCommand=null;lastCard=null;lastSubmission="none";revision++;decisionRevision=0;deadlineMillis=restoredDeadlineMillis=0;pack=pick=packCount=reportedSeconds=lastSentKey=restoredPickKey=0;authority=pending=joinRequested=false;seats.clear();setNames.clear();booster.clear();picks.clear();requested.clear();}
    void begin(UUID nativeId){if(id!=null&&!id.equals(nativeId))throw new IllegalStateException("Foreign native draft");id=nativeId;if(status.equals("idle"))status="waiting";revision++;}
    static int key(int pack,int pick){return pack*1000+pick;}
    static Map<String,Object> card(SimpleCardView value){
        if(value.getId()==null)throw new IllegalArgumentException("Native draft card lacks instance identity");
        var row=LimitedLane.row(value.getExpansionSetCode(),value.getCardNumber(),1,false);var result=new LinkedHashMap<>(row.metadata());
        result.remove("quantity");result.put("printingId","xmage:"+value.getExpansionSetCode().toLowerCase(Locale.ROOT)+":"+value.getCardNumber());result.put("id",value.getId().toString());return result;
    }
    static LinkedHashMap<UUID,Map<String,Object>> cards(SimpleCardsView values){
        if(values==null||values.size()>500)throw new IllegalArgumentException("Native private draft card bounds exceeded");
        var result=new LinkedHashMap<UUID,Map<String,Object>>();for(var c:values.values())if(result.put(c.getId(),card(c))!=null)throw new IllegalArgumentException("Duplicate native draft instance");return result;
    }
    private void ownPicks(SimpleCardsView values){
        // Late RPC answers can contain an earlier snapshot. They cannot erase a newer own pool.
        if(values.size()<picks.size())return;var next=cards(values);if(!next.keySet().containsAll(picks.keySet()))throw new IllegalStateException("Native own draft pool changed identity");picks.clear();picks.putAll(next);
    }
    boolean observe(DraftClientMessage message){
        if(Set.of("complete","terminated").contains(status))return false;
        var view=message.getDraftView();if(view==null||view.getPlayers().size()>16||view.getSetNames().size()>16)throw new IllegalArgumentException("Invalid native draft header");
        int nextKey=key(view.getBoosterNum(),view.getCardNum()),currentKey=key(pack,pick);if(nextKey<currentKey)return false;
        if(nextKey>currentKey){pack=view.getBoosterNum();pick=view.getCardNum();decisionId=null;booster.clear();deadlineMillis=0;status="waiting";pending=false;}
        seats.clear();seats.addAll(view.getPlayers());setNames.clear();setNames.addAll(view.getSetNames());packCount=setNames.size();
        var choice=message.getDraftPickView();if(choice!=null){
            ownPicks(choice.getPicks());authority=true;
            if(choice.isPicking()&&!choice.getBooster().isEmpty()&&nextKey>lastSentKey){
                var next=cards(choice.getBooster());if(next.keySet().stream().anyMatch(picks::containsKey))throw new IllegalStateException("Already-picked card offered by native draft");
                if(decisionId==null){decisionId=UUID.randomUUID().toString();decisionRevision=++revision;}
                else if(!booster.keySet().equals(next.keySet()))throw new IllegalStateException("Native current booster changed without a new pick");
                booster.clear();booster.putAll(next);status="picking";pending=false;error=null;reportedSeconds=choice.getTimeout();
                long receivedDeadline=reportedSeconds<=0?0:System.currentTimeMillis()+reportedSeconds*1000L;
                // Persist only a conservative display bound. A cached deadline never grants authority;
                // the live SDK callback must independently authorize this exact native pack/pick.
                if(restoredPickKey==nextKey&&restoredDeadlineMillis>0&&receivedDeadline>0)receivedDeadline=Math.min(receivedDeadline,restoredDeadlineMillis);
                if(deadlineMillis==0||receivedDeadline>0&&receivedDeadline<deadlineMillis)deadlineMillis=receivedDeadline;
                revision++;return true;
            }
            if(!choice.isPicking()){decisionId=null;booster.clear();deadlineMillis=0;if(!Set.of("complete","terminated").contains(status))status="waiting";}
        }
        revision++;return false;
    }
    String reject(JsonObject input,String generation,LimitedLane event){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","expectedRevision","eventId","tableId","playerId","draftId","decisionId","pack","pick","cardId")))return "Invalid draft command fields";
        if(!"1".equals(input.get("protocolVersion").getAsBigDecimal().toPlainString())||!generation.equals(input.get("sessionId").getAsString()))return "Expired draft session";
        if(id==null||!id.toString().equals(input.get("draftId").getAsString())||!Objects.toString(event.tournamentId,"").equals(input.get("eventId").getAsString())||!Objects.toString(event.tableId,"").equals(input.get("tableId").getAsString())||!Objects.toString(event.playerId,"").equals(input.get("playerId").getAsString()))return "Wrong owned draft or event";
        if(!authority||pending||!status.equals("picking")||decisionId==null||!decisionId.equals(input.get("decisionId").getAsString())||decisionRevision!=input.get("expectedRevision").getAsBigDecimal().longValueExact()||pack!=input.get("pack").getAsBigDecimal().intValueExact()||pick!=input.get("pick").getAsBigDecimal().intValueExact())return "Native pack or pick changed; review the current decision";
        if(!booster.containsKey(UUID.fromString(input.get("cardId").getAsString())))return "Card is not in the currently offered native booster";return null;
    }
    void submitted(String command,UUID card){lastCommand=command;lastCard=card.toString();lastSubmission="queued";pending=true;submittedNanos=System.nanoTime();requested.add(card);lastSentKey=key(pack,pick);decisionId=null;booster.clear();deadlineMillis=0;status="waiting";revision++;}
    void answer(String command,UUID card,DraftPickView answer,boolean connected){
        if(answer!=null)ownPicks(answer.getPicks());if(!Objects.equals(command,lastCommand))return;
        lastSubmission=picks.containsKey(card)?"observed":answer!=null?"rejected":"unknown";pending=false;
        if(!lastSubmission.equals("observed")){error=connected?"XMage did not confirm this pick. Review the current native pack; no automatic retry.":"Connection lost; the pick outcome is uncertain. Restore the living event without replay.";boolean fresh=decisionId!=null&&key(pack,pick)>lastSentKey;if(lastSubmission.equals("unknown")&&!fresh&&!Set.of("complete","terminated").contains(status))pause(error);}
        revision++;
    }
    void complete(){status="complete";decisionId=null;booster.clear();deadlineMillis=0;pending=false;revision++;}
    void completedPool(DeckView deck){
        var all=new SimpleCardsView();all.putAll(deck.getCards());all.putAll(deck.getSideboard());ownPicks(all);authority=true;complete();
    }
    void pause(String why){status="unknown";error=why;decisionId=null;booster.clear();deadlineMillis=0;pending=false;revision++;}
    void terminate(){status="terminated";decisionId=null;booster.clear();pending=false;deadlineMillis=0;revision++;}
    Map<String,Object> projection(String generation,LimitedLane event){
        var own=authority?new ArrayList<>(picks.values()):List.of();var offered=authority?new ArrayList<>(booster.values()):List.of();
        long manual=authority?picks.keySet().stream().filter(requested::contains).count():0;
        return map("protocolVersion",1,"sessionId",generation,"revision",revision,"status",status,"eventId",event.tournamentId,"tableId",event.tableId,"playerId",event.playerId,"draftId",id,"configuration",event.configuration,"pack",pack,"pick",pick,"packCount",packCount,"passing",pack==0?null:pack%2==1?"left":"right","seats",new ArrayList<>(seats),"setNames",new ArrayList<>(setNames),"decisionId",decisionId,"decisionRevision",decisionRevision,"reportedSeconds",reportedSeconds,"deadlineUtc",deadlineMillis<=0?null:Instant.ofEpochMilli(deadlineMillis).toString(),"pending",pending,"authority",authority,"booster",offered,"picks",own,"manualPicksObserved",manual,"engineSelectionsObserved",own.size()-manual,"submission",lastSubmission,"commandId",lastCommand,"requestedCardId",lastCard,"error",error);
    }
    JsonObject record(){return new Gson().toJsonTree(map("draft",id,"requested",requested,"lastCard",lastCard,"lastSubmission",lastSubmission,"pickKey",key(pack,pick),"displayDeadline",deadlineMillis)).getAsJsonObject();}
    void restore(JsonObject value){reset();if(value!=null&&value.has("draft")){id=UUID.fromString(value.get("draft").getAsString());for(var p:value.getAsJsonArray("requested"))requested.add(UUID.fromString(p.getAsString()));if(value.has("lastCard"))lastCard=value.get("lastCard").getAsString();if(value.has("pickKey")&&value.has("displayDeadline")){restoredPickKey=value.get("pickKey").getAsInt();restoredDeadlineMillis=value.get("displayDeadline").getAsLong();}lastSubmission="unknown";status="restoring";authority=false;joinRequested=true;}}
}
