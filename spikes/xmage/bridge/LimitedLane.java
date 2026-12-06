import com.google.gson.*;
import mage.cards.*;
import mage.cards.decks.*;
import mage.cards.repository.CardInfo;
import mage.game.tournament.*;
import mage.players.PlayerType;
import mage.remote.SessionImpl;
import mage.view.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/** Owned native event/pool projection. No booster generation, deck builder, pairing or result calculation. */
final class LimitedLane {
    private static final Gson JSON=new Gson();
    UUID roomId,tableId,tournamentId,playerId,decisionTable;
    String status="idle",nativeState="",configuration="m10-six",startCommandId,error,decisionId,phase,fingerprint,submission="none",recovery="none";
    String nativeResult,startedAt,endedAt;
    long revision,decisionRevision;
    int playerCount=2,rounds=1,timeRemaining;
    boolean pending,authority;
    final Map<String,Row> pool=new LinkedHashMap<>(),basics=new LinkedHashMap<>();
    final Map<String,Integer> main=new LinkedHashMap<>(),extra=new LinkedHashMap<>();
    final List<Object> standings=new ArrayList<>(),games=new ArrayList<>();
    DeckCardLists submittedDeck;
    record Row(String id,String set,String number,String name,int quantity,Map<String,Object> metadata){}
    static Map<String,Object> map(Object... pairs){var result=new LinkedHashMap<String,Object>();for(int i=0;i<pairs.length;i+=2)result.put((String)pairs[i],pairs[i+1]);return result;}
    static String plain(String text){return text==null?"":text.replaceAll("<[^>]*>","");}
    static String digest(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
    static String key(String set,String number){return set+"|"+number;}
    static boolean isDraft(String config){return Set.of("m10-draft-swiss","m10-draft-elimination","cube-pauper-swiss").contains(config);}
    static String kind(String config){return config.startsWith("cube-")?"cube":isDraft(config)?"draft":"sealed";}
    static String tournamentType(String config){return switch(config){case "m10-six","m15-six"->"Sealed Swiss";case "m10-draft-swiss"->"Booster Draft Swiss";case "m10-draft-elimination"->"Booster Draft Elimination";case "cube-pauper-swiss"->"Booster Draft Swiss (Cube)";default->throw new IllegalArgumentException("Unsupported native Limited configuration");};}
    static String setCode(String config){return switch(config){case "m10-six","m10-draft-swiss","m10-draft-elimination","cube-pauper-swiss"->"M10";case "m15-six"->"M15";default->throw new IllegalArgumentException("Unsupported native Limited product configuration");};}
    static List<Object> configurations(SessionImpl session){
        boolean ready=Arrays.asList(session.getDeckTypes()).contains("Limited")&&Arrays.asList(session.getPlayerTypes()).contains(PlayerType.COMPUTER_MAD)&&session.getTournamentTypes().stream().anyMatch(t->t.getName().equals("Sealed Swiss"));
        if(!ready)return List.of();
        var types=session.getTournamentTypes().stream().map(t->t.getName()).toList();var cubes=Arrays.asList(session.getDraftCubes());
        return List.of("m10-six","m15-six","m10-draft-swiss","m10-draft-elimination","cube-pauper-swiss").stream().filter(id->Sets.findSet(setCode(id))!=null&&types.contains(tournamentType(id))&&(!kind(id).equals("cube")||cubes.contains("Cube Tutor 360 Pauper"))).map(id->(Object)map("id",id,"name",kind(id).equals("cube")?"Cube Tutor 360 Pauper":Sets.findSet(setCode(id)).getName()+(isDraft(id)?" - three native boosters":" - six native boosters"),"kind",kind(id),"structure",id.endsWith("elimination")?"Elimination":"Swiss","nativeTournamentType",tournamentType(id),"cube",kind(id).equals("cube")?"Cube Tutor 360 Pauper":null,"setCode",setCode(id),"boosters",isDraft(id)?3:6,"minimumDeckSize",40,"playerCounts",isDraft(id)?List.of(4,8):List.of(2,4),"opponents",List.of("computer"),"collation",kind(id).equals("cube")?"Installed native Cube definition and native 15-card boosters":"Pinned XMage booster implementation; paper collation is not certified")).toList();
    }
    static TournamentOptions options(String config,int count){
        boolean draft=isDraft(config);if(draft?(count!=4&&count!=8):(count!=2&&count!=4))throw new IllegalArgumentException("Unsupported native Limited pod size");
        var result=new TournamentOptions("MTGO Next Limited","Two Player Duel",false);result.setTournamentType(tournamentType(config));result.setPassword("");result.setWatchingAllowed(false);result.setNumberRounds(count==8?3:count==4?2:1);
        result.getPlayerTypes().add(PlayerType.HUMAN);for(int i=1;i<count;i++)result.getPlayerTypes().add(PlayerType.COMPUTER_MAD);
        var match=result.getMatchOptions();match.setDeckType("Limited");match.setLimited(true);match.setWinsNeeded(2);match.setMatchTimeLimit(mage.constants.MatchTimeLimit.MIN__60);match.setMullgianType(mage.game.mulligan.MulliganType.LONDON);
        LimitedOptions limited=draft?new mage.game.draft.DraftOptions():new LimitedOptions();if(limited instanceof mage.game.draft.DraftOptions d)d.setTiming(mage.game.draft.DraftOptions.TimingOption.BEGINNER);limited.setConstructionTime(0);limited.setNumberBoosters(draft?3:6);if(kind(config).equals("cube"))limited.setDraftCubeName("Cube Tutor 360 Pauper");else for(int i=0;i<(draft?3:6);i++)limited.getSetCodes().add(setCode(config));result.setLimitedOptions(limited);return result;
    }
    boolean active(){return !Set.of("idle","finished","terminated","failed").contains(status);}
    boolean owned(TableClientMessage message){return tableId!=null&&(tableId.equals(message.getCurrentTableId())||tableId.equals(message.getParentTableId()));}
    void reset(String config,int count,String command){setCode(config);configuration=config;playerCount=count;rounds=count==8?3:count==4?2:1;startCommandId=command;tableId=null;tournamentId=null;playerId=null;decisionTable=null;decisionId=null;phase=null;fingerprint=null;error=null;nativeResult=null;nativeState="";startedAt=null;endedAt=null;pool.clear();basics.clear();main.clear();extra.clear();standings.clear();games.clear();submittedDeck=null;submission="none";pending=true;authority=false;status="starting";revision++;}
    static Row row(String setCode,String number,int count,boolean basic){
        var set=Sets.findSet(setCode);if(set==null)throw new IllegalArgumentException("Unknown native pool set");
        var printing=set.getSetCardInfo().stream().filter(c->c.getCardNumber().equals(number)).findFirst().orElseThrow(()->new IllegalArgumentException("Unknown native pool printing"));
        var card=CardImpl.createCard(printing.getCardClass(),new CardSetInfo(printing.getName(),set.getCode(),printing.getCardNumber(),printing.getRarity()));var info=new CardInfo(card);
        if(basic&&(!card.isBasic()||!card.isLand()))throw new IllegalStateException("Offered basic printing is not a native basic land");
        var colors=new ArrayList<String>();if(card.getColor().isWhite())colors.add("W");if(card.getColor().isBlue())colors.add("U");if(card.getColor().isBlack())colors.add("B");if(card.getColor().isRed())colors.add("R");if(card.getColor().isGreen())colors.add("G");
        String sub=info.getSubTypes().toString().replace("[","").replace("]","").replace(", "," ");String type=(String.join(" ",info.getSupertypes().stream().map(Object::toString).toList())+" "+String.join(" ",info.getTypes().stream().map(Object::toString).toList())).trim()+(sub.isBlank()?"":" - "+sub);
        String id=(basic?"b":"p")+digest(key(set.getCode(),number)).substring(0,24);
        var result=new Row(id,set.getCode(),number,printing.getName(),count,map("id",id,"name",printing.getName(),"set",set.getCode(),"number",number,"manaCost",card.getManaCost().getText(),"manaValue",info.getManaValue(),"colors",colors,"types",info.getTypes().stream().map(t->t.name().toLowerCase(Locale.ROOT)).toList(),"typeLine",type,"rarity",printing.getRarity().name().toLowerCase(Locale.ROOT),"rules",info.getRules().stream().map(LimitedLane::plain).toList(),"quantity",count));
        if(card.isCreature()){result.metadata().put("power",card.getPower().toString());result.metadata().put("toughness",card.getToughness().toString());}return result;
    }
    void capture(TableClientMessage message,String nextPhase){
        if(!owned(message)||message.getDeck()==null)throw new IllegalStateException("Foreign Limited pool callback rejected");
        var totals=new TreeMap<String,Integer>();var mains=new HashMap<String,Integer>();var ids=new HashSet<UUID>();
        for(boolean side:List.of(false,true))for(var c:(side?message.getDeck().getSideboard():message.getDeck().getCards()).values()){
            if(!ids.add(c.getId()))throw new IllegalStateException("Duplicate native pool instance");String key=key(c.getExpansionSetCode(),c.getCardNumber());totals.merge(key,1,Integer::sum);if(!side)mains.merge(key,1,Integer::sum);
        }
        if(ids.isEmpty()||ids.size()>1000)throw new IllegalStateException("Invalid native pool size");
        boolean initial=pool.isEmpty();var oldMain=new HashMap<>(main);var oldExtra=new HashMap<>(extra);boolean restoreDraft=recovery.equals("restoring")&&Objects.equals(phase,nextPhase)&&Objects.equals(decisionTable,message.getCurrentTableId());
        if(initial){for(var e:totals.entrySet()){var p=e.getKey().split("\\|",2);var row=row(p[0],p[1],e.getValue(),false);pool.put(row.id(),row);}fingerprint=digest(totals.toString());
            var set=Sets.findSet(setCode(configuration));for(String name:List.of("Plains","Island","Swamp","Mountain","Forest")){var p=set.getSetCardInfo().stream().filter(c->c.getName().equals(name)).findFirst().orElseThrow();var r=row(set.getCode(),p.getCardNumber(),0,true);basics.put(r.id(),r);}
        }
        main.clear();extra.clear();
        for(var r:pool.values()){
            int total=totals.getOrDefault(key(r.set(),r.number()),0);if(total<r.quantity())throw new IllegalStateException("Native callback no longer contains the owned pool printing");
            int nativeMain=mains.getOrDefault(key(r.set(),r.number()),0);main.put(r.id(),r.quantity()-Math.min(r.quantity(),total-nativeMain));
        }
        for(var r:basics.values()){
            var original=pool.values().stream().filter(p->p.set().equals(r.set())&&p.number().equals(r.number())).findFirst();int poolMain=original.map(p->main.get(p.id())).orElse(0);
            extra.put(r.id(),Math.max(0,mains.getOrDefault(key(r.set(),r.number()),0)-poolMain));
        }
        if(restoreDraft){
            for(var e:oldMain.entrySet())if(pool.containsKey(e.getKey())&&e.getValue()>=0&&e.getValue()<=pool.get(e.getKey()).quantity())main.put(e.getKey(),e.getValue());
            for(var e:oldExtra.entrySet())if(basics.containsKey(e.getKey())&&e.getValue()>=0&&e.getValue()<=250)extra.put(e.getKey(),e.getValue());
        }
        phase=nextPhase;status=nextPhase.equals("construction")?"constructing":"sideboarding";decisionTable=message.getCurrentTableId();decisionId=UUID.randomUUID().toString();timeRemaining=message.getTime();decisionRevision=++revision;pending=false;authority=true;error=null;submission="none";if(recovery.equals("restoring"))recovery="restored";
    }
    DeckCardLists answer(JsonArray choices){
        if(choices.size()!=pool.size()+basics.size())throw new IllegalArgumentException("Every pool and basic-land allocation is required");
        var selected=new HashMap<String,Integer>();for(var value:choices){var entry=value.getAsJsonObject();if(!entry.keySet().equals(Set.of("id","main")))throw new IllegalArgumentException("Invalid pool allocation fields");String id=entry.get("id").getAsString();int count=entry.get("main").getAsBigDecimal().intValueExact();var p=pool.get(id);if((p==null&&!basics.containsKey(id))||count<0||count>(p==null?250:p.quantity())||selected.putIfAbsent(id,count)!=null)throw new IllegalArgumentException("Allocation exceeds the owned pool or permitted basic lands");}
        if(pool.values().stream().mapToInt(Row::quantity).sum()+basics.keySet().stream().mapToInt(selected::get).sum()>1000)throw new IllegalArgumentException("This client supports at most 1000 pool cards including added basics");
        var deck=new DeckCardLists();deck.setName("Owned Sealed event deck");for(var r:pool.values()){int count=selected.get(r.id());if(count>0)deck.getCards().add(new DeckCardInfo(r.name(),r.number(),r.set(),count));if(count<r.quantity())deck.getSideboard().add(new DeckCardInfo(r.name(),r.number(),r.set(),r.quantity()-count));}for(var r:basics.values()){int count=selected.get(r.id());if(count>0)deck.getCards().add(new DeckCardInfo(r.name(),r.number(),r.set(),count));}
        main.clear();extra.clear();for(var r:pool.values())main.put(r.id(),selected.get(r.id()));for(var r:basics.values())extra.put(r.id(),selected.get(r.id()));return deck;
    }
    void observe(TournamentView view){
        if(Set.of("terminated","failed").contains(status))return;
        String old=JSON.toJson(map("nativeState",nativeState,"standings",standings,"games",games,"end",endedAt));
        nativeState=plain(view.getTournamentState());startedAt=view.getStartTime().toInstant().toString();endedAt=view.getEndTime()==null?null:view.getEndTime().toInstant().toString();
        standings.clear();for(var p:view.getPlayers())standings.add(map("name",plain(p.getName()),"state",plain(p.getState()),"points",p.getPoints(),"results",plain(p.getResults()),"quit",p.hasQuit()));
        games.clear();for(var round:view.getRounds())for(var g:round.getGames())games.add(map("round",g.getRoundNum(),"matchId",g.getMatchId(),"gameId",g.getGameId(),"tableId",g.getTableId(),"players",plain(g.getPlayers()),"state",plain(g.getState()).replaceAll(" \\(.*\\)$",""),"result",plain(g.getResult())));
        if(games.size()>256||standings.size()>16)throw new IllegalStateException("Native event projection exceeds bounds");
        if(endedAt!=null){status="finished";decisionId=null;pending=false;nativeResult=JSON.toJson(standings);}
        if(!old.equals(JSON.toJson(map("nativeState",nativeState,"standings",standings,"games",games,"end",endedAt))))revision++;
    }
    Map<String,Object> projection(String session,List<Object> configs){
        var entries=new ArrayList<Object>();if(authority)for(var r:pool.values()){var c=new LinkedHashMap<>(r.metadata());c.put("main",main.getOrDefault(r.id(),0));entries.add(c);}
        var lands=new ArrayList<Object>();if(authority)for(var r:basics.values()){var c=new LinkedHashMap<>(r.metadata());c.put("main",extra.getOrDefault(r.id(),0));lands.add(c);}
        return map("protocolVersion",1,"sessionId",session,"revision",revision,"status",status,"nativeState",nativeState,"configurations",configs,"configuration",configuration,"playerCount",playerCount,"roundCount",rounds,"tableId",tableId,"eventId",tournamentId,"playerId",playerId,"startCommandId",startCommandId,"decisionId",decisionId,"decisionRevision",decisionRevision,"decisionTableId",decisionTable,"phase",phase,"timeRemaining",timeRemaining,"pending",pending,"submission",submission,"poolFingerprint",authority?fingerprint:null,"pool",entries,"basics",lands,"standings",new ArrayList<>(standings),"games",new ArrayList<>(games),"startedAt",startedAt,"endedAt",endedAt,"error",error,"recovery",recovery);
    }
    JsonObject record(){
        return JSON.toJsonTree(map("room",roomId,"table",tableId,"event",tournamentId,"player",playerId,"configuration",configuration,"players",playerCount,"start",startCommandId,"fingerprint",fingerprint,"phase",phase,"decisionTable",decisionTable,"pool",pool.values().stream().map(r->map("set",r.set(),"number",r.number(),"quantity",r.quantity())).toList(),"main",main,"extra",extra)).getAsJsonObject();
    }
    void restore(JsonObject value){
        reset(value.get("configuration").getAsString(),value.get("players").getAsInt(),value.get("start").getAsString());roomId=UUID.fromString(value.get("room").getAsString());tableId=UUID.fromString(value.get("table").getAsString());tournamentId=UUID.fromString(value.get("event").getAsString());playerId=UUID.fromString(value.get("player").getAsString());fingerprint=!value.has("fingerprint")||value.get("fingerprint").isJsonNull()?null:value.get("fingerprint").getAsString();phase=value.has("phase")?value.get("phase").getAsString():null;decisionTable=value.has("decisionTable")?UUID.fromString(value.get("decisionTable").getAsString()):null;
        for(var e:value.getAsJsonArray("pool")){var r=e.getAsJsonObject();var row=row(r.get("set").getAsString(),r.get("number").getAsString(),r.get("quantity").getAsInt(),false);pool.put(row.id(),row);}
        var set=Sets.findSet(setCode(configuration));for(String name:List.of("Plains","Island","Swamp","Mountain","Forest")){var p=set.getSetCardInfo().stream().filter(c->c.getName().equals(name)).findFirst().orElseThrow();var r=row(set.getCode(),p.getCardNumber(),0,true);basics.put(r.id(),r);}
        for(var e:value.getAsJsonObject("main").entrySet())main.put(e.getKey(),e.getValue().getAsInt());for(var e:value.getAsJsonObject("extra").entrySet())extra.put(e.getKey(),e.getValue().getAsInt());status="restoring";recovery="restoring";authority=false;pending=false;
    }
}
