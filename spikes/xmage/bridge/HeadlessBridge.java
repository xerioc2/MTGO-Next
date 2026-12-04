import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.google.gson.JsonArray;
import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import mage.cards.decks.DeckCardInfo;
import mage.cards.decks.DeckCardLists;
import mage.constants.*;
import mage.game.match.MatchOptions;
import mage.interfaces.MageClient;
import mage.interfaces.callback.ClientCallback;
import mage.remote.Connection;
import mage.remote.SessionImpl;
import mage.utils.MageVersion;
import mage.view.*;

import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;

/** Isolated local research bridge. Never exposes engine objects or the harness opponent's view. */
public final class HeadlessBridge {
    private static final Gson JSON = new Gson();
    private static final AtomicLong SEQUENCE = new AtomicLong();
    private static final List<String> LOG = new ArrayList<>();
    private static long logOmitted;
    private static final Map<String, Reply> ALLOWED = new LinkedHashMap<>();
    private static final Map<String, String> RECEIPTS = new LinkedHashMap<>();
    private static final Map<String, String> RECEIPT_PAYLOADS = new HashMap<>();
    private static final Set<ArrayBlockingQueue<String>> STREAMS = ConcurrentHashMap.newKeySet();
    private static final ExecutorService RESPONSES = Executors.newSingleThreadExecutor();
    private static Peer viewer;
    private static Peer opponent;
    private static String currentJson;
    private static boolean inFlight;
    private static HttpServer server;
    private static BridgeAccess ACCESS;
    private static final ExecutorService HTTP = Executors.newFixedThreadPool(12);
    private static final ScheduledExecutorService WATCHDOG=Executors.newSingleThreadScheduledExecutor();
    private static final ScheduledExecutorService HEARTBEATS=Executors.newScheduledThreadPool(2);
    private static long submittedAt;
    private static long matchSubmittedAt;
    private static final DecisionProtocol PROTOCOL = new DecisionProtocol(Optional.ofNullable(System.getenv("MTGONEXT_BRIDGE_SESSION")).orElseGet(()->UUID.randomUUID().toString()));
    private static final Semaphore STREAM_SLOTS = new Semaphore(8);
    private static final String SCENARIO=Optional.ofNullable(System.getenv("MTGONEXT_BRIDGE_SCENARIO")).orElse("default");
    private static final boolean PLAYABLE=SCENARIO.equals("play");
    private static final MatchLane MATCH=new MatchLane();
    private static final ScheduledExecutorService MATCH_POLL=Executors.newSingleThreadScheduledExecutor();
    private static final Map<String,String> CONTROL_RECEIPTS=new LinkedHashMap<>(),CONTROL_PAYLOADS=new LinkedHashMap<>();

    private record Reply(String kind, Object value, UUID gameId) {}
    private static Map<String,Object> map(Object... values) {
        Map<String,Object> result = new LinkedHashMap<>();
        for(int i=0;i<values.length;i+=2) result.put((String)values[i], values[i+1]);
        return result;
    }
    private static synchronized void log(String line) {
        System.out.println("BRIDGE " + line);
        LOG.add(line); if(LOG.size()>(PLAYABLE?1000:80)){LOG.remove(0);logOmitted++;}
    }

    private static final class Peer implements MageClient {
        final String name;
        final boolean harness;
        final SessionImpl session;
        volatile UUID gameId;
        volatile UUID playerId;
        volatile UUID chatId;
        volatile GameView view;
        volatile String prompt = "Connecting";
        volatile boolean lost;
        DeckCardLists matchDeck;
        boolean counterSubmitted;
        boolean live(){return !lost && session.isConnected();}
        private final CallbackOrder order = new CallbackOrder();
        Peer(String name, boolean harness) {this.name=name;this.harness=harness;this.session=new SessionImpl(this);}
        void connect() {
            Connection connection = new Connection("&numberOfCallRetries=1&timeout=5000");
            connection.setHost("127.0.0.1"); connection.setPort(17181);
            connection.setProxyType(Connection.ProxyType.NONE);
            connection.setUsername(name); connection.setPassword("");
            if(!session.connectStart(connection) || !session.isConnected() || !session.isServerReady())
                throw new IllegalStateException("Could not establish local XMage session: " + name);
            RemotingPolicy.singleAttempt(session);
            HEARTBEATS.scheduleWithFixedDelay(()->{if(live())session.ping();},5,10,TimeUnit.SECONDS);
            log("CONNECTED " + name + " version=" + getVersion());
        }
        public MageVersion getVersion(){ return new MageVersion(MageClient.class); }
        public void connected(String message){lost=false;log("SESSION " + name + " connected");}
        public void disconnected(boolean ask, boolean keep){
            synchronized(HeadlessBridge.class){lost=true;prompt="Disconnected";ALLOWED.clear();PROTOCOL.invalidate("disconnected");inFlight=false;if(PLAYABLE)MATCH.state("disconnected");if(harness&&viewer!=null)viewer.prompt="Test opponent disconnected; restart the local bridge";publish();}
        }
        public void showMessage(String message){log(harness?"MESSAGE Test opponent session notice":"MESSAGE " + name + " " + message);}
        public void showError(String message){log("ERROR " + name + " session operation failed");}
        public void onNewConnection(){}
        public synchronized void onCallback(ClientCallback callback){
            try {
              synchronized(HeadlessBridge.class){
                // Delivery can reorder public chat and views. Deduplicate events without dropping late log entries.
                if(!order.event(callback.getMessageId()))return;
                callback.decompressData();
                Object data=callback.getData(); String method=callback.getMethod().name();
                if(PLAYABLE&&!harness&&method.equals("SHOW_USERMESSAGE")&&data instanceof List<?> notice&&notice.size()==2&&Set.of("Join Table","Submit deck").contains(String.valueOf(notice.get(0)))){
                    String detail=plain(String.valueOf(notice.get(1)));String secret=session.getSessionId();if(secret!=null&&!secret.isEmpty())detail=detail.replace(secret,"[session]");MATCH.error=detail.substring(0,Math.min(detail.length(),4000));publish();return;
                }
                if(PLAYABLE&&!harness&&method.equals("END_GAME_INFO")&&data instanceof GameEndView end&&end.getMatchView()!=null&&Objects.equals(MATCH.tableId,end.getMatchView().getTableId())){
                    MATCH.lastGameResult=plain(end.getGameInfo());MATCH.scores=end.getPlayers().stream().map(p->(Object)map("playerId",p.getPlayerId(),"name",p.getName(),"wins",p.getWins())).toList();
                    if(end.getMatchView().getEndTime()!=null){MATCH.result=end.getMatchView().getResult();MATCH.controlPending=false;MATCH.state("finished");ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;prompt="Match complete: "+MATCH.result;}
                    publish();return;
                }
                if(PLAYABLE&&method.equals("SIDEBOARD")&&data instanceof TableClientMessage side){
                    if(!Objects.equals(MATCH.tableId,side.getCurrentTableId()))return;
                    if(harness){RESPONSES.execute(()->session.submitDeck(side.getCurrentTableId(),matchDeck.copy()));return;}
                    if(side.getFlag()){ALLOWED.clear();PROTOCOL.invalidate("unsupported");MATCH.error="Limited construction is outside the constructed alpha";publish();return;}
                    MATCH.sideboard(side.getDeck());ALLOWED.clear();LABELS.clear();inFlight=false;
                    PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),"sideboard",false);
                    allow("sideboard","Confirm sideboard",new Reply("deck",MATCH.tableId,gameId));prompt="Sideboard before the next game";publish();return;
                }
                if(method.equals("START_GAME")) {
                    TableClientMessage start=(TableClientMessage)data;
                    if(PLAYABLE&&!Objects.equals(MATCH.tableId,start.getCurrentTableId()))return;
                    if(!PLAYABLE&&gameId!=null&&!gameId.equals(start.getGameId()))throw new IllegalStateException("Unexpected second game in this bridge session");
                    UUID oldChat=chatId;
                    if(PLAYABLE&&!harness&&!MATCH.gameIds.contains(start.getGameId().toString())){
                        MATCH.gameIds.add(start.getGameId().toString());MATCH.controlPending=false;MATCH.scores=List.of();MATCH.state("playing");ALLOWED.clear();LABELS.clear();PROTOCOL.decisionId=null;PROTOCOL.status="closed";inFlight=false;view=null;
                    }
                    gameId=start.getGameId();playerId=start.getPlayerId();
                    final UUID joining=gameId;
                    RESPONSES.execute(()->{
                        if(oldChat!=null)session.leaveChat(oldChat);
                        if(!session.joinGame(joining)){log("ERROR joinGame failed " + name);return;}
                        if(!harness)session.getGameChatId(joining).ifPresent(id->{chatId=id;session.joinChat(id);});
                    });
                    log("START_GAME " + name + " " + gameId);return;
                }
                GameView candidate=data instanceof GameView v?v:data instanceof GameClientMessage m?m.getGameView():data instanceof AbilityPickerView p?p.getGameView():null;
                if(candidate!=null && gameId!=null && !gameId.equals(callback.getObjectId()))return;
                if(candidate!=null && candidate.getMyPlayer()!=null && playerId!=null && !playerId.equals(candidate.getMyPlayer().getPlayerId()))throw new IllegalStateException("Foreign player view rejected");
                boolean newView=candidate!=null && order.view(callback.getMessageId());
                if(newView)view=candidate;
                if(!harness && method.equals("CHATMESSAGE") && Objects.equals(chatId,callback.getObjectId()) && data instanceof ChatMessage message && message.getMessageType()==ChatMessage.MessageType.GAME)
                    log("GAME " + message.getMessage().replaceAll("<[^>]*>",""));
                if(!harness && method.equals("GAME_UPDATE_AND_INFORM") && data instanceof GameClientMessage message)
                    log("ENGINE " + message.getMessage().replaceAll("<[^>]*>",""));
                if(method.equals("GAME_INIT")) gameId=callback.getObjectId();
                boolean decision=Set.of("GAME_SELECT","GAME_ASK","GAME_TARGET","GAME_PLAY_MANA","GAME_CHOOSE_ABILITY","GAME_CHOOSE_CHOICE","GAME_GET_AMOUNT","GAME_GET_MULTI_AMOUNT").contains(method);
                boolean unsupported=Set.of("GAME_PLAY_XMANA","GAME_CHOOSE_PILE","SIDEBOARD","GAME_ERROR").contains(method);
                if((decision||unsupported)&&!order.decision(callback.getMessageId()))return;
                if(harness){
                    if(decision){
                        if(data instanceof AbilityPickerView picker){
                            if((SCENARIO.equals("stack")||RulesFixtures.enabled(SCENARIO))&&picker.getChoices().size()==1){UUID id=picker.getChoices().keySet().iterator().next();RESPONSES.execute(()->session.sendPlayerUUID(gameId,id));return;}
                            log("UNSUPPORTED_OPPONENT_PROMPT GAME_CHOOSE_ABILITY");return;
                        }
                        GameClientMessage message=(GameClientMessage)data;
                        if(RulesFixtures.enabled(SCENARIO)){
                            UUID id=RulesFixtures.opponentSelection(SCENARIO,view,method,message);
                            if(id!=null){RESPONSES.execute(()->session.sendPlayerUUID(gameId,id));return;}
                        }
                        if(SCENARIO.equals("stack")){
                            UUID selected=null;
                            if(method.equals("GAME_PLAY_MANA")&&view.getCanPlayObjects()!=null){
                                selected=view.getMyPlayer().getBattlefield().values().stream().filter(c->!c.isTapped()&&"Mox Sapphire".equals(c.getName())&&view.getCanPlayObjects().getObjects().containsKey(c.getId())).map(CardView::getId).findFirst().orElse(null);
                            }else if(method.equals("GAME_SELECT")&&message.getMessage().startsWith("Play")&&view.getCanPlayObjects()!=null){
                                String desired=null;
                                boolean opposingCreature=view.getStack().values().stream().anyMatch(c->c instanceof CardView full&&"Raging Goblin".equals(full.getName()));
                                if(opposingCreature&&!counterSubmitted)desired="Counterspell";
                                else if(view.getStack().isEmpty()&&view.getActivePlayerId().equals(playerId)){
                                    var field=view.getMyPlayer().getBattlefield().values();
                                    if(field.stream().filter(c->"Mox Sapphire".equals(c.getName())).count()<2)desired="Mox Sapphire";
                                    else if(field.stream().noneMatch(c->"Memnite".equals(c.getName())))desired="Memnite";
                                    else if(field.stream().noneMatch(c->"Ornithopter".equals(c.getName())))desired="Ornithopter";
                                }
                                if(desired!=null)for(var item:view.getMyHand().values())if(item instanceof CardView c&&desired.equals(c.getName())&&view.getCanPlayObjects().getObjects().containsKey(c.getId())){selected=c.getId();if(desired.equals("Counterspell"))counterSubmitted=true;break;}
                            }else if(method.equals("GAME_TARGET")&&counterSubmitted&&message.getTargets()!=null){
                                for(var item:view.getStack().values())if(item instanceof CardView c&&"Raging Goblin".equals(c.getName())&&message.getTargets().contains(c.getId())){selected=c.getId();break;}
                            }
                            if(selected!=null){UUID answer=selected;RESPONSES.execute(()->session.sendPlayerUUID(gameId,answer));return;}
                        }
                        if((SCENARIO.equals("combat")||SCENARIO.equals("advanced")) && method.equals("GAME_PLAY_MANA")){
                            for(PermanentView card:view.getMyPlayer().getBattlefield().values())if(!card.isTapped()&&"Mountain".equals(card.getName())&&view.getCanPlayObjects()!=null&&view.getCanPlayObjects().getObjects().containsKey(card.getId())){
                                UUID id=card.getId();RESPONSES.execute(()->session.sendPlayerUUID(gameId,id));return;
                            }
                            log("UNSUPPORTED_OPPONENT_PAYMENT");return;
                        }
                        // Explicit test-opponent policy only: keep hand, choose own starting seat, pass/finish selection.
                        if(method.equals("GAME_ASK") && message.getMessage().startsWith("Mulligan"))
                            RESPONSES.execute(()->session.sendPlayerBoolean(gameId,false));
                        else if(method.equals("GAME_SELECT")){
                            log("OPPONENT_PRIORITY stack="+(view==null?0:view.getStack().size())+" "+message.getMessage());
                            if((SCENARIO.equals("combat")||SCENARIO.equals("advanced")||SCENARIO.equals("stack")) && view!=null){
                                if(Set.of("advanced","stack").contains(SCENARIO)&&message.getMessage().equals("Select blockers")){
                                    Object offered=message.getOptions().get(Constants.Option.POSSIBLE_BLOCKERS);
                                    Set<UUID> assigned=new HashSet<>();for(var g:view.getCombat())assigned.addAll(g.getBlockers().keySet());
                                    if(offered instanceof Collection<?> ids)for(Object blocker:ids)if(blocker instanceof UUID id&&!assigned.contains(id)){
                                        RESPONSES.execute(()->session.sendPlayerUUID(gameId,id));return;
                                    }
                                }
                                if(message.getMessage().equals("Select attackers")&&SCENARIO.equals("combat")){
                                    Object offered=message.getOptions().get(Constants.Option.POSSIBLE_ATTACKERS);
                                    if(offered instanceof Collection<?> ids)for(Object attacker:ids)if(attacker instanceof UUID id && view.getMyPlayer().getBattlefield().get(id)!=null && !view.getMyPlayer().getBattlefield().get(id).isTapped()){
                                        RESPONSES.execute(()->session.sendPlayerUUID(gameId,id));return;
                                    }
                                } else if(!SCENARIO.equals("stack")&&message.getMessage().startsWith("Play spells")&&view.getCanPlayObjects()!=null){
                                    boolean land=view.getMyPlayer().getBattlefield().values().stream().anyMatch(c->"Mountain".equals(c.getName()));
                                    boolean creature=view.getMyPlayer().getBattlefield().values().stream().filter(c->"Raging Goblin".equals(c.getName())).count()>=(SCENARIO.equals("advanced")?2:1);
                                    String desired=!land?"Mountain":!creature?"Raging Goblin":null;
                                    if(desired!=null)for(SimpleCardView card:view.getMyHand().values())if(card instanceof CardView c && desired.equals(c.getName()) && view.getCanPlayObjects().getObjects().containsKey(c.getId())){
                                        UUID id=c.getId();RESPONSES.execute(()->session.sendPlayerUUID(gameId,id));return;
                                    }
                                }
                            }
                            RESPONSES.execute(()->session.sendPlayerBoolean(gameId,false));
                        } else if(method.equals("GAME_TARGET") && message.getTargets()!=null && message.getTargets().contains(playerId) && message.getMessage().startsWith("Select a starting player"))
                            RESPONSES.execute(()->session.sendPlayerUUID(gameId,playerId));
                        else if(Set.of("advanced","stack").contains(SCENARIO)&&method.equals("GAME_TARGET")&&message.getMessage().startsWith("Select attacker to block")&&message.getTargets()!=null&&!message.getTargets().isEmpty()){
                            UUID target=message.getTargets().iterator().next();RESPONSES.execute(()->session.sendPlayerUUID(gameId,target));
                        }
                        else if(method.equals("GAME_TARGET") && message.getMessage().toLowerCase(Locale.ROOT).contains("discard") && message.getTargets()!=null && !message.getTargets().isEmpty()) {
                            UUID discard=message.getTargets().stream().filter(id->!(view.getMyHand().get(id) instanceof CardView c)||!"Counterspell".equals(c.getName())).findFirst().orElseGet(()->message.getTargets().iterator().next());
                            RESPONSES.execute(()->session.sendPlayerUUID(gameId,discard));
                        }
                        else log("UNSUPPORTED_OPPONENT_PROMPT " + method);
                    }
                    return; // Never serialize this peer's hand or perspective.
                }
                synchronized(HeadlessBridge.class){
                    if(newView)
                        PROTOCOL.observe(callback.getMessageId(),SEQUENCE.get()+1);
                    if(decision){
                        if(!Objects.equals(gameId,callback.getObjectId()))throw new IllegalStateException("Decision for another game");
                        if(data instanceof GameClientMessage m && (method.equals("GAME_GET_AMOUNT")||method.equals("GAME_GET_MULTI_AMOUNT")||method.equals("GAME_CHOOSE_CHOICE"))){
                            ALLOWED.clear();LABELS.clear();inFlight=false;
                            String text=m.getMessage();
                            if(text==null&&m.getOptions()!=null&&m.getOptions().get("title") instanceof String title)text=title;
                            prompt=method+": "+Objects.toString(text,"Choose amounts").replaceAll("<[^>]*>","");
                            boolean choice=method.equals("GAME_CHOOSE_CHOICE");
                            if(choice)prompt=method+": "+m.getChoice().getMessage().replaceAll("<[^>]*>","");
                            PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),choice?"choice":"amount",choice?!m.getChoice().isRequired():m.getOptions()!=null&&Boolean.TRUE.equals(m.getOptions().get("canCancel")));
                            if(choice){
                                var c=m.getChoice();int index=0;
                                if(c.isKeyChoice())for(var item:c.getKeyChoices().entrySet())allow("choice:"+(index++),item.getValue().replaceAll("<[^>]*>",""),new Reply("string",item.getKey(),gameId));
                                else for(String item:c.getChoices())allow("choice:"+(index++),item.replaceAll("<[^>]*>",""),new Reply("string",item,gameId));
                                if(!c.isRequired())allow("cancel","Cancel selection",new Reply("string","",gameId));
                            }else{
                                boolean scalar=method.equals("GAME_GET_AMOUNT");
                                PROTOCOL.amount=new AmountAnswer(scalar?List.of(new mage.util.MultiAmountMessage(prompt,m.getMin(),m.getMax())):m.getMessages(),m.getMin(),m.getMax(),scalar);
                                allow("amount","Confirm amounts",new Reply(scalar?"integer":"string",null,gameId));
                                if(PROTOCOL.optional)allow("boolean:false","Cancel selection",new Reply("boolean",false,gameId));
                            }
                            publish();return;
                        }
                        if(data instanceof AbilityPickerView picker){
                            prompt=method+": "+picker.getMessage().replaceAll("<[^>]*>","");
                            ALLOWED.clear();LABELS.clear();inFlight=false;
                            picker.getChoices().forEach((id,label)->allow("uuid:"+id,label.replaceAll("<[^>]*>",""),new Reply("uuid",id,gameId)));
                            PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),"ability",false);
                            log("PROMPT "+prompt+" allowed="+ALLOWED.size());publish();return;
                        }
                        GameClientMessage message=(GameClientMessage)data;
                        prompt=method + ": " + message.getMessage().replaceAll("<[^>]*>",""); ALLOWED.clear();LABELS.clear();inFlight=false;
                        String category=method.equals("GAME_ASK")?"question":method.equals("GAME_TARGET")?"target":method.equals("GAME_PLAY_MANA")?"mana":"priority";
                        if(method.equals("GAME_SELECT") && message.getMessage().equals("Select attackers"))category="attackers";
                        if(method.equals("GAME_SELECT") && message.getMessage().equals("Select blockers"))category="blockers";
                        if(method.equals("GAME_TARGET") && message.getMessage().startsWith("Pick triggered ability"))category="triggerOrder";
                        PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),category,method.equals("GAME_TARGET")&&!message.isFlag());
                        Object selected=message.getOptions()==null?null:message.getOptions().get("chosenTargets");
                        if(selected instanceof Collection<?> ids)PROTOCOL.selected=ids.stream().filter(UUID.class::isInstance).map(Object::toString).toList();
                        if(method.equals("GAME_ASK")) {
                            allow("boolean:true","Yes",new Reply("boolean",true,gameId));
                            allow("boolean:false",message.getMessage().startsWith("Mulligan")?"No / keep hand":"No",new Reply("boolean",false,gameId));
                        } else if(method.equals("GAME_TARGET")) {
                            // PICK_ABILITY sends a CardsView and null target set (GameController.target(abilities)).
                            Set<UUID> offeredTargets=message.getTargets();
                            if(offeredTargets==null && category.equals("triggerOrder") && message.getCardsView1()!=null)offeredTargets=message.getCardsView1().keySet();
                            if(offeredTargets!=null) for(UUID id:offeredTargets){
                                String label=labelFor(id,view).replace("Play / activate ","Target ");
                                if(message.getCardsView1()!=null && message.getCardsView1().get(id) instanceof CardView c && !c.isFaceDown()&&!c.hideInfo())label="Select "+c.getName();
                                allow("uuid:"+id,label,new Reply("uuid",id,gameId));
                            }
                            // HumanPlayer's target loops accept chosenTargets UUIDs to remove an earlier
                            // selection, even when possibleTargets no longer contains that UUID.
                            if(!category.equals("triggerOrder"))for(String id:PROTOCOL.selected)
                                allow("remove:"+id,"Remove selection: "+labelFor(UUID.fromString(id),view).replace("Play / activate ",""),new Reply("uuid",UUID.fromString(id),gameId));
                            if(!message.isFlag())allow("boolean:false",PROTOCOL.selected.isEmpty()?"Skip optional selection":"Finish selection",new Reply("boolean",false,gameId));
                        } else {
                            allow("boolean:false",method.equals("GAME_PLAY_MANA")?"Cancel payment":message.getMessage().startsWith("Play ")?"Pass priority":"Confirm selection",new Reply("boolean",false,gameId));
                            if(method.equals("GAME_PLAY_MANA")){
                                // Same pool-unlock gesture as the native client. Availability is not a promise
                                // that this color satisfies the unpaid cost; HumanPlayer decides that.
                                var pool=view.getMyPlayer().getManaPool();
                                var counts=Map.of(ManaType.WHITE,pool.getWhite(),ManaType.BLUE,pool.getBlue(),ManaType.BLACK,pool.getBlack(),ManaType.RED,pool.getRed(),ManaType.GREEN,pool.getGreen(),ManaType.COLORLESS,pool.getColorless());
                                counts.forEach((type,count)->{if(count>0)allow("mana:"+type,"Use "+type+" mana from pool ("+count+")",new Reply("mana",type,gameId));});
                            }
                            if(category.equals("attackers")||category.equals("blockers")){
                                String key=category.equals("attackers")?Constants.Option.POSSIBLE_ATTACKERS:Constants.Option.POSSIBLE_BLOCKERS;
                                Object offered=message.getOptions()==null?null:message.getOptions().get(key);
                                if(offered instanceof Collection<?> ids)for(Object object:ids)if(object instanceof UUID id)
                                    allow("uuid:"+id,labelFor(id,view),new Reply("uuid",id,gameId));
                            } else if(view!=null && view.getCanPlayObjects()!=null)
                                for(UUID id:view.getCanPlayObjects().getObjects().keySet())
                                    allow("uuid:"+id,labelFor(id,view),new Reply("uuid",id,gameId));
                        }
                        log("PROMPT " + prompt + " allowed="+ALLOWED.size());
                    } else if(method.equals("GAME_OVER")) {
                        String ending=data instanceof GameClientMessage m?plain(m.getMessage()):"Game over";
                        if(PLAYABLE){MATCH.controlPending=false;MATCH.lastGameResult=ending;if(MATCH.games.stream().noneMatch(g->((Map<?,?>)g).get("gameId").equals(gameId.toString())))MATCH.games.add(map("gameId",gameId.toString(),"result",ending));}
                        if(!PLAYABLE||!MATCH.status.equals("sideboarding")){prompt=ending;ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;if(PLAYABLE&&!MATCH.status.equals("finished"))MATCH.state("gameOver");}
                    }
                    else if(unsupported){
                        prompt="Unsupported engine decision: "+method;ALLOWED.clear();PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),"unsupported",false);PROTOCOL.invalidate("unsupported");LABELS.clear();inFlight=false;log(prompt);
                    }
                    // Informational updates do not erase a pending decision. Every browser payload is a full projection.
                    if(view!=null)publish();
                }
              }
            }catch(Exception error){
                log(harness?"CALLBACK_ERROR test opponent":"CALLBACK_ERROR " + error);if(!harness)error.printStackTrace();
                synchronized(HeadlessBridge.class){ALLOWED.clear();PROTOCOL.invalidate("failed");inFlight=false;if(viewer!=null){viewer.prompt="Callback failed; restart the local bridge";publish();}}
            }
        }
    }

    private static final Map<String,String> LABELS=new HashMap<>();
    private static void allow(String id,String label,Reply reply){ALLOWED.put(id,reply);LABELS.put(id,label);}
    private static String labelFor(UUID id,GameView view){
        if(view!=null){
            for(PlayerView p:view.getPlayers())if(p.getPlayerId().equals(id))return "Select " + p.getName();
            SimpleCardView card=view.getMyHand().get(id);
            if(card instanceof CardView c)return "Play / activate " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());
            for(PlayerView p:view.getPlayers())if(p.getBattlefield().containsKey(id)){CardView c=p.getBattlefield().get(id);return "Play / activate " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());}
        }
        return "Select server-provided object " + id.toString().substring(0,8);
    }

    private static Map<String,Object> card(CardView c,String owner,String zone,boolean tapped){
        // Only explicitly projected fields cross the JSON boundary. Face-down objects never expose identity.
        boolean visible=!c.isFaceDown()&&!c.hideInfo();
        Map<String,Integer> counters=new LinkedHashMap<>();
        if(visible&&c.getCounters()!=null)c.getCounters().forEach(counter->counters.put(counter.getName(),counter.getCount()));
        return map("id",c.getId().toString(),"name",visible?c.getName():null,"owner",owner,"controller",owner,
            "zone",zone,"visible",visible,"tapped",tapped,"power",visible&&c.getCardTypes().contains(CardType.CREATURE)?c.getPower():null,"toughness",visible&&c.getCardTypes().contains(CardType.CREATURE)?c.getToughness():null,"damage",visible&&c instanceof PermanentView p?p.getDamage():0,
            "attachedTo",visible&&c instanceof PermanentView p&&p.isAttachedTo()?p.getAttachedTo():null,
            "counters",counters,"manaCost",visible?plain(c.getManaCostStr()):null,"typeLine",visible?plain(c.getTypeText()):null,
            "types",visible?c.getCardTypes().stream().map(Enum::name).toList():List.of(),"rules",visible&&c.getRules()!=null?c.getRules().stream().map(HeadlessBridge::plain).toList():List.of());
    }
    private static String plain(String value){return value==null?null:value.replaceAll("(?i)<br\\s*/?>","\n").replaceAll("<[^>]*>","").replace("&nbsp;"," ").replace("&lt;","<").replace("&gt;",">").replace("&amp;","&");}
    private static synchronized void publish(){
        if(viewer==null||viewer.view==null)return;
        GameView v=viewer.view; List<Object> players=new ArrayList<>(),cards=new ArrayList<>(),zones=new ArrayList<>(),stack=new ArrayList<>(),actions=new ArrayList<>();
        PlayerView me=v.getMyPlayer();if(me==null)return;
        PROTOCOL.playerId=me.getPlayerId().toString();PROTOCOL.gameId=viewer.gameId.toString();
        List<PlayerView> ordered=new ArrayList<>(v.getPlayers());ordered.sort(Comparator.comparing(p->!p.getPlayerId().equals(me.getPlayerId())));
        for(PlayerView p:ordered){
            String id=p.getPlayerId().toString();
            players.add(map("id",id,"name",p.getName(),"life",p.getLife(),"clockSeconds",p.getPriorityTimeLeftSecs(),"counters",Map.of()));
            if(!p.getPlayerId().equals(me.getPlayerId()))zones.add(0,map("owner",id,"name","hand","count",p.getHandCount()));
            zones.add(map("owner",id,"name","library","count",p.getLibraryCount()));
            zones.add(map("owner",id,"name","graveyard","count",p.getGraveyard().size()));
            for(PermanentView c:p.getBattlefield().values())cards.add(card(c,id,"battlefield",c.isTapped()));
            for(SimpleCardView c:p.getGraveyard().values())if(c instanceof CardView full)cards.add(card(full,id,"graveyard",false));
        }
        for(SimpleCardView c:v.getMyHand().values())if(c instanceof CardView full)cards.add(card(full,me.getPlayerId().toString(),"hand",false));
        // ExileView is already viewer-filtered. Its DTO has no stable owner UUID; do not invent one.
        Set<UUID> exiled=new HashSet<>();
        for(ExileView zone:v.getExile())for(SimpleCardView c:zone.values())if(c instanceof CardView full&&exiled.add(c.getId()))cards.add(card(full,"","exile",false));
        zones.add(map("owner","","name","exile","count",exiled.size()));
        for(SimpleCardView c:v.getStack().values())if(c instanceof CardView full)stack.add(map("id",c.getId().toString(),"label",full.isFaceDown()||full.hideInfo()?"Face-down object":full.getName(),"controller","","kind","engine","targets",full.getTargets()==null?List.of():full.getTargets()));
        if(!inFlight && viewer.live())for(String id:ALLOWED.keySet())actions.add(map("id",id,"label",LABELS.getOrDefault(id,id),"kind","xmage","choices",List.of(),"minChoices",id.equals("amount")?PROTOCOL.amount.inputs.size():0,"maxChoices",id.equals("amount")?PROTOCOL.amount.inputs.size():0));
        String priority=ordered.stream().filter(PlayerView::hasPriority).map(p->p.getPlayerId().toString()).findFirst().orElse(null);
        List<Object> choices=new ArrayList<>();List<String> objects=new ArrayList<>();
        if(!inFlight && viewer.live() && opponent.live())for(String id:ALLOWED.keySet()){
            choices.add(map("id",id,"label",LABELS.getOrDefault(id,id)));if(id.startsWith("uuid:"))objects.add(id.substring(5));
        }
        if(!viewer.live()||!opponent.live()){actions.clear();choices.clear();objects.clear();PROTOCOL.invalidate("disconnected");}
        long revision=SEQUENCE.incrementAndGet();
        currentJson=JSON.toJson(map("gameId",viewer.gameId.toString(),"sequence",revision,"scenario",viewer.prompt,
            "turn",v.getTurn(),"phase",String.valueOf(v.getStep()),"activePlayer",String.valueOf(v.getActivePlayerId()),"priorityPlayer",priority,
            "connection",viewer.live()&&opponent.live()?"connected":"disconnected","players",players,"cards",cards,"zones",zones,"stack",stack,"actions",actions,"log",visibleLog(),"combat",v.getCombat().stream().map(g->map("attackers",g.getAttackers().keySet(),"blockers",g.getBlockers().keySet(),"defender",g.getDefenderId(),"blocked",g.isBlocked())).toList(),"engine",engineContext(revision,choices,objects)));
        for(ArrayBlockingQueue<String> q:STREAMS){q.poll();q.offer(currentJson);}
    }

    private static void json(HttpExchange e,int status,String json)throws IOException{
        byte[] bytes=json.getBytes(StandardCharsets.UTF_8);e.getResponseHeaders().set("Content-Type","application/json");e.getResponseHeaders().set("Cache-Control","no-store");e.sendResponseHeaders(status,bytes.length);e.getResponseBody().write(bytes);e.close();
    }
    private static void context(String path,com.sun.net.httpserver.HttpHandler handler){
        server.createContext(path,handler).getFilters().add(new com.sun.net.httpserver.Filter(){
            public String description(){return "Ephemeral backend authentication and loopback request policy";}
            public void doFilter(HttpExchange e,Chain chain)throws IOException{
                int status=ACCESS.check(e);if(status!=0){json(e,status,"{}");return;}chain.doFilter(e);
            }
        });
    }
    private static synchronized String state(){return currentJson;}
    private static List<String> visibleLog(){var lines=new ArrayList<String>();if(PLAYABLE&&logOmitted>0)lines.add("Adapter: "+logOmitted+" earlier log entries omitted (bounded history).");lines.addAll(LOG);return lines;}
    private static Map<String,Object> engineContext(long revision,List<Object> choices,List<String> objects){
        var context=PROTOCOL.context(revision,choices,objects);if(PLAYABLE)context.put("match",MATCH.projection(PROTOCOL.sessionId,viewer.view));return context;
    }
    private static synchronized String matchControl(JsonObject input){
        Set<String> fields=Set.of("id","protocolVersion","sessionId","expectedRevision","operation","deckId","deckRevision","opponent","tableId","gameId","playerId","deck");
        if(!input.keySet().equals(fields))throw new IllegalArgumentException("Invalid fields");
        String id=input.get("id").getAsString(),payload=input.toString();if(UUID.fromString(id).equals(new UUID(0,0)))throw new IllegalArgumentException("Empty command ID");
        if(CONTROL_RECEIPTS.containsKey(id))return Objects.equals(CONTROL_PAYLOADS.get(id),payload)?CONTROL_RECEIPTS.get(id):JSON.toJson(map("accepted",false,"error","Command ID payload changed"));
        if(!PLAYABLE||input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1||!PROTOCOL.sessionId.equals(input.get("sessionId").getAsString())||input.get("expectedRevision").getAsBigDecimal().longValueExact()!=MATCH.revision)
            return JSON.toJson(map("accepted",false,"error","Stale or invalid match context"));
        String operation=input.get("operation").getAsString();
        if(operation.equals("start")){
            if(!Set.of("idle","finished","failed").contains(MATCH.status)||!MATCH.supportsModern||!viewer.live()||!opponent.live())return JSON.toJson(map("accepted",false,"error","Match cannot start in its current state"));
            UUID.fromString(input.get("deckId").getAsString());String kind=input.get("opponent").getAsString();if(!MATCH.opponents.contains(kind))throw new IllegalArgumentException("Unsupported opponent");
            if(!input.get("tableId").isJsonNull()||!input.get("gameId").isJsonNull()||!input.get("playerId").isJsonNull())throw new IllegalArgumentException("Start context must not bind an old game");
            MATCH.reset();LOG.clear();logOmitted=0;MATCH.controlPending=true;matchSubmittedAt=System.nanoTime();MATCH.startCommandId=id;MATCH.deckId=input.get("deckId").getAsString();MATCH.deckRevision=input.get("deckRevision").getAsBigDecimal().longValueExact();MATCH.opponentKind=kind;
            JsonArray entries=input.getAsJsonArray("deck").deepCopy();
            ALLOWED.clear();LABELS.clear();inFlight=false;PROTOCOL.decisionId=null;PROTOCOL.status="closed";PROTOCOL.commandId=null;currentJson=null;
            for(Peer peer:new Peer[]{viewer,opponent}){peer.view=null;peer.gameId=null;peer.playerId=null;}
            RESPONSES.execute(()->startPlayable(entries,kind));
        }else{
            if(MATCH.controlPending||MATCH.tableId==null||viewer.gameId==null||viewer.playerId==null||!MATCH.tableId.toString().equals(input.get("tableId").getAsString())||!viewer.gameId.toString().equals(input.get("gameId").getAsString())||!viewer.playerId.toString().equals(input.get("playerId").getAsString())||!MATCH.status.equals("playing"))return JSON.toJson(map("accepted",false,"error","Wrong match/player/game or inactive game"));
            if(!Set.of("concede","terminate").contains(operation))throw new IllegalArgumentException("Unknown match operation");
            UUID game=viewer.gameId;MATCH.revision++;MATCH.controlPending=true;matchSubmittedAt=System.nanoTime();ALLOWED.clear();PROTOCOL.invalidate("completed");publish();
            RESPONSES.execute(()->{
                boolean ok=operation.equals("concede")?viewer.session.sendPlayerAction(PlayerAction.CONCEDE,game,null):viewer.session.quitMatch(game);
                if(!ok)synchronized(HeadlessBridge.class){MATCH.error="Submission outcome uncertain. Synchronize; do not retry automatically.";MATCH.state("unknown");publish();}
            });
        }
        String receipt=JSON.toJson(map("accepted",true,"error",null,"status",MATCH.projection(PROTOCOL.sessionId,viewer.view)));
        CONTROL_RECEIPTS.put(id,receipt);CONTROL_PAYLOADS.put(id,payload);if(CONTROL_RECEIPTS.size()>128){String old=CONTROL_RECEIPTS.keySet().iterator().next();CONTROL_RECEIPTS.remove(old);CONTROL_PAYLOADS.remove(old);}return receipt;
    }
    private static void startPlayable(JsonArray entries,String kind){
        try{
            var deck=MatchLane.resolve(entries);
            opponent.matchDeck=deck.copy();
            MatchOptions options=new MatchOptions("MTGO Next playable alpha","Two Player Duel",true);
            options.setDeckType("Constructed - Modern");options.setLimited(false);options.setWinsNeeded(2);options.setRange(RangeOfInfluence.ALL);options.setAttackOption(MultiplayerAttackOption.MULTIPLE);options.setMatchTimeLimit(MatchTimeLimit.MIN__60);options.setMullgianType(mage.game.mulligan.MulliganType.LONDON);
            var type=kind.equals("computer")?mage.players.PlayerType.COMPUTER_MAD:mage.players.PlayerType.HUMAN;
            options.getPlayerTypes().add(mage.players.PlayerType.HUMAN);options.getPlayerTypes().add(type);
            TableView table=viewer.session.createTable(MATCH.roomId,options);if(table==null)throw new IllegalStateException("XMage did not create the table");
            synchronized(HeadlessBridge.class){MATCH.tableId=table.getTableId();MATCH.deck=deck;MATCH.revision++;}
            if(!viewer.session.joinTable(MATCH.roomId,table.getTableId(),viewer.name,mage.players.PlayerType.HUMAN,1,deck,""))throw new IllegalStateException("XMage rejected the deck for Modern. Check card legality, mainboard and sideboard quantities.");
            var peer=kind.equals("computer")?viewer:opponent;
            if(!peer.session.joinTable(MATCH.roomId,table.getTableId(),kind.equals("computer")?"XMage computer":opponent.name,type,1,deck.copy(),""))throw new IllegalStateException("XMage could not seat the opponent with this deck");
            if(!viewer.session.startMatch(MATCH.roomId,table.getTableId()))throw new IllegalStateException("XMage did not start the match");
        }catch(Exception error){
            UUID table; synchronized(HeadlessBridge.class){table=MATCH.tableId;MATCH.controlPending=false;if(MATCH.error==null)MATCH.error=error instanceof IllegalArgumentException||error instanceof IllegalStateException?error.getMessage():"Local XMage match startup failed";MATCH.state("failed");}
            if(table!=null)viewer.session.removeTable(MATCH.roomId,table);
        }
    }
    private static void pollMatch(){
        UUID table; synchronized(HeadlessBridge.class){table=MATCH.tableId;if(table==null||Set.of("failed","finished").contains(MATCH.status))return;}
        try{
            MatchView finished=viewer.session.getFinishedMatches(MATCH.roomId).stream().filter(m->m.getTableId().equals(table)).findFirst().orElse(null);
            synchronized(HeadlessBridge.class){if(!Objects.equals(table,MATCH.tableId))return;if(finished!=null&&finished.getEndTime()!=null){MATCH.result=finished.getResult();MATCH.controlPending=false;MATCH.state("finished");ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;viewer.prompt="Match complete: "+MATCH.result;publish();}}
        }catch(Exception failure){/* Native peer-loss callback owns disconnect state. No replay. */}
    }
    private static synchronized String command(JsonObject input){
        if(currentJson==null)return JSON.toJson(map("accepted",false,"error","Game not ready","snapshot",null));
        if(!input.keySet().equals(Set.of("id","gameId","expectedSequence","actionId","choices","engine")))throw new IllegalArgumentException("Invalid command fields");
        input.get("expectedSequence").getAsBigDecimal().longValueExact();
        input.getAsJsonObject("engine").get("protocolVersion").getAsBigDecimal().intValueExact();
        String receipt=input.get("id").getAsString();
        if(UUID.fromString(receipt).equals(new UUID(0,0)))throw new IllegalArgumentException("Command ID is required");
        JsonObject context=input.getAsJsonObject("engine");
        String payload=input.get("gameId").getAsString()+"|"+input.get("expectedSequence").getAsLong()+"|"+input.get("actionId").getAsString()+"|"+input.get("choices")+"|"+context.get("protocolVersion")+"|"+context.get("sessionId")+"|"+context.get("playerId")+"|"+context.get("decisionId");
        if(RECEIPTS.containsKey(receipt)){
            if(!payload.equals(RECEIPT_PAYLOADS.get(receipt)))return JSON.toJson(map("accepted",false,"error","Command ID reused with a different payload","snapshot",JsonParser.parseString(currentJson)));
            return RECEIPTS.get(receipt);
        }
        String action=input.get("actionId").getAsString(); Reply reply=ALLOWED.get(action);
        long expected=input.get("expectedSequence").getAsLong();
        String rejection=PROTOCOL.reject(input,SEQUENCE.get(),ALLOWED.keySet());
        if(!viewer.live() || !opponent.live() || inFlight || rejection!=null || reply==null)
            return JSON.toJson(map("accepted",false,"error",rejection==null?"Session unavailable":rejection,"snapshot",JsonParser.parseString(currentJson)));
        Object answer=reply.value;
        if(action.equals("amount")){
            try{answer=PROTOCOL.amount.parse(input.getAsJsonArray("choices"));}
            catch(IllegalArgumentException invalid){return JSON.toJson(map("accepted",false,"error","Invalid engine amount response","snapshot",JsonParser.parseString(currentJson)));}
        }
        if(reply.kind.equals("deck")){
            try{answer=MATCH.sideboardAnswer(input.getAsJsonArray("choices"));}
            catch(IllegalArgumentException invalid){return JSON.toJson(map("accepted",false,"error",invalid.getMessage(),"snapshot",JsonParser.parseString(currentJson)));}
        }
        final Reply dispatch=new Reply(reply.kind,answer,reply.gameId);
        // Receipt acknowledges submission, never resolution. Only a later server callback establishes the resulting state.
        inFlight=true;submittedAt=System.nanoTime();PROTOCOL.submitted(receipt);ALLOWED.clear();publish();
        String result=JSON.toJson(map("accepted",true,"error",null,"snapshot",JsonParser.parseString(currentJson)));
        RECEIPTS.put(receipt,result);RECEIPT_PAYLOADS.put(receipt,payload);
        if(RECEIPTS.size()>256){String oldest=RECEIPTS.keySet().iterator().next();RECEIPTS.remove(oldest);RECEIPT_PAYLOADS.remove(oldest);}
        RESPONSES.execute(()->{
            boolean sent=switch(dispatch.kind){
                case "boolean" -> viewer.session.sendPlayerBoolean(dispatch.gameId,(Boolean)dispatch.value);
                case "integer" -> viewer.session.sendPlayerInteger(dispatch.gameId,(Integer)dispatch.value);
                case "string" -> viewer.session.sendPlayerString(dispatch.gameId,(String)dispatch.value);
                case "mana" -> viewer.session.sendPlayerManaType(dispatch.gameId,viewer.playerId,(ManaType)dispatch.value);
                case "deck" -> viewer.session.submitDeck((UUID)reply.value,(DeckCardLists)dispatch.value);
                default -> viewer.session.sendPlayerUUID(dispatch.gameId,(UUID)dispatch.value);
            };
            synchronized(HeadlessBridge.class){PROTOCOL.sent(receipt,sent);if(!sent){viewer.prompt="Submission failed; synchronize; do not retry automatically";inFlight=false;if(dispatch.kind.equals("deck")&&MATCH.status.equals("sideboarding")){PROTOCOL.open(viewer.gameId.toString(),viewer.playerId.toString(),PROTOCOL.callbackId,"sideboard",false);ALLOWED.clear();allow("sideboard","Confirm sideboard",new Reply("deck",MATCH.tableId,viewer.gameId));}}else if(dispatch.kind.equals("deck")){MATCH.error=null;MATCH.deck=(DeckCardLists)dispatch.value;if(MATCH.status.equals("sideboarding"))MATCH.state("waitingForNextGame");}publish();}
        });return result;
    }
    private static DeckCardLists deck(boolean harness){
        if(RulesFixtures.enabled(SCENARIO))return RulesFixtures.deck(SCENARIO,harness);
        DeckCardLists result=new DeckCardLists();result.setName("Bridge fixture "+SCENARIO);
        var names=SCENARIO.equals("effects")?List.of("Plains","Mox Pearl","Rest in Peace","Doomed Traveler","Shock","Mox Ruby","Forest"):SCENARIO.equals("stack")&&harness?List.of("Island","Mox Sapphire","Counterspell","Memnite","Ornithopter","Forest","Mountain"):SCENARIO.equals("mana")?List.of("Mox Ruby","Mox Emerald","Mox Pearl","Black Lotus","Fireball","Grizzly Bears","Boros Recruit","Shivan Reef"):Set.of("advanced","stack").contains(SCENARIO)?List.of("Mountain","Raging Goblin","Lightning Bolt","Shock","Giant Growth","Mox Ruby","Mox Emerald"):SCENARIO.equals("triggers")?List.of("Plains","Soul Warden","Soul's Attendant"):List.of("Mountain","Raging Goblin","Lightning Bolt");
        for(String name:names){
            mage.cards.ExpansionSet set=name.equals("Doomed Traveler")?mage.sets.Innistrad.getInstance():name.equals("Rest in Peace")?mage.sets.ReturnToRavnica.getInstance():name.equals("Memnite")?mage.sets.ScarsOfMirrodin.getInstance():name.equals("Boros Recruit")?mage.sets.RavnicaCityOfGuilds.getInstance():name.equals("Shivan Reef")?mage.sets.Magic2015.getInstance():name.equals("Shock")?mage.sets.TenthEdition.getInstance():name.startsWith("Mox ")||name.equals("Counterspell")||name.equals("Black Lotus")||name.equals("Grizzly Bears")?mage.sets.LimitedEditionAlpha.getInstance():name.equals("Soul's Attendant")?mage.sets.RiseOfTheEldrazi.getInstance():mage.sets.Magic2010.getInstance();
            var printing=set.getSetCardInfo().stream().filter(info->info.getName().equals(name)).findFirst().orElseThrow();
            int count=Set.of("advanced","mana","stack","effects").contains(SCENARIO)?4:SCENARIO.equals("default")?20:3;
            result.getCards().add(new DeckCardInfo(name,printing.getCardNumber(),set.getCode(),count));
        }
        return result;
    }
    private static void cleanup(){
        if(server!=null)server.stop(0);HTTP.shutdownNow();
        RESPONSES.shutdownNow();WATCHDOG.shutdownNow();HEARTBEATS.shutdownNow();MATCH_POLL.shutdownNow();
        Thread remote=new Thread(()->{
            for(Peer peer:new Peer[]{viewer,opponent})if(peer!=null){
                if(peer.gameId!=null && peer.live())peer.session.quitMatch(peer.gameId);
                if(peer.chatId!=null && peer.live())peer.session.leaveChat(peer.chatId);
                peer.session.connectStop(false,false);
            }
        },"bounded-remote-cleanup");
        remote.setDaemon(true);remote.start();
        try{remote.join(4500);}catch(InterruptedException interrupted){Thread.currentThread().interrupt();}
        if(remote.isAlive())System.err.println("Remote cleanup deadline exceeded; no commands will be replayed.");
    }
    public static void main(String[] args){
        Runtime.getRuntime().addShutdownHook(new Thread(HeadlessBridge::cleanup,"bridge-cleanup"));
        try{start();}catch(Exception error){error.printStackTrace();System.exit(1);}
    }
    private static void start()throws Exception{
        System.setProperty("java.awt.headless","true");
        // Upstream ping errors include native session credentials; retain only our sanitized lifecycle diagnostics.
        org.apache.log4j.Logger.getLogger(SessionImpl.class).setLevel(org.apache.log4j.Level.OFF);
        ACCESS=new BridgeAccess(System.getenv("MTGONEXT_BRIDGE_TOKEN"));
        UUID.fromString(System.getenv("MTGONEXT_BRIDGE_SESSION"));
        String runId=UUID.randomUUID().toString().substring(0,6);
        viewer=new Peer("next_p_"+runId,false);opponent=new Peer("next_h_"+runId,true);
        viewer.connect();opponent.connect();
        UUID room=viewer.session.getMainRoomId();
        MATCH.roomId=room;
        MATCH.supportsModern=Arrays.asList(viewer.session.getDeckTypes()).contains("Constructed - Modern");
        if(Arrays.asList(viewer.session.getPlayerTypes()).contains(mage.players.PlayerType.COMPUTER_MAD))MATCH.opponents=List.of("computer","practice");
        if(!PLAYABLE){
        MatchOptions options=new MatchOptions("MTGO Next isolated bridge spike","Two Player Duel",true);
        options.getPlayerTypes().add(mage.players.PlayerType.HUMAN);options.getPlayerTypes().add(mage.players.PlayerType.HUMAN);
        options.setDeckType(SCENARIO.equals("default")?"Constructed - Freeform":"Constructed - Freeform Unlimited");options.setLimited(false);options.setAttackOption(MultiplayerAttackOption.MULTIPLE);
        options.setRange(RangeOfInfluence.ALL);options.setWinsNeeded(1);options.setMatchTimeLimit(MatchTimeLimit.MIN__60);
        if(Set.of("advanced","stack").contains(SCENARIO)){options.setCustomStartHandSizeEnabled(true);options.setCustomStartHandSize(26);}
        if(SCENARIO.equals("mana")){options.setCustomStartHandSizeEnabled(true);options.setCustomStartHandSize(30);}
        if(SCENARIO.equals("effects")){options.setCustomStartHandSizeEnabled(true);options.setCustomStartHandSize(26);}
        if(RulesFixtures.enabled(SCENARIO)){options.setCustomStartHandSizeEnabled(true);options.setCustomStartHandSize(RulesFixtures.handSize(SCENARIO));}
        TableView table=viewer.session.createTable(room,options);
        if(table==null)throw new IllegalStateException("createTable failed");
        if(!viewer.session.joinTable(room,table.getTableId(),viewer.name,mage.players.PlayerType.HUMAN,1,deck(false),""))throw new IllegalStateException("Viewer join failed");
        if(!opponent.session.joinTable(room,table.getTableId(),opponent.name,mage.players.PlayerType.HUMAN,1,deck(true),""))throw new IllegalStateException("Harness join failed");
        if(!viewer.session.startMatch(room,table.getTableId()))throw new IllegalStateException("startMatch failed");
        }
        server=HttpServer.create(new InetSocketAddress("127.0.0.1",5280),8);
        context("/",e->{json(e,404,"{}");});
        context("/shutdown",e->{
            if(!e.getRequestMethod().equals("POST") || !"application/json".equals(e.getRequestHeaders().getFirst("Content-Type")) || e.getRequestHeaders().getFirst("Origin")!=null){json(e,403,"{}");return;}
            json(e,200,"{\"stopping\":true}");new Thread(()->System.exit(0),"local-bridge-shutdown").start();
        });
        context("/state",e->{String state=state();json(e,state==null?503:200,state==null?"{\"error\":\"Waiting for engine\"}":state);});
        context("/match",e->{
            if(e.getRequestMethod().equals("GET")){synchronized(HeadlessBridge.class){json(e,200,JSON.toJson(PLAYABLE?MATCH.projection(PROTOCOL.sessionId,viewer.view):map("enabled",false)));}return;}
            try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,matchControl(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}
            catch(Exception error){json(e,400,JSON.toJson(map("accepted",false,"error","Invalid match request")));}
        });
        context("/commands",e->{
            if(state()==null){json(e,503,"{\"error\":\"Game not ready\"}");return;}
            // No CORS and only JSON mutation. This spike is a local development service, not an account API.
            if(!e.getRequestMethod().equals("POST")||!String.valueOf(e.getRequestHeaders().getFirst("Content-Type")).startsWith("application/json")||e.getRequestHeaders().getFirst("Origin")!=null){json(e,403,"{}");return;}
            try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,command(JSON.fromJson(new String(body,StandardCharsets.UTF_8),JsonObject.class)));}
            catch(Exception error){json(e,400,"{\"error\":\"Invalid command schema\"}");}
        });
        context("/events",e->{
            if(!STREAM_SLOTS.tryAcquire()){json(e,503,"{}");return;}
            ArrayBlockingQueue<String> q=new ArrayBlockingQueue<>(1);
            try{
            e.getResponseHeaders().set("Content-Type","text/event-stream");e.getResponseHeaders().set("Cache-Control","no-cache");e.sendResponseHeaders(200,0);
            synchronized(HeadlessBridge.class){STREAMS.add(q);if(currentJson!=null)q.offer(currentJson);}
            try(var out=e.getResponseBody()){
                while(true){String event=q.poll(15,TimeUnit.SECONDS);out.write((event==null?": heartbeat\n\n":"data: "+event+"\n\n").getBytes(StandardCharsets.UTF_8));out.flush();}
            }
            }catch(IOException disconnected){}catch(InterruptedException interrupted){Thread.currentThread().interrupt();}finally{STREAMS.remove(q);STREAM_SLOTS.release();e.close();}
        });
        server.setExecutor(HTTP);server.start();
        WATCHDOG.scheduleAtFixedRate(()->{synchronized(HeadlessBridge.class){
            if(PLAYABLE&&MATCH.controlPending&&!MATCH.status.equals("unknown")&&System.nanoTime()-matchSubmittedAt>TimeUnit.SECONDS.toNanos(30)){
                MATCH.error="Match confirmation timed out. Outcome uncertain; refresh status. No automatic retry.";MATCH.state("unknown");ALLOWED.clear();PROTOCOL.invalidate("unknown");publish();
            }
            if(inFlight&&System.nanoTime()-submittedAt>TimeUnit.SECONDS.toNanos(15)&&Set.of("queued","sent").contains(PROTOCOL.submissionStatus)){
                PROTOCOL.timeout();ALLOWED.clear();inFlight=false;viewer.prompt="Engine confirmation timed out; synchronize. Do not automatically retry.";publish();
            }
        }},1,1,TimeUnit.SECONDS);
        log("HTTP_READY http://127.0.0.1:5280; only the viewer perspective is exposed");
        if(PLAYABLE)MATCH_POLL.scheduleWithFixedDelay(HeadlessBridge::pollMatch,1,1,TimeUnit.SECONDS);
    }
}
