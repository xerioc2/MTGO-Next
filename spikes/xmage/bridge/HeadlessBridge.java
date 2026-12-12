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
    private static final DecisionTrace TRACE=DecisionTrace.environment("bridge");
    private static String lastTracedDecision;
    private static void trace(String stage,String status,Integer callback,int count){TRACE.record(stage,PROTOCOL.sessionId,viewer==null?null:viewer.gameId,viewer==null?null:viewer.playerId,PROTOCOL.decisionId,SEQUENCE.get(),PROTOCOL.commandId,callback,status,count);}
    private static final AtomicLong SEQUENCE = new AtomicLong();
    private static final List<String> LOG = new ArrayList<>();
    private static final NativeHistory HISTORY=new NativeHistory();
    private static final TriggerOrdering TRIGGERS=new TriggerOrdering();
    private static long logOmitted;
    private static final Map<String, Reply> ALLOWED = new LinkedHashMap<>();
    private static final Map<String, String> RECEIPTS = new LinkedHashMap<>();
    private static final Map<String, String> RECEIPT_PAYLOADS = new HashMap<>();
    private static final Set<ArrayBlockingQueue<String>> STREAMS = ConcurrentHashMap.newKeySet();
    private static final ThreadPoolExecutor RESPONSES = new ThreadPoolExecutor(1,1,0,TimeUnit.SECONDS,new ArrayBlockingQueue<>(128));
    private static Peer viewer;
    private static Peer opponent;
    private static String currentJson;
    private static String nativeNotice;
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
    private static final Semaphore DECK_CHECK = new Semaphore(1);
    private static final String SCENARIO=Optional.ofNullable(System.getenv("MTGONEXT_BRIDGE_SCENARIO")).orElse("default");
    private static final boolean PLAYABLE=SCENARIO.equals("play");
    private static final boolean MULTIPLAYER="1".equals(System.getenv("MTGONEXT_MULTIPLAYER_PLAYER"));
    private static final int HTTP_PORT=Integer.parseInt(Optional.ofNullable(System.getenv("MTGONEXT_BRIDGE_HTTP_PORT")).orElse("5280"));
    private static boolean peersLive(){return viewer!=null&&viewer.live()&&(MULTIPLAYER||opponent!=null&&opponent.live());}
    private static final Map<String,String> NETWORK_RECEIPTS=new LinkedHashMap<>(),NETWORK_PAYLOADS=new LinkedHashMap<>();
    private static final java.util.concurrent.atomic.AtomicBoolean NETWORK_BUSY=new java.util.concurrent.atomic.AtomicBoolean();
    private static final MatchLane MATCH=new MatchLane();
    private static final UserRequests REQUESTS=new UserRequests();
    private static final Map<String,String> REQUEST_RECEIPTS=new LinkedHashMap<>(),REQUEST_PAYLOADS=new LinkedHashMap<>();
    private static final LimitedLane LIMITED=new LimitedLane();
    private static final DraftLane DRAFT=new DraftLane();
    private static final Map<String,String> DRAFT_RECEIPTS=new LinkedHashMap<>(),DRAFT_PAYLOADS=new LinkedHashMap<>();
    private static List<Object> limitedConfigurations=List.of();
    private static final Map<String,String> LIMITED_RECEIPTS=new LinkedHashMap<>(),LIMITED_PAYLOADS=new LinkedHashMap<>();
    private static long limitedSubmittedAt;
    private static final ScheduledExecutorService MATCH_POLL=Executors.newSingleThreadScheduledExecutor();
    private static final Map<String,String> CONTROL_RECEIPTS=new LinkedHashMap<>(),CONTROL_PAYLOADS=new LinkedHashMap<>();
    private static final boolean RESTORE="restore".equals(System.getenv("MTGONEXT_RECOVERY_MODE"));
    private static final boolean MANAGED_RECOVERY="1".equals(System.getenv("MTGONEXT_MANAGED_RECOVERY")),TEST_CONTROL="1".equals(System.getenv("MTGONEXT_TEST_CONTROL"));
    private static final boolean DELAY_RESTORE_START=TEST_CONTROL&&"1".equals(System.getenv("MTGONEXT_TEST_DELAY_RESTORE_START"));
    private static boolean preserveForRecovery,missNextDecision;
    private static String deliveryFault="none";
    private static int deliveryDelay;
    private static ClientCallback heldPrompt,heldView;
    private static void releaseDeliveryFault(){ClientCallback a,b;synchronized(HeadlessBridge.class){a=heldPrompt;b=heldView;heldPrompt=null;heldView=null;}if(a!=null)viewer.onCallback(a);if(b!=null)viewer.onCallback(b);}
    private static RecoveryVault vault;
    private static boolean recoveryWritable,restorationVerified;
    private static String recoveryStage="none",recoveryFrom,recoveryError;
    private static boolean recoveryUncertain;
    private static long recoverySavedAt,recoveryStartedAt;
    private static long callbackCount,duplicateCallbacks,publishedCount,coalescedCount;
    private static final AtomicLong CALLBACK_ENTRIES=new AtomicLong(),CALLBACK_EXITS=new AtomicLong();
    private static final ArrayDeque<mage.interfaces.callback.ClientCallback> DEFERRED_OPPONENT=new ArrayDeque<>();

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
        volatile boolean allowHandRequests;
        volatile boolean stopYieldActive,priorityResetUncertain;
        volatile PriorityPreferences.Settings priorityStops=PriorityPreferences.Settings.defaults();
        final SessionImpl session;
        volatile UUID gameId;
        volatile UUID playerId;
        volatile UUID chatId;
        volatile GameView view;
        volatile String prompt = "Connecting";
        volatile boolean lost;
        DeckCardLists matchDeck;
        boolean counterSubmitted;
        boolean startupHeld;
        boolean live(){return !lost && session.isConnected();}
        private final CallbackOrder order = new CallbackOrder();
        Peer(String name, boolean harness) {this.name=name;this.harness=harness;this.session=new SessionImpl(this);}
        void connect() {
            Connection connection = new Connection("&numberOfCallRetries=1&timeout=5000");
            connection.setHost("127.0.0.1"); connection.setPort(17181);
            connection.setProxyType(Connection.ProxyType.NONE);
            connection.setUsername(name); connection.setPassword("");
            if(!harness)connection.setUserData(ManualPreferences.create(allowHandRequests,priorityStops));
            if(!session.connectStart(connection) || !session.isConnected() || !session.isServerReady())
                throw new IllegalStateException("Could not establish local XMage session: " + name);
            RemotingPolicy.singleAttempt(session);
            mage.mtgonext.NativeCallbackTrace.bridge("bridge.native_session_bound",session.getSessionId(),PROTOCOL.sessionId,null);
            HEARTBEATS.scheduleWithFixedDelay(()->{if(live())session.ping();synchronized(HeadlessBridge.class){saveRecovery(false);}},5,10,TimeUnit.SECONDS);
            log("CONNECTED " + name + " version=" + getVersion());
        }
        public MageVersion getVersion(){ return new MageVersion(MageClient.class); }
        public void connected(String message){lost=false;log("SESSION " + name + " connected");}
        public void disconnected(boolean ask, boolean keep){
            synchronized(HeadlessBridge.class){if(!harness&&DRAFT.id!=null&&LIMITED.active())DRAFT.pause("Native session disconnected. Restore the living event; no pick was replayed.");lost=true;prompt="Disconnected";ALLOWED.clear();PROTOCOL.invalidate("disconnected");inFlight=false;if(PLAYABLE)MATCH.state("disconnected");if(harness&&viewer!=null)viewer.prompt="Test opponent disconnected; restart the local bridge";publish();}
        }
        public void showMessage(String message){log(harness?"MESSAGE Test opponent session notice":"MESSAGE Viewer native session notice");}
        public void showError(String message){log("ERROR " + name + " session operation failed");}
        public void onNewConnection(){}
        public void onCallback(ClientCallback callback){
            mage.mtgonext.NativeCallbackTrace.bridge("bridge.callback_arrived",session.getSessionId(),PROTOCOL.sessionId,callback);
            synchronized(this){onCallbackLocked(callback);}
        }
        private void onCallbackLocked(ClientCallback callback){
            if(!harness)CALLBACK_ENTRIES.incrementAndGet();
            try {
              if(!harness)trace("native.callback_entered",callback.getMethod()==null?"missing_method":callback.getMethod().name().toLowerCase(Locale.ROOT),callback.getMessageId(),0);
              synchronized(HeadlessBridge.class){
                callbackCount++;
                if(TEST_CONTROL&&!harness){
                    String raw=callback.getMethod().name();boolean prompt=NativeDecisionRegistry.supported(callback.getMethod());
                    if(RESTORE&&DELAY_RESTORE_START&&raw.equals("START_GAME")&&!startupHeld){startupHeld=true;trace("test.start_held","received",callback.getMessageId(),1200);HEARTBEATS.schedule(()->onCallback(callback),1200,TimeUnit.MILLISECONDS);return;}
                    if(prompt&&deliveryFault.equals("duplicate")){deliveryFault="none";HEARTBEATS.schedule(()->viewer.onCallback(callback),25,TimeUnit.MILLISECONDS);trace("test.prompt_duplicated","armed",callback.getMessageId(),0);}
                    else if(prompt&&(deliveryFault.equals("delay")||deliveryFault.equals("hold_prompt"))){String mode=deliveryFault;deliveryFault="none";heldPrompt=callback;trace("test.prompt_held","received",callback.getMessageId(),deliveryDelay);if(mode.equals("delay"))HEARTBEATS.schedule(HeadlessBridge::releaseDeliveryFault,deliveryDelay,TimeUnit.MILLISECONDS);return;}
                    else if(deliveryFault.equals("hold_view")&&raw.startsWith("GAME_")&&callback.getMethod().getType().mustIgnoreOnOutdated()){deliveryFault="none";heldView=callback;trace("test.view_held","received",callback.getMessageId(),0);return;}
                }
                if(RESTORE&&!recoveryWritable&&harness&&(callback.getMethod().name().startsWith("GAME_")||callback.getMethod().name().equals("SIDEBOARD"))){
                    if(DEFERRED_OPPONENT.size()>=32)throw new IllegalStateException("Recovery callback bound exceeded");DEFERRED_OPPONENT.add(callback);return;
                }
                // Delivery can reorder public chat and views. Deduplicate events without dropping late log entries.
                if(!order.event(callback.getMessageId())){duplicateCallbacks++;if(!harness)trace("native.callback_filtered","duplicate",callback.getMessageId(),0);return;}
                callback.decompressData();
                Object data=callback.getData(); String method=callback.getMethod().name();
                if(PLAYABLE&&!harness&&limitedCallback(callback,method,data))return;
                if(PLAYABLE&&!harness&&method.equals("SHOW_USERMESSAGE")&&data instanceof List<?> notice&&notice.size()==2&&Set.of("Create table","Join Table","Submit deck").contains(String.valueOf(notice.get(0)))){
                    String detail=plain(String.valueOf(notice.get(1)));String secret=session.getSessionId();if(secret!=null&&!secret.isEmpty())detail=detail.replace(secret,"[session]");MATCH.error=detail.substring(0,Math.min(detail.length(),4000));publish();return;
                }
                if(PLAYABLE&&!harness&&!MATCH.status.equals("terminated")&&method.equals("END_GAME_INFO")&&data instanceof GameEndView end&&end.getMatchView()!=null&&Objects.equals(MATCH.tableId,end.getMatchView().getTableId())){
                    MATCH.lastGameResult=plain(end.getGameInfo());MATCH.scores=end.getPlayers().stream().map(p->(Object)map("playerId",p.getPlayerId(),"name",p.getName(),"wins",p.getWins())).toList();
                    if(end.getMatchView().getEndTime()!=null){MATCH.result=end.getMatchView().getResult();MATCH.controlPending=false;MATCH.state("finished");ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;prompt="Match complete: "+MATCH.result;}
                    publish();return;
                }
                if(PLAYABLE&&method.equals("SIDEBOARD")&&data instanceof TableClientMessage side){
                    if(!Objects.equals(MATCH.tableId,side.getCurrentTableId()))return;
                    if(harness){RESPONSES.execute(()->session.submitDeck(side.getCurrentTableId(),matchDeck.copy()));return;}
                    if(side.getFlag()){ALLOWED.clear();PROTOCOL.invalidate("unsupported");MATCH.error="Limited construction is outside the constructed alpha";publish();return;}
                    MATCH.sideboard(side.getDeck());ALLOWED.clear();LABELS.clear();inFlight=false;
                    PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),"sideboard",false);PROTOCOL.nativeMethod=method;
                    allow("sideboard","Confirm sideboard",new Reply("deck",MATCH.tableId,gameId));prompt="Sideboard before the next game";publish();return;
                }
                if(method.equals("START_GAME")) {
                    TableClientMessage start=(TableClientMessage)data;
                    if(PLAYABLE&&!harness&&LIMITED.active()&&LIMITED.owned(start)&&Objects.equals(LIMITED.playerId,start.getPlayerId())){
                        if(!Objects.equals(MATCH.tableId,start.getCurrentTableId())){MATCH.reset();MATCH.roomId=LIMITED.roomId;MATCH.tableId=start.getCurrentTableId();MATCH.format="Limited";MATCH.playerCount=2;MATCH.gameType="Two Player Duel";MATCH.startCommandId=LIMITED.startCommandId;MATCH.deckId=null;MATCH.deckRevision=0;MATCH.opponentKind="computer";MATCH.deck=LIMITED.submittedDeck;}
                        LIMITED.status="playing";LIMITED.decisionId=null;LIMITED.pending=false;LIMITED.authority=true;LIMITED.revision++;
                    }
                    if(PLAYABLE&&!Objects.equals(MATCH.tableId,start.getCurrentTableId()))return;
                    if(!PLAYABLE&&gameId!=null&&!gameId.equals(start.getGameId()))throw new IllegalStateException("Unexpected second game in this bridge session");
                    UUID oldChat=chatId;
                    if(RESTORE&&playerId!=null&&!playerId.equals(start.getPlayerId()))throw new IllegalStateException("Restored player binding mismatch");
                    if(PLAYABLE&&!harness){
                        if(gameId!=null&&gameId.equals(start.getGameId())&&view!=null){
                            // Native reconnection can deliver a fresh decision before START_GAME.
                            // Startup metadata must not erase that already-authoritative binding.
                            if(MATCH.status.equals("restoring")){MATCH.controlPending=false;MATCH.state("playing");}
                            trace("native.start_preserved","same_game_view",callback.getMessageId(),0);
                            if(chatId==null)RESPONSES.execute(()->session.getGameChatId(gameId).ifPresent(id->{chatId=id;session.joinChat(id);}));
                            publish();return;
                        }
                        if(!MATCH.gameIds.contains(start.getGameId().toString()))MATCH.gameIds.add(start.getGameId().toString());MATCH.controlPending=false;MATCH.scores=List.of();MATCH.state("playing");ALLOWED.clear();LABELS.clear();PROTOCOL.decisionId=null;PROTOCOL.status="closed";inFlight=false;view=null;
                    }
                    gameId=start.getGameId();playerId=start.getPlayerId();if(!harness)nativeNotice=null;
                    saveRecovery(true);
                    final UUID joining=gameId;
                    RESPONSES.execute(()->{
                        if(oldChat!=null)session.leaveChat(oldChat);
                        if(!session.joinGame(joining)){log("ERROR joinGame failed " + name);return;}
                        if(RESTORE&&!harness)RESPONSES.execute(()->{boolean sent=session.sendPlayerAction(PlayerAction.PASS_PRIORITY_CANCEL_ALL_ACTIONS,joining,null);log(sent?"RECOVERY native priority cancellation sent; no gameplay replay":"RECOVERY priority cancellation outcome uncertain; no automatic replay");});
                        if(!harness)session.getGameChatId(joining).ifPresent(id->{chatId=id;session.joinChat(id);});
                    });
                    log("START_GAME " + name + " " + gameId);return;
                }
                if(method.equals("USER_REQUEST_DIALOG")){
                    if(!harness&&data instanceof UserRequestMessage request&&Objects.equals(gameId,callback.getObjectId())){REQUESTS.receive(request,gameId,callback.getMessageId());publish();}
                    return; // Consent is a separate native lane; never retire a game query.
                }
                GameView candidate=data instanceof GameView v?v:data instanceof GameClientMessage m?m.getGameView():data instanceof AbilityPickerView p?p.getGameView():null;
                if(MULTIPLAYER&&gameId==null&&candidate!=null)return;
                if(candidate!=null && gameId!=null && !gameId.equals(callback.getObjectId())){if(!harness)trace("native.callback_filtered","foreign_game",callback.getMessageId(),0);return;}
                if(candidate!=null && candidate.getMyPlayer()!=null && playerId!=null && !playerId.equals(candidate.getMyPlayer().getPlayerId()))throw new IllegalStateException("Foreign player view rejected");
                boolean newView=candidate!=null && order.view(callback.getMessageId());
                if(!harness&&candidate!=null&&!newView)trace("native.view_filtered","outdated",callback.getMessageId(),0);
                if(newView)view=candidate;
                if(!harness && method.equals("CHATMESSAGE") && Objects.equals(chatId,callback.getObjectId()) && data instanceof ChatMessage message && message.getMessageType()==ChatMessage.MessageType.GAME){
                    log("GAME " + message.getMessage().replaceAll("<[^>]*>",""));HISTORY.add(gameId,view,message.getMessage(),method,message.getTime());
                }
                if(!harness && method.equals("GAME_UPDATE_AND_INFORM") && Objects.equals(gameId,callback.getObjectId()) && data instanceof GameClientMessage message){
                    log("ENGINE " + message.getMessage().replaceAll("<[^>]*>",""));HISTORY.add(gameId,view,message.getMessage(),method,null);
                }
                if(!harness && method.equals("GAME_INFORM_PERSONAL") && Objects.equals(gameId,callback.getObjectId()) && data instanceof GameClientMessage message){
                    String notice=plain(message.getMessage());nativeNotice=notice==null?null:notice.substring(0,Math.min(2048,notice.length()));
                    if(nativeNotice!=null)log("ENGINE NOTICE " + nativeNotice);
                }
                if(method.equals("GAME_INIT")){gameId=callback.getObjectId();if(!harness){TRIGGERS.saved.clear();TRIGGERS.temporary=true;}}
                boolean decision=NativeDecisionRegistry.supported(callback.getMethod());
                if(!harness&&PLAYABLE&&MATCH.status.equals("terminated")){ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;return;}
                if(TEST_CONTROL&&!harness&&missNextDecision&&decision){missNextDecision=false;trace("test.prompt_dropped","intentional",callback.getMessageId(),0);log("TEST one native decision delivery intentionally missed");return;}
                boolean unsupported=NativeDecisionRegistry.mustPause(callback.getMethod());
                if((decision||unsupported)&&!order.decision(callback.getMessageId())){if(!harness)trace("native.prompt_filtered","outdated",callback.getMessageId(),0);return;}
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
                    if(newView)trace("native.authoritative_view","observed",callback.getMessageId(),decision?1:0);
                    if(decision){
                        boolean triggerDialog=method.equals("GAME_TARGET")&&data instanceof GameClientMessage trigger&&trigger.getMessage().startsWith("Pick triggered ability");
                        if(TRIGGERS.temporary&&!triggerDialog){TRIGGERS.temporary=false;TRIGGERS.temporaryRules.clear();resetTriggerPreferences(this,gameId);}
                        if(stopYieldActive){stopYieldActive=false;Peer waiting=this;UUID waitingGame=gameId;RESPONSES.execute(()->{boolean safe=false;try{safe=waiting.live()&&restoreManualPriority(waiting,waitingGame,false);}catch(RuntimeException failure){log("Native manual stop restoration outcome unknown");}finally{synchronized(HeadlessBridge.class){priorityResetResult(waiting,safe);if(viewer==waiting){if(safe)nativeNotice="Native decision reached; manual phase stops restored.";publish();}}}});}
                        if(!Objects.equals(gameId,callback.getObjectId()))throw new IllegalStateException("Decision for another game");
                        if(method.equals("GAME_CHOOSE_PILE")&&data instanceof GameClientMessage piles){
                            ALLOWED.clear();LABELS.clear();inFlight=false;prompt="Choose a pile: "+plain(piles.getMessage());
                            PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),"pile",false);PROTOCOL.nativeMethod=method;
                            if(piles.getCardsView1()==null||piles.getCardsView2()==null)throw new IllegalArgumentException("Missing native piles");
                            PROTOCOL.groups=List.of(map("id","pile:1","label","Pile 1","cards",choiceCards(piles.getCardsView1())),map("id","pile:2","label","Pile 2","cards",choiceCards(piles.getCardsView2())));
                            allow("pile:1","Choose pile 1",new Reply("boolean",true,gameId));allow("pile:2","Choose pile 2",new Reply("boolean",false,gameId));
                            publish();return;
                        }
                        if(data instanceof GameClientMessage m && (method.equals("GAME_GET_AMOUNT")||method.equals("GAME_GET_MULTI_AMOUNT")||method.equals("GAME_CHOOSE_CHOICE"))){
                            ALLOWED.clear();LABELS.clear();inFlight=false;
                            String text=m.getMessage();
                            if(text==null&&m.getOptions()!=null&&m.getOptions().get("title") instanceof String title)text=title;
                            prompt=method+": "+Objects.toString(text,"Choose amounts").replaceAll("<[^>]*>","");
                            boolean choice=method.equals("GAME_CHOOSE_CHOICE");
                            if(choice)prompt=method+": "+m.getChoice().getMessage().replaceAll("<[^>]*>","");
                            PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),choice?"choice":"amount",choice?!m.getChoice().isRequired():m.getOptions()!=null&&Boolean.TRUE.equals(m.getOptions().get("canCancel")));PROTOCOL.nativeMethod=method;
                            if(choice){
                                var c=m.getChoice();int index=0;var choices=new ArrayList<ChoiceWindow.Item>();
                                if(c.isKeyChoice())for(var item:c.getKeyChoices().entrySet())choices.add(new ChoiceWindow.Item("choice:"+(index++),plain(item.getValue()),item.getKey()));
                                else for(String item:c.getChoices())choices.add(new ChoiceWindow.Item("choice:"+(index++),plain(item),item));
                                if(choices.size()>ChoiceWindow.SIZE){PROTOCOL.choiceWindow=new ChoiceWindow(choices);showChoicePage("",0);}
                                else for(var item:choices)allow(item.id(),item.label(),new Reply("string",item.value(),gameId));
                                PROTOCOL.detail=UserRequests.plain(c.getSubMessage(),2000);
                                if(!c.isRequired())allow("cancel","Cancel selection",new Reply("string","",gameId));
                                // Native remember/auto-answer preferences are not enabled for later human choices.
                            }else{
                                boolean scalar=method.equals("GAME_GET_AMOUNT");
                                PROTOCOL.amount=new AmountAnswer(scalar?List.of(new mage.util.MultiAmountMessage(prompt,m.getMin(),m.getMax())):m.getMessages(),m.getMin(),m.getMax(),scalar);
                                allow("amount","Confirm amounts",new Reply(scalar?"integer":"string",null,gameId));
                                if(PROTOCOL.optional)allow("boolean:false","Cancel selection",new Reply("boolean",false,gameId));
                            }
                            PROTOCOL.nativeMethod=method;publish();return;
                        }
                        if(data instanceof AbilityPickerView picker){
                            prompt=method+": "+picker.getMessage().replaceAll("<[^>]*>","");
                            ALLOWED.clear();LABELS.clear();inFlight=false;
                            picker.getChoices().forEach((id,label)->allow("uuid:"+id,label.replaceAll("<[^>]*>",""),new Reply("uuid",id,gameId)));
                            PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),"ability",false);PROTOCOL.nativeMethod=method;
                            log("PROMPT "+prompt+" allowed="+ALLOWED.size());publish();return;
                        }
                        GameClientMessage message=(GameClientMessage)data;
                        prompt=method + ": " + message.getMessage().replaceAll("<[^>]*>",""); ALLOWED.clear();LABELS.clear();inFlight=false;
                        String category=method.equals("GAME_ASK")?"question":method.equals("GAME_TARGET")?"target":Set.of("GAME_PLAY_MANA","GAME_PLAY_XMANA").contains(method)?"mana":"priority";
                        if(method.equals("GAME_SELECT") && ((message.getOptions()!=null&&message.getOptions().containsKey(Constants.Option.POSSIBLE_ATTACKERS))||message.getMessage().equals("Select attackers")))category="attackers";
                        if(method.equals("GAME_SELECT") && ((message.getOptions()!=null&&message.getOptions().containsKey(Constants.Option.POSSIBLE_BLOCKERS))||message.getMessage().equals("Select blockers")))category="blockers";
                        if(method.equals("GAME_TARGET") && message.getMessage().startsWith("Pick triggered ability"))category="triggerOrder";
                        TRIGGERS.offered.clear();if(category.equals("triggerOrder"))TRIGGERS.offer(message);
                        PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),category,method.equals("GAME_TARGET")&&!message.isFlag());PROTOCOL.nativeMethod=method;
                        Object selected=message.getOptions()==null?null:message.getOptions().get("chosenTargets");
                        if(selected instanceof Collection<?> ids)PROTOCOL.selected=ids.stream().filter(UUID.class::isInstance).map(Object::toString).toList();
                        if(method.equals("GAME_ASK")) {
                            allow("boolean:true","Yes",new Reply("boolean",true,gameId));
                            allow("boolean:false",message.getMessage().startsWith("Mulligan")?"No / keep hand":"No",new Reply("boolean",false,gameId));
                        } else if(method.equals("GAME_TARGET")) {
                            // Native card-order and ability queries can carry their authorized choices solely in CardsView1.
                            Set<UUID> offeredTargets=DecisionSelections.provided(message,category.equals("triggerOrder"));
                            if(message.getCardsView1()!=null&&offeredTargets!=null){
                                Set<UUID> permitted=new HashSet<>(offeredTargets);PROTOCOL.selected.forEach(id->permitted.add(UUID.fromString(id)));
                                PROTOCOL.candidates=message.getCardsView1().values().stream().filter(c->permitted.contains(c.getId())).filter(CardView.class::isInstance).map(c->(Object)card((CardView)c,"","choice",false)).toList();
                            }
                            if(offeredTargets!=null) for(UUID id:offeredTargets){
                                String label=labelFor(id,view).replace("Play / activate ","Target ");
                                if(message.getCardsView1()!=null && message.getCardsView1().get(id) instanceof CardView c && !c.isFaceDown()&&!c.hideInfo())label="Select "+c.getName();
                                if(category.equals("triggerOrder")&&TRIGGERS.offered.containsKey(id))label="Order "+TRIGGERS.offered.get(id).label();
                                allow("uuid:"+id,label,new Reply("uuid",id,gameId));
                            }
                            // HumanPlayer's target loops accept chosenTargets UUIDs to remove an earlier
                            // selection, even when possibleTargets no longer contains that UUID.
                            if(!category.equals("triggerOrder"))for(String id:PROTOCOL.selected)
                                allow("remove:"+id,"Remove selection: "+labelFor(UUID.fromString(id),view).replace("Play / activate ",""),new Reply("uuid",UUID.fromString(id),gameId));
                            if(!message.isFlag())allow("boolean:false",PROTOCOL.selected.isEmpty()?"Skip optional selection":"Finish selection",new Reply("boolean",false,gameId));
                        } else {
                            allow("boolean:false",category.equals("mana")?"Cancel payment":message.getMessage().startsWith("Play ")?"Pass priority":"Confirm selection",new Reply("boolean",false,gameId));
                            if(method.equals("GAME_PLAY_XMANA"))allow("boolean:true","Confirm X-mana payment",new Reply("boolean",true,gameId));
                            if(view.getSpecial()||(message.getOptions()!=null&&message.getOptions().containsKey(Constants.Option.SPECIAL_BUTTON)))allow("special",message.getOptions()!=null&&message.getOptions().get(Constants.Option.SPECIAL_BUTTON) instanceof String label?plain(label):"Special action",new Reply("string","special",gameId));
                            if(category.equals("mana")){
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
                                var declared=DecisionSelections.combatSelected(view,category.equals("attackers"));
                                PROTOCOL.selected=declared.stream().map(UUID::toString).toList();
                                for(UUID id:declared)allow("remove:"+id,(category.equals("attackers")?"Remove attacker: ":"Change block assignment: ")+labelFor(id,view).replace("Play / activate ",""),new Reply("uuid",id,gameId));
                            } else if(view!=null && view.getCanPlayObjects()!=null)
                                for(UUID id:view.getCanPlayObjects().getObjects().keySet())
                                    allow("uuid:"+id,labelFor(id,view),new Reply("uuid",id,gameId));
                        }
                        if(ALLOWED.isEmpty()){PROTOCOL.invalidate("unsupported");prompt="Unsupported or empty native decision: "+prompt;}
                        log("PROMPT " + prompt + " allowed="+ALLOWED.size());
                    } else if(method.equals("GAME_OVER")) {
                        String ending=data instanceof GameClientMessage m?plain(m.getMessage()):"Game over";
                        if(PLAYABLE){MATCH.controlPending=false;MATCH.lastGameResult=ending;if(MATCH.games.stream().noneMatch(g->((Map<?,?>)g).get("gameId").equals(gameId.toString())))MATCH.games.add(map("gameId",gameId.toString(),"result",ending));}
                        if(!PLAYABLE||!MATCH.status.equals("sideboarding")){prompt=ending;ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;if(PLAYABLE&&!MATCH.status.equals("finished"))MATCH.state("gameOver");}
                    }
                    else if(unsupported){
                        prompt="Unsupported engine decision: "+method;ALLOWED.clear();
                        if(gameId!=null&&playerId!=null){PROTOCOL.open(gameId.toString(),playerId.toString(),callback.getMessageId(),"unsupported",false);PROTOCOL.nativeMethod=method;}
                        else if(PLAYABLE){MATCH.error=prompt;MATCH.state("unknown");}
                        PROTOCOL.invalidate("unsupported");LABELS.clear();inFlight=false;log(prompt);
                    }
                    // Informational updates do not erase a pending decision. Every browser payload is a full projection.
                    if(view!=null)publish();
                }
              }
            }catch(Exception error){
                if(!harness)trace("native.callback_error","failed",callback.getMessageId(),0);
                log(harness?"CALLBACK_ERROR test opponent":"CALLBACK_ERROR "+error.getClass().getSimpleName());
                synchronized(HeadlessBridge.class){ALLOWED.clear();PROTOCOL.invalidate("failed");inFlight=false;if(DRAFT.id!=null&&LIMITED.active()&&!Set.of("complete","terminated").contains(DRAFT.status))DRAFT.pause("Native draft callback failed; restore the living event for a fresh authorized pack.");if(viewer!=null){viewer.prompt="Callback failed; restart the local bridge";publish();}}
            }finally{if(!harness)CALLBACK_EXITS.incrementAndGet();}
        }
    }

    private static final Map<String,String> LABELS=new HashMap<>();
    private static void allow(String id,String label,Reply reply){ALLOWED.put(id,reply);LABELS.put(id,label);}
    private static void showChoicePage(String query,int offset){
        ALLOWED.keySet().removeIf(k->k.matches("choice:[0-9]+"));LABELS.keySet().removeIf(k->k.matches("choice:[0-9]+"));
        for(var item:PROTOCOL.choiceWindow.page(query,offset))allow(item.id(),item.label(),new Reply("string",item.value(),viewer.gameId));
    }
    private static synchronized String browseChoices(JsonObject input){
        if(!input.keySet().equals(Set.of("protocolVersion","sessionId","gameId","playerId","decisionId","expectedSequence","query","offset")))throw new IllegalArgumentException("Invalid browse fields");
        if(!interactionOwner(input)||!PROTOCOL.status.equals("open")||PROTOCOL.choiceWindow==null||!PROTOCOL.category.equals("choice")||!Objects.equals(PROTOCOL.decisionId,input.get("decisionId").getAsString()))return interactionResult(false,"Choice decision changed; review the current native choices");
        showChoicePage(input.get("query").getAsString(),input.get("offset").getAsBigDecimal().intValueExact());publish();return interactionResult(true,null);
    }
    private static boolean gameInteractive(){return viewer!=null&&viewer.live()&&viewer.gameId!=null&&(!PLAYABLE||MATCH.status.equals("playing"));}
    private static boolean interactionOwner(JsonObject input){return gameInteractive()&&input.get("protocolVersion").getAsBigDecimal().intValueExact()==1&&PROTOCOL.sessionId.equals(input.get("sessionId").getAsString())&&viewer.gameId.toString().equals(input.get("gameId").getAsString())&&viewer.playerId.toString().equals(input.get("playerId").getAsString())&&input.get("expectedSequence").getAsBigDecimal().longValueExact()==SEQUENCE.get();}
    private static String interactionResult(boolean accepted,String error){return JSON.toJson(map("accepted",accepted,"error",error,"snapshot",currentJson==null?null:JsonParser.parseString(currentJson)));}
    private static void resetTriggerPreferences(Peer owner,UUID game){
        TRIGGERS.resetPending=true;
        var saved=new LinkedHashMap<>(TRIGGERS.saved);
        RESPONSES.execute(()->{boolean sent=false;try{sent=owner.live()&&TriggerOrdering.applySaved(saved,(action,data)->owner.session.sendPlayerAction(action,game,data));}catch(RuntimeException failure){log("Native trigger reset outcome unknown");}
            finally{synchronized(HeadlessBridge.class){if(viewer==owner&&Objects.equals(owner.gameId,game)){TRIGGERS.resetPending=false;if(!sent){ALLOWED.clear();PROTOCOL.invalidate("unknown");nativeNotice="Trigger preference reset uncertain. Recover; no automatic replay.";}publish();}}}});
    }
    private static synchronized String controlTriggers(JsonObject input){
        var command=TriggerOrdering.parse(input);String id=command.id(),payload="triggers|"+input;
        if(REQUEST_RECEIPTS.containsKey(id))return Objects.equals(REQUEST_PAYLOADS.get(id),payload)?REQUEST_RECEIPTS.get(id):interactionResult(false,"Command identity reused");
        if(!interactionOwner(input)||TRIGGERS.resetPending||inFlight||!Objects.equals(PROTOCOL.decisionId,input.get("decisionId").getAsString())||!PROTOCOL.status.equals("open"))return interactionResult(false,"Stale, busy or foreign trigger context");
        boolean reset=command.operation().equals("reset");var offered=TRIGGERS.offered.get(command.ability());
        if(!reset&&(!PROTOCOL.category.equals("triggerOrder")||offered==null||!ALLOWED.containsKey("uuid:"+command.ability())))return interactionResult(false,"This is not an offered pending trigger");
        boolean named=Set.of("bulk","game-first","game-last").contains(command.operation());
        if(named&&offered.rule()==null)return interactionResult(false,"XMage did not supply an exact trigger rule");
        boolean hadTemporary=TRIGGERS.temporary;
        if(hadTemporary&&command.operation().startsWith("game-"))return interactionResult(false,"Reset one-time ordering before saving a game preference");
        boolean last=command.operation().endsWith("last");
        if(!reset&&!command.operation().startsWith("game-")&&offered.rule()!=null&&TRIGGERS.temporaryRules.containsKey(offered.rule())&&TRIGGERS.temporaryRules.get(offered.rule())==last)return interactionResult(false,"Reset one-time ordering before reversing this matching rule");
        if(command.operation().startsWith("game-")&&TRIGGERS.saved.size()>=64&&!TRIGGERS.saved.containsKey(offered.rule()))return interactionResult(false,"Reset existing trigger preferences before adding more");
        Peer owner=viewer;UUID game=owner.gameId;
        if(reset){TRIGGERS.saved.clear();TRIGGERS.temporaryRules.clear();TRIGGERS.temporary=false;TRIGGERS.resetPending=true;}
        else {if(command.operation().startsWith("game-"))TRIGGERS.saved.put(offered.rule(),command.operation().equals("game-first"));else{TRIGGERS.temporary=true;if(offered.rule()!=null)TRIGGERS.temporaryRules.put(offered.rule(),!last);}inFlight=true;submittedAt=System.nanoTime();PROTOCOL.submitted(id);ALLOWED.clear();}
        var saved=new LinkedHashMap<>(TRIGGERS.saved);if(!reset&&!command.operation().startsWith("game-")&&offered.rule()!=null)saved.remove(offered.rule());
        nativeNotice=reset?"Native trigger preferences resetting.":"Native trigger ordering requested. Targets, costs and choices remain manual.";publish();String receipt=interactionResult(true,null);
        REQUEST_RECEIPTS.put(id,receipt);REQUEST_PAYLOADS.put(id,payload);if(REQUEST_RECEIPTS.size()>256){String oldest=REQUEST_RECEIPTS.keySet().iterator().next();REQUEST_RECEIPTS.remove(oldest);REQUEST_PAYLOADS.remove(oldest);}
        RESPONSES.execute(()->{boolean sent=false;try{
            if(owner.live()){
                if(reset)sent=TriggerOrdering.applySaved(saved,(action,data)->owner.session.sendPlayerAction(action,game,data));
                else {
                    PlayerAction action=named?(last?PlayerAction.TRIGGER_AUTO_ORDER_NAME_LAST:PlayerAction.TRIGGER_AUTO_ORDER_NAME_FIRST):(last?PlayerAction.TRIGGER_AUTO_ORDER_ABILITY_LAST:PlayerAction.TRIGGER_AUTO_ORDER_ABILITY_FIRST);
                    sent=(hadTemporary||TriggerOrdering.applySaved(saved,(preference,data)->owner.session.sendPlayerAction(preference,game,data)))&&owner.session.sendPlayerAction(action,game,named?offered.rule():command.ability())&&owner.session.sendPlayerUUID(game,last?null:command.ability());
                }
            }
        }catch(RuntimeException failure){log("Native trigger ordering outcome unknown");}finally{synchronized(HeadlessBridge.class){if(viewer==owner&&Objects.equals(owner.gameId,game)){if(reset)TRIGGERS.resetPending=false;else PROTOCOL.sent(id,sent);if(!sent){ALLOWED.clear();PROTOCOL.invalidate("unknown");nativeNotice="Trigger ordering outcome uncertain. No replay; recover the session.";}publish();}}}});return receipt;
    }
    private static synchronized String answerRequest(JsonObject input){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","gameId","playerId","requestId","expectedSequence","choiceId")))throw new IllegalArgumentException("Invalid request fields");
        String id=input.get("id").getAsString();if(UUID.fromString(id).equals(new UUID(0,0)))throw new IllegalArgumentException("Request command identity required");
        String payload=String.join("|",input.get("protocolVersion").toString(),input.get("sessionId").getAsString(),input.get("gameId").getAsString(),input.get("playerId").getAsString(),input.get("requestId").getAsString(),input.get("expectedSequence").toString(),input.get("choiceId").getAsString());
        if(REQUEST_RECEIPTS.containsKey(id))return Objects.equals(REQUEST_PAYLOADS.get(id),payload)?REQUEST_RECEIPTS.get(id):interactionResult(false,"Response ID reused with a different payload");
        if(!interactionOwner(input))return interactionResult(false,"Stale or foreign native request context");
        var entry=REQUESTS.find(input.get("requestId").getAsString(),viewer.gameId);if(!entry.status.equals("open"))return interactionResult(false,"Native request already answered or unavailable");
        var button=entry.buttons.stream().filter(b->b.id().equals(input.get("choiceId").getAsString())).findFirst().orElseThrow(()->new IllegalArgumentException("Unoffered request response"));
        entry.status="queued";publish();String receipt=interactionResult(true,null);REQUEST_RECEIPTS.put(id,receipt);REQUEST_PAYLOADS.put(id,payload);if(REQUEST_RECEIPTS.size()>256){String oldest=REQUEST_RECEIPTS.keySet().iterator().next();REQUEST_RECEIPTS.remove(oldest);REQUEST_PAYLOADS.remove(oldest);}
        Peer owner=viewer;RESPONSES.execute(()->{boolean sent=false;try{sent=button.action()==null||owner.session.sendPlayerAction(button.action(),entry.game,entry.user);}catch(RuntimeException failure){log("Native consent response outcome unknown");}finally{synchronized(HeadlessBridge.class){entry.status=sent?(button.action()==null?"dismissed":"sent"):"unknown";publish();}}});return receipt;
    }
    private static synchronized String revokeHandPermissions(JsonObject input){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","gameId","playerId","expectedSequence","allowRequests")))throw new IllegalArgumentException("Invalid privacy fields");
        String id=input.get("id").getAsString();if(UUID.fromString(id).equals(new UUID(0,0)))throw new IllegalArgumentException("Privacy command identity required");
        String payload="revokeHands|"+input.toString();
        if(REQUEST_RECEIPTS.containsKey(id))return Objects.equals(REQUEST_PAYLOADS.get(id),payload)?REQUEST_RECEIPTS.get(id):interactionResult(false,"Command identity reused");
        if(!interactionOwner(input))return interactionResult(false,"Stale or foreign privacy context");
        if(!input.get("allowRequests").isJsonNull()&&(!input.get("allowRequests").isJsonPrimitive()||!input.get("allowRequests").getAsJsonPrimitive().isBoolean()))throw new IllegalArgumentException("Privacy preference must be boolean or null");
        Peer owner=viewer;UUID game=owner.gameId;Boolean allowRequests=input.get("allowRequests").isJsonNull()?null:input.get("allowRequests").getAsBoolean();
        String receipt=interactionResult(true,null);REQUEST_RECEIPTS.put(id,receipt);REQUEST_PAYLOADS.put(id,payload);
        if(REQUEST_RECEIPTS.size()>256){String oldest=REQUEST_RECEIPTS.keySet().iterator().next();REQUEST_RECEIPTS.remove(oldest);REQUEST_PAYLOADS.remove(oldest);}
        RESPONSES.execute(()->{boolean sent=false;try{sent=allowRequests==null?owner.session.sendPlayerAction(PlayerAction.REVOKE_PERMISSIONS_TO_SEE_HAND_CARDS,game,null):owner.live()&&owner.session.updatePreferencesForServer(ManualPreferences.create(allowRequests,PriorityPreferences.Settings.defaults()));}catch(RuntimeException failure){log("Native hand privacy outcome unknown");}finally{synchronized(HeadlessBridge.class){if(sent&&allowRequests!=null)owner.allowHandRequests=allowRequests;if(viewer==owner)nativeNotice=sent?(allowRequests==null?"Hand-visibility revocation sent to XMage.":allowRequests?"Allow-hand-requests preference sent to XMage. Each request still needs your approval.":"Block-hand-requests preference sent to XMage.")+" No engine confirmation is available.":"Hand privacy outcome uncertain. No automatic replay.";publish();}}});return receipt;
    }
    private static boolean restoreManualPriority(Peer owner,UUID game,boolean cancel){
        boolean cleared=!cancel||owner.session.sendPlayerAction(PlayerAction.PASS_PRIORITY_CANCEL_ALL_ACTIONS,game,null);
        boolean manual=owner.session.updatePreferencesForServer(ManualPreferences.create(owner.allowHandRequests,PriorityPreferences.Settings.defaults()));
        return cleared&&manual;
    }
    private static void priorityResetResult(Peer owner,boolean safe){
        owner.priorityResetUncertain=!safe;if(viewer!=owner)return;
        if(!safe){nativeNotice="Native priority reset uncertain. Recover the session; no automatic replay.";ALLOWED.clear();PROTOCOL.invalidate("unknown");}
    }
    private static synchronized String controlPriority(JsonObject input){
        var command=PriorityPreferences.parse(input);String id=command.id(),payload="priority|"+input.toString();
        if(REQUEST_RECEIPTS.containsKey(id))return Objects.equals(REQUEST_PAYLOADS.get(id),payload)?REQUEST_RECEIPTS.get(id):interactionResult(false,"Command identity reused");
        if(!interactionOwner(input)||TRIGGERS.resetPending)return interactionResult(false,"Stale, busy or foreign priority context");
        if(command.yields()&&(viewer.priorityResetUncertain||inFlight||!PROTOCOL.status.equals("open")||!PROTOCOL.category.equals("priority")||!ALLOWED.containsKey("boolean:false")))return interactionResult(false,"A current owned priority decision is required");
        if(command.operation().equals("yield-stack")&&(viewer.view==null||viewer.view.getStack().isEmpty()))return interactionResult(false,"There is no native stack to yield through");
        Peer owner=viewer;UUID game=owner.gameId;
        if(command.yields()){inFlight=true;submittedAt=System.nanoTime();PROTOCOL.submitted(id);ALLOWED.clear();}
        owner.stopYieldActive=command.operation().equals("yield-stops");
        nativeNotice="Native priority preference queued. No gameplay or uncertain action is replayed.";publish();String receipt=interactionResult(true,null);
        REQUEST_RECEIPTS.put(id,receipt);REQUEST_PAYLOADS.put(id,payload);if(REQUEST_RECEIPTS.size()>256){String oldest=REQUEST_RECEIPTS.keySet().iterator().next();REQUEST_RECEIPTS.remove(oldest);REQUEST_PAYLOADS.remove(oldest);}
        RESPONSES.execute(()->{boolean sent=false;try{if(owner.live()){
            if(command.operation().equals("yield-stops")){
                boolean cleared=owner.session.sendPlayerAction(PlayerAction.PASS_PRIORITY_CANCEL_ALL_ACTIONS,game,null);
                boolean configured=owner.session.updatePreferencesForServer(ManualPreferences.create(owner.allowHandRequests,owner.priorityStops));
                sent=cleared&&configured&&owner.session.sendPlayerBoolean(game,false);
            }else if(command.operation().equals("yield-stack"))sent=restoreManualPriority(owner,game,true)&&owner.session.sendPlayerAction(command.action(),game,null);
            else sent=restoreManualPriority(owner,game,true);
        }}catch(RuntimeException failure){log("Native priority preference outcome unknown");}finally{synchronized(HeadlessBridge.class){if(sent&&command.stops()!=null)owner.priorityStops=command.stops();priorityResetResult(owner,sent);if(viewer==owner){if(sent)nativeNotice="Native priority "+command.operation()+" request sent. Only subsequent XMage views establish priority and decisions.";publish();}}}});return receipt;
    }
    private static String labelFor(UUID id,GameView view){
        if(view!=null){
            for(PlayerView p:view.getPlayers())if(p.getPlayerId().equals(id))return "Select " + p.getName();
            SimpleCardView card=view.getMyHand().get(id);
            if(card instanceof CardView c)return "Play / activate " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());
            SimpleCardView stackObject=view.getStack().get(id);
            if(stackObject instanceof CardView c)return "Select " + (c.isFaceDown()||c.hideInfo()?"face-down object":c.getName());
            for(PlayerView p:view.getPlayers())if(p.getBattlefield().containsKey(id)){CardView c=p.getBattlefield().get(id);return "Play / activate " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());}
            for(PlayerView p:view.getPlayers())if(p.getGraveyard().get(id) instanceof CardView c)return "Select " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());
            for(PlayerView p:view.getPlayers())for(CommandObjectView object:p.getCommandObjectList())if(object.getId().equals(id)&&object instanceof CardView c)return "Play / activate " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());
            for(RevealedView zone:view.getCompanion())if(zone.getCards().get(id) instanceof CardView c)return "Select " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());
            for(ExileView zone:view.getExile())if(zone.get(id) instanceof CardView c)return "Select " + (c.isFaceDown()||c.hideInfo()?"face-down card":c.getName());
        }
        return "Select server-provided object " + id.toString().substring(0,8);
    }

    private static List<Object> choiceCards(CardsView cards){
        if(cards.size()>1000)throw new IllegalArgumentException("Native card group exceeds projection bound");
        return cards.values().stream().map(c->(Object)(c instanceof CardView full?card(full,"","choice",false):map("id",c.getId(),"name",null,"owner","","controller","","zone","choice","visible",false,"tapped",false))).toList();
    }
    private static Map<String,Object> card(CardView c,String owner,String zone,boolean tapped){return VisibleCardProjection.card(c,owner,zone,tapped);}
    private static String plain(String value){return value==null?null:value.replaceAll("(?i)<br\\s*/?>","\n").replaceAll("<[^>]*>","").replace("&nbsp;"," ").replace("&lt;","<").replace("&gt;",">").replace("&amp;","&");}
    private static String playerByNativeName(GameView view,String name){
        var matching=view.getPlayers().stream().filter(p->Objects.equals(p.getName(),name)).toList();
        return matching.size()==1?matching.get(0).getPlayerId().toString():"";
    }
    private static synchronized void publish(){
        finishRecovery();saveRecovery(false);
        if(RESTORE&&!restorationVerified)return;
        if(viewer==null||viewer.view==null)return;
        GameView v=viewer.view; List<Object> players=new ArrayList<>(),cards=new ArrayList<>(),zones=new ArrayList<>(),stack=new ArrayList<>(),actions=new ArrayList<>();
        PlayerView me=v.getMyPlayer();if(me==null)return;
        if(PLAYABLE&&MATCH.playerCount>2&&me.hasLeft()&&!Set.of("finished","terminated").contains(MATCH.status)){
            // A native terminal player view closes this seat's interaction, not the game.
            // Other native seats continue; only END_GAME_INFO/finished-match metadata supplies a result.
            ALLOWED.clear();LABELS.clear();inFlight=false;PROTOCOL.invalidate("completed");MATCH.controlPending=false;MATCH.state("eliminated");
            viewer.prompt="You have left or been eliminated. Remaining players are still playing.";
        }
        PROTOCOL.playerId=me.getPlayerId().toString();PROTOCOL.gameId=viewer.gameId.toString();
        List<PlayerView> ordered=new ArrayList<>(v.getPlayers());ordered.sort(Comparator.comparing(p->!p.getPlayerId().equals(me.getPlayerId())));
        for(PlayerView p:ordered){
            String id=p.getPlayerId().toString();
            players.add(map("id",id,"name",p.getName(),"life",p.getLife(),"clockSeconds",p.getPriorityTimeLeftSecs(),"counters",p.getCounters().stream().collect(java.util.stream.Collectors.toMap(CounterView::getName,CounterView::getCount,(a,b)->b)),"seat",v.getPlayers().indexOf(p)+1,"active",p.isActive(),"hasPriority",p.hasPriority(),"eliminated",p.hasLeft(),"human",p.isHuman(),"designations",p.getDesignationNames()));
            zones.add(map("owner",id,"name","hand","count",p.getHandCount()));
            zones.add(map("owner",id,"name","library","count",p.getLibraryCount()));
            zones.add(VisibleCardProjection.graveyard(p.getGraveyard(),id));
            zones.add(map("owner",id,"name","exile","count",p.getExile().size()));
            for(PermanentView c:p.getBattlefield().values()){
                var projected=card(c,id,"battlefield",c.isTapped());String controller=playerByNativeName(v,c.getNameController());String explicitOwner=playerByNativeName(v,c.getNameOwner());projected.put("owner",explicitOwner.isEmpty()&&c.isControlledByOwner()?controller:explicitOwner);projected.put("controller",controller);cards.add(projected);
            }
            CardView top=p.getTopCard();if(top!=null&&!top.isFaceDown()&&!top.hideInfo()){var row=card(top,id,"revealed",false);row.put("zoneId","library:"+id);cards.add(row);}
            for(SimpleCardView c:p.getGraveyard().values())if(c instanceof CardView full)cards.add(card(full,id,"graveyard",false));
            int commandCount=0;for(CommandObjectView object:p.getCommandObjectList()){
                CardView c=object instanceof CardView full?full:object instanceof EmblemView emblem?new CardView(emblem):object instanceof DungeonView dungeon?new CardView(dungeon):object instanceof PlaneView plane?new CardView(plane):null;
                if(c!=null){cards.add(card(c,id,"command",false));commandCount++;}
            }
            zones.add(map("owner",id,"name","command","count",commandCount));
        }
        for(PlayerView p:ordered)zones.add(map("owner",p.getPlayerId(),"name","battlefield","count",cards.stream().filter(row->"battlefield".equals(((Map<?,?>)row).get("zone"))&&p.getPlayerId().toString().equals(((Map<?,?>)row).get("controller"))).count()));
        for(SimpleCardView c:v.getMyHand().values())if(c instanceof CardView full)cards.add(card(full,me.getPlayerId().toString(),"hand",false));
        Set<UUID> projectedIds=new HashSet<>();for(var row:cards)projectedIds.add(UUID.fromString((String)((Map<?,?>)row).get("id")));
        for(RevealedView zone:v.getCompanion())for(SimpleCardView object:zone.getCards().values())if(object instanceof CardView c&&projectedIds.add(c.getId()))cards.add(card(c,"","revealed",false));
        // ExileView supplies native groups; PlayerView.getExile supplies ownership by UUID.
        // Never recover identity from an earlier snapshot or a card name.
        Set<UUID> exiled=new HashSet<>();
        for(ExileView zone:v.getExile()){
            zones.add(map("owner","","name","exile","count",zone.size(),"id",zone.getId(),"label",plain(zone.getName())));
            for(SimpleCardView c:zone.values())if(c instanceof CardView full&&exiled.add(c.getId())){
                var owners=v.getPlayers().stream().filter(p->p.getExile().containsKey(c.getId())).toList();
                var row=card(full,owners.size()==1?owners.get(0).getPlayerId().toString():"","exile",false);row.put("zoneId",zone.getId());cards.add(row);projectedIds.add(c.getId());
            }
        }
        zones.add(map("owner","","name","exile","count",exiled.size()));
        int revealIndex=0;for(RevealedView group:v.getRevealed()){String groupId="revealed:"+(revealIndex++);zones.add(map("owner","","name","revealed","count",group.getCards().size(),"id",groupId,"label",plain(group.getName())));for(SimpleCardView object:group.getCards().values())if(object instanceof CardView c&&projectedIds.add(c.getId())){var row=card(c,"","revealed",false);row.put("zoneId",groupId);cards.add(row);}}
        for(LookedAtView group:v.getLookedAt()){String groupId="looked-at:"+(revealIndex++);zones.add(map("owner","","name","revealed","count",group.getCards().size(),"id",groupId,"label",plain(group.getName())));for(SimpleCardView object:group.getCards().values())if(object instanceof CardView c&&projectedIds.add(c.getId())){var row=card(c,"","revealed",false);row.put("zoneId",groupId);cards.add(row);}}
        for(SimpleCardView c:v.getStack().values())if(c instanceof CardView full){
            stack.add(StackProjection.item(v,full));
            // The player-filtered native stack view supplies its own inspection metadata.
            // No ownership/controller is inferred from a label or a previous zone.
            if(cards.stream().noneMatch(existing->c.getId().toString().equals(((Map<?,?>)existing).get("id")))){var row=card(full,"","stack",false);row.put("controller",StackProjection.controller(v,c.getId()));cards.add(row);}
        }
        if(!inFlight && !TRIGGERS.resetPending && viewer.live())for(String id:ALLOWED.keySet())actions.add(map("id",id,"label",LABELS.getOrDefault(id,id),"kind","xmage","choices",List.of(),"minChoices",id.equals("amount")?PROTOCOL.amount.inputs.size():0,"maxChoices",id.equals("amount")?PROTOCOL.amount.inputs.size():0));
        String priority=ordered.stream().filter(PlayerView::hasPriority).map(p->p.getPlayerId().toString()).findFirst().orElse(null);
        List<Object> choices=new ArrayList<>();List<String> objects=new ArrayList<>();
        if(!inFlight && !TRIGGERS.resetPending && peersLive())for(String id:ALLOWED.keySet()){
            choices.add(map("id",id,"label",LABELS.getOrDefault(id,id)));if(id.startsWith("uuid:"))objects.add(id.substring(5));
        }
        if(!peersLive()){actions.clear();choices.clear();objects.clear();PROTOCOL.invalidate("disconnected");}
        long revision=SEQUENCE.incrementAndGet();
        if(PROTOCOL.decisionId!=null&&!Objects.equals(lastTracedDecision,PROTOCOL.decisionId)){lastTracedDecision=PROTOCOL.decisionId;trace("bridge.decision_normalized",PROTOCOL.status,PROTOCOL.callbackId,ALLOWED.size());}
        trace("bridge.snapshot_assigned",PROTOCOL.status,PROTOCOL.callbackId,ALLOWED.size());
        currentJson=JSON.toJson(map("gameId",viewer.gameId.toString(),"sequence",revision,"scenario",viewer.prompt,
            "turn",v.getTurn(),"phase",String.valueOf(v.getStep()),"activePlayer",String.valueOf(v.getActivePlayerId()),"priorityPlayer",priority,
            "connection",peersLive()?"connected":"disconnected","players",players,"seatOrder",v.getPlayers().stream().map(p->p.getPlayerId().toString()).toList(),"cards",cards,"zones",zones,"stack",stack,"actions",actions,"log",visibleLog(),"history",HISTORY.entries(),"historyOmitted",HISTORY.omitted(),"combat",v.getCombat().stream().map(g->map("attackers",g.getAttackers().keySet(),"blockers",g.getBlockers().keySet(),"defender",g.getDefenderId(),"blocked",g.isBlocked())).toList(),"engine",engineContext(revision,choices,objects)));
        publishedCount++;for(ArrayBlockingQueue<String> q:STREAMS){if(q.poll()!=null)coalescedCount++;q.offer(currentJson);}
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
    private static Map<String,Object> diagnostics(){
        var memory=java.lang.management.ManagementFactory.getMemoryMXBean().getHeapMemoryUsage();var gc=java.lang.management.ManagementFactory.getGarbageCollectorMXBeans();
        return map("uptimeMs",java.lang.management.ManagementFactory.getRuntimeMXBean().getUptime(),"heapUsedBytes",memory.getUsed(),"heapCommittedBytes",memory.getCommitted(),"gcCollections",gc.stream().mapToLong(g->Math.max(0,g.getCollectionCount())).sum(),"gcMilliseconds",gc.stream().mapToLong(g->Math.max(0,g.getCollectionTime())).sum(),"threads",java.lang.management.ManagementFactory.getThreadMXBean().getThreadCount(),"callbacks",callbackCount,"duplicateCallbacks",duplicateCallbacks,"projections",publishedCount,"coalescedProjections",coalescedCount,"subscriptions",STREAMS.size(),"queueDepth",STREAMS.stream().mapToInt(ArrayBlockingQueue::size).sum(),"pendingCommands",(inFlight?1:0)+(MATCH.controlPending?1:0),"commandQueueDepth",RESPONSES.getQueue().size(),"receipts",RECEIPTS.size(),"receiptCharacters",RECEIPTS.values().stream().mapToLong(String::length).sum(),"matchReceipts",CONTROL_RECEIPTS.size(),"retainedLog",LOG.size(),"recoveryStage",recoveryStage,"runtimeVersion",viewer==null?null:viewer.session.getVersionInfo(),"decisionTracing",TRACE.enabled(),"traceWritten",TRACE.diagnostics().get("written"),"traceErrors",TRACE.diagnostics().get("writeErrors"),"pendingCallbackHandlers",Math.max(0,CALLBACK_ENTRIES.get()-CALLBACK_EXITS.get()));
    }
    private static Map<String,Object> limitedProjection(){var state=LIMITED.projection(PROTOCOL.sessionId,limitedConfigurations);state.put("kind",LimitedLane.kind(LIMITED.configuration));state.put("structure",LIMITED.configuration.endsWith("elimination")?"Elimination":"Swiss");state.put("draftId",DRAFT.id);return state;}
    private static Map<String,Object> draftProjection(){var state=DRAFT.projection(PROTOCOL.sessionId,LIMITED);if(RESTORE&&!restorationVerified){state.put("authority",false);state.put("manualPicksObserved",0);state.put("engineSelectionsObserved",0);state.put("booster",List.of());state.put("picks",List.of());state.put("decisionId",null);state.put("status","restoring");}return state;}
    private static boolean limitedCallback(ClientCallback callback,String method,Object data){
        if(!LIMITED.active())return false;
        if(method.equals("START_TOURNAMENT")&&data instanceof TableClientMessage message&&Objects.equals(LIMITED.tableId,message.getCurrentTableId())){
            if(LIMITED.tournamentId!=null&&!LIMITED.tournamentId.equals(callback.getObjectId()))throw new IllegalStateException("Foreign restored tournament");
            if(LIMITED.playerId!=null&&!LIMITED.playerId.equals(message.getPlayerId()))throw new IllegalStateException("Foreign tournament seat");
            LIMITED.tournamentId=callback.getObjectId();LIMITED.playerId=message.getPlayerId();LIMITED.revision++;saveRecovery(true);
            RESPONSES.execute(()->viewer.session.joinTournament(LIMITED.tournamentId));joinOwnedDraft();return true;
        }
        if((method.equals("TOURNAMENT_INIT")||method.equals("TOURNAMENT_UPDATE"))&&data instanceof TournamentView value&&Objects.equals(LIMITED.tournamentId,callback.getObjectId())){LIMITED.observe(value);saveRecovery(false);return true;}
        if(method.equals("START_DRAFT")&&data instanceof TableClientMessage message&&LimitedLane.isDraft(LIMITED.configuration)&&Objects.equals(LIMITED.tableId,message.getCurrentTableId())){
            if(LIMITED.playerId!=null&&!Objects.equals(LIMITED.playerId,message.getPlayerId()))throw new IllegalStateException("Foreign native draft seat");LIMITED.playerId=message.getPlayerId();DRAFT.begin(callback.getObjectId());if(!LIMITED.pool.isEmpty())return true;LIMITED.status="drafting";LIMITED.pending=false;LIMITED.phase="draft";LIMITED.revision++;saveRecovery(true);
            joinOwnedDraft();return true;
        }
        if(Set.of("DRAFT_INIT","DRAFT_PICK","DRAFT_UPDATE").contains(method)&&Objects.equals(DRAFT.id,callback.getObjectId())&&data instanceof DraftClientMessage message){
            boolean loaded=DRAFT.observe(message);if(DRAFT.authority&&!Set.of("complete","terminated").contains(DRAFT.status)&&LIMITED.pool.isEmpty()){LIMITED.status="drafting";LIMITED.pending=false;LIMITED.phase="draft";}finishRecovery();saveRecovery(true);
            if(loaded){UUID draft=DRAFT.id;RESPONSES.execute(()->viewer.session.setBoosterLoaded(draft));}return true;
        }
        if(method.equals("DRAFT_OVER")&&Objects.equals(DRAFT.id,callback.getObjectId())){DRAFT.complete();if(LIMITED.pool.isEmpty()){LIMITED.status="waitingForConstruction";LIMITED.phase="draftComplete";}LIMITED.revision++;saveRecovery(true);return true;}
        if(method.equals("CONSTRUCT")&&data instanceof TableClientMessage message&&Objects.equals(LIMITED.tableId,message.getCurrentTableId())){
            if(LimitedLane.isDraft(LIMITED.configuration))DRAFT.completedPool(message.getDeck());
            LIMITED.capture(message,"construction");ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;finishRecovery();saveRecovery(true);return true;
        }
        if(method.equals("SIDEBOARD")&&data instanceof TableClientMessage message&&message.getFlag()&&LIMITED.owned(message)&&Objects.equals(MATCH.tableId,message.getCurrentTableId())){
            LIMITED.capture(message,"sideboard");MATCH.state("sideboarding");viewer.prompt="Sideboard your deck in Limited events";ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;finishRecovery();saveRecovery(true);publish();return true;
        }
        if(method.equals("SHOW_USERMESSAGE")&&data instanceof List<?> notice&&notice.size()==2&&Set.of("Join Table","Submit deck").contains(String.valueOf(notice.get(0)))){
            String detail=plain(String.valueOf(notice.get(1)));String secret=viewer.session.getSessionId();if(secret!=null&&!secret.isBlank())detail=detail.replace(secret,"[session]");LIMITED.error=detail.substring(0,Math.min(4000,detail.length()));LIMITED.revision++;return true;
        }
        return false;
    }
    private static void joinOwnedDraft(){if(DRAFT.id!=null&&LIMITED.tournamentId!=null&&!DRAFT.joinRequested){DRAFT.joinRequested=true;UUID draft=DRAFT.id;RESPONSES.execute(()->viewer.session.joinDraft(draft));}}
    private static String limitedReceipt(boolean accepted,String error){return JSON.toJson(map("accepted",accepted,"error",error,"state",limitedProjection()));}
    private static synchronized String limitedControl(JsonObject input){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","expectedRevision","operation","eventId","playerId","decisionId","decisionTableId","configuration","playerCount","cards")))throw new IllegalArgumentException("Invalid event fields");
        String id=input.get("id").getAsString(),payload=input.toString();if(UUID.fromString(id).equals(new UUID(0,0)))throw new IllegalArgumentException("Command ID required");
        if(LIMITED_RECEIPTS.containsKey(id))return Objects.equals(LIMITED_PAYLOADS.get(id),payload)?LIMITED_RECEIPTS.get(id):limitedReceipt(false,"Command ID payload changed");
        if(!PLAYABLE||input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1||!PROTOCOL.sessionId.equals(input.get("sessionId").getAsString()))return limitedReceipt(false,"Expired event session");
        String operation=input.get("operation").getAsString();
        if(operation.equals("start")){
            if(MULTIPLAYER)throw new IllegalArgumentException("Create or join a private multiplayer table instead");
            if(input.get("expectedRevision").getAsBigDecimal().longValueExact()!=LIMITED.revision||LIMITED.active()||!MATCH.canStart()||!viewer.live())return limitedReceipt(false,"Finish or close the current event/match before starting Sealed");
            if(!input.get("eventId").isJsonNull()||!input.get("playerId").isJsonNull()||!input.get("decisionId").isJsonNull()||!input.get("decisionTableId").isJsonNull()||!input.getAsJsonArray("cards").isEmpty())throw new IllegalArgumentException("New event must not reuse a previous seat or decision");
            String config=input.get("configuration").getAsString();int players=input.get("playerCount").getAsBigDecimal().intValueExact();LimitedLane.options(config,players);
            if(limitedConfigurations.stream().noneMatch(c->Objects.equals(((Map<?,?>)c).get("id"),config)))return limitedReceipt(false,"This native Sealed configuration is unavailable");
            LIMITED.reset(config,players,id);DRAFT.reset();LIMITED.roomId=MATCH.roomId;limitedSubmittedAt=System.nanoTime();
            MATCH.tableId=null;MATCH.deck=null;MATCH.deckId=null;MATCH.deckRevision=0;MATCH.gameIds.clear();MATCH.games.clear();MATCH.scores=List.of();MATCH.sideRows.clear();MATCH.result=null;MATCH.lastGameResult=null;MATCH.controlPending=false;MATCH.format="Limited";MATCH.startCommandId=id;MATCH.state("idle");
            ALLOWED.clear();LABELS.clear();inFlight=false;PROTOCOL.invalidate("completed");currentJson=null;for(Peer peer:new Peer[]{viewer,opponent}){peer.view=null;peer.gameId=null;peer.playerId=null;}
            RESPONSES.execute(HeadlessBridge::startLimited);
        }else{
            if(LIMITED.tournamentId==null||!LIMITED.tournamentId.toString().equals(Objects.toString(uuid(input,"eventId"),""))||!Objects.equals(LIMITED.playerId,uuid(input,"playerId")))return limitedReceipt(false,"Wrong event or owned player");
            if(operation.equals("close")||operation.equals("recover")){
                if(input.get("expectedRevision").getAsBigDecimal().longValueExact()!=LIMITED.revision||LIMITED.pending)return limitedReceipt(false,"Stale or pending event control");
                if(operation.equals("recover")){
                    if(!LIMITED.active()||vault==null)return limitedReceipt(false,"No living event recovery context");saveRecovery(true);preserveForRecovery=true;LIMITED.status="restoring";LIMITED.decisionId=null;ALLOWED.clear();PROTOCOL.invalidate("disconnected");
                }else{
                    UUID event=LIMITED.tournamentId,table=LIMITED.tableId;LIMITED.pending=true;limitedSubmittedAt=System.nanoTime();LIMITED.revision++;
                    RESPONSES.execute(()->{boolean owner=viewer.session.isTableOwner(LIMITED.roomId,table);boolean removed=owner&&viewer.session.removeTable(LIMITED.roomId,table);synchronized(HeadlessBridge.class){if(!Objects.equals(event,LIMITED.tournamentId))return;LIMITED.pending=false;if(removed){LIMITED.status="terminated";DRAFT.terminate();LIMITED.decisionId=null;LIMITED.nativeResult=null;MATCH.state("terminated");ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;}else LIMITED.error="Native owned-event closure was not acknowledged";LIMITED.revision++;saveRecovery(true);publish();}});
                }
            }else if(operation.equals("save")||operation.equals("submit")){
                if(LIMITED.pending||!LIMITED.authority||LIMITED.decisionId==null||!LIMITED.decisionId.equals(input.get("decisionId").getAsString())||!Objects.equals(LIMITED.decisionTable,uuid(input,"decisionTableId"))||LIMITED.decisionRevision!=input.get("expectedRevision").getAsBigDecimal().longValueExact())return limitedReceipt(false,"The native construction/sideboard decision changed; synchronize first");
                var answer=LIMITED.answer(input.getAsJsonArray("cards"));LIMITED.error=null;LIMITED.decisionRevision=++LIMITED.revision;
                if(operation.equals("save")){LIMITED.submission="saved";saveRecovery(true);}
                else{
                    UUID event=LIMITED.tournamentId,table=LIMITED.decisionTable;String decision=LIMITED.decisionId;LIMITED.pending=true;LIMITED.submission="queued";LIMITED.submittedDeck=answer;limitedSubmittedAt=System.nanoTime();saveRecovery(true);
                    RESPONSES.execute(()->{boolean sent=viewer.session.submitDeck(table,answer);synchronized(HeadlessBridge.class){if(!Objects.equals(event,LIMITED.tournamentId))return;LIMITED.pending=false;LIMITED.submission=sent?"confirmed":"rejected";
                        if(Objects.equals(decision,LIMITED.decisionId)){if(sent){LIMITED.decisionId=null;LIMITED.status="waitingForRound";if(Objects.equals(MATCH.tableId,table)){MATCH.deck=answer;MATCH.state("waitingForNextGame");}}else{if(LIMITED.error==null)LIMITED.error="XMage rejected the Limited deck. Check the native construction requirements.";LIMITED.decisionId=UUID.randomUUID().toString();LIMITED.decisionRevision=++LIMITED.revision;}}
                        LIMITED.revision++;saveRecovery(true);publish();}});
                }
            }else throw new IllegalArgumentException("Unknown event operation");
        }
        String receipt=limitedReceipt(true,null);LIMITED_RECEIPTS.put(id,receipt);LIMITED_PAYLOADS.put(id,payload);if(LIMITED_RECEIPTS.size()>128){String old=LIMITED_RECEIPTS.keySet().iterator().next();LIMITED_RECEIPTS.remove(old);LIMITED_PAYLOADS.remove(old);}return receipt;
    }
    private static synchronized String draftControl(JsonObject input){
        String command=input.get("id").getAsString(),payload=input.toString();if(UUID.fromString(command).equals(new UUID(0,0)))throw new IllegalArgumentException("Draft command ID required");
        if(DRAFT_RECEIPTS.containsKey(command))return Objects.equals(DRAFT_PAYLOADS.get(command),payload)?DRAFT_RECEIPTS.get(command):JSON.toJson(map("accepted",false,"error","Draft command ID payload changed","state",draftProjection()));
        String rejection=DRAFT.reject(input,PROTOCOL.sessionId,LIMITED);if(rejection!=null)return JSON.toJson(map("accepted",false,"error",rejection,"state",draftProjection()));
        if(!LIMITED.active()||!viewer.live()||!LimitedLane.isDraft(LIMITED.configuration))return JSON.toJson(map("accepted",false,"error","No active owned native draft","state",draftProjection()));
        UUID draft=DRAFT.id,card=UUID.fromString(input.get("cardId").getAsString());DRAFT.submitted(command,card);saveRecovery(true);
        RESPONSES.execute(()->{DraftPickView answer=null;try{answer=viewer.session.sendCardPick(draft,card,Set.of());}finally{synchronized(HeadlessBridge.class){if(Objects.equals(draft,DRAFT.id)){DRAFT.answer(command,card,answer,viewer.live());saveRecovery(true);}}}});
        String receipt=JSON.toJson(map("accepted",true,"error",null,"state",draftProjection()));DRAFT_RECEIPTS.put(command,receipt);DRAFT_PAYLOADS.put(command,payload);if(DRAFT_RECEIPTS.size()>128){String first=DRAFT_RECEIPTS.keySet().iterator().next();DRAFT_RECEIPTS.remove(first);DRAFT_PAYLOADS.remove(first);}return receipt;
    }
    private static void startLimited(){
        UUID table=null;try{
            var options=LimitedLane.options(LIMITED.configuration,LIMITED.playerCount);var created=viewer.session.createTournamentTable(LIMITED.roomId,options);if(created==null)throw new IllegalStateException("Native Sealed table creation failed");table=created.getTableId();
            synchronized(HeadlessBridge.class){LIMITED.tableId=table;LIMITED.revision++;}
            if(!viewer.session.joinTournamentTable(LIMITED.roomId,table,viewer.name,mage.players.PlayerType.HUMAN,1,new DeckCardLists(),""))throw new IllegalStateException("Native Sealed human registration failed");
            for(int seat=1;seat<LIMITED.playerCount;seat++)if(!viewer.session.joinTournamentTable(LIMITED.roomId,table,"Limited computer "+seat,mage.players.PlayerType.COMPUTER_MAD,1,new DeckCardLists(),""))throw new IllegalStateException("Native Limited computer registration failed");
            if(!viewer.session.startTournament(LIMITED.roomId,table))throw new IllegalStateException("Native Sealed event start failed");
        }catch(Exception failure){synchronized(HeadlessBridge.class){LIMITED.pending=false;LIMITED.status="failed";LIMITED.error="XMage could not create this Sealed event. No pool or match was generated by the client.";LIMITED.revision++;}if(table!=null)viewer.session.removeTable(LIMITED.roomId,table);}
    }
    private static void pollLimited(){
        UUID event; synchronized(HeadlessBridge.class){event=LIMITED.tournamentId;if(event==null||!LIMITED.active()||!viewer.live())return;}
        try{var view=viewer.session.getTournament(event);synchronized(HeadlessBridge.class){if(Objects.equals(event,LIMITED.tournamentId)&&view!=null){LIMITED.observe(view);saveRecovery(false);}}}catch(Exception unavailable){/* Read-only polling never recreates an event or resubmits a deck. */}
    }
    private static Map<String,Object> matchProjection(){
        var result=MATCH.projection(PROTOCOL.sessionId,viewer==null?null:viewer.view);
        if(MATCH.format.equals("Limited")&&LIMITED.tournamentId!=null)result.put("eventId",LIMITED.tournamentId.toString());
        result.put("recovery",map("stage",recoveryStage,"fromSessionId",recoveryFrom,"hadUncertainSubmission",recoveryUncertain,"error",recoveryError));
        result.put("canRecover",canRecover());result.put("viewerPlayerId",viewer==null?null:viewer.playerId);
        result.put("sideboardDecisionId",MATCH.status.equals("sideboarding")&&PROTOCOL.status.equals("open")?PROTOCOL.decisionId:null);return result;
    }
    private static JsonArray deckRecord(DeckCardLists deck){
        var rows=new JsonArray();if(deck!=null)for(boolean side:List.of(false,true))for(var c:side?deck.getSideboard():deck.getCards())rows.add(JSON.toJsonTree(map("name",c.getCardName(),"set",c.getSetCode(),"number",c.getCardNumber(),"quantity",c.getAmount(),"sideboard",side)));return rows;
    }
    private static boolean canRecover(){return PLAYABLE&&MANAGED_RECOVERY&&vault!=null&&vault.exists()&&!preserveForRecovery&&viewer!=null&&viewer.view!=null&&viewer.gameId!=null&&viewer.playerId!=null&&Set.of("unknown","failed","disconnected").contains(PROTOCOL.status);}
    private static synchronized String requestRecovery(JsonObject input){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","gameId","playerId","decisionId","expectedSequence")))throw new IllegalArgumentException("Invalid recovery fields");
        if(UUID.fromString(input.get("id").getAsString()).equals(new UUID(0,0)))throw new IllegalArgumentException("Empty request ID");
        if(!canRecover()||input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1||!PROTOCOL.sessionId.equals(input.get("sessionId").getAsString())||!viewer.gameId.toString().equals(input.get("gameId").getAsString())||!viewer.playerId.toString().equals(input.get("playerId").getAsString())||!Objects.equals(PROTOCOL.decisionId,input.get("decisionId").getAsString())||input.get("expectedSequence").getAsBigDecimal().longValueExact()!=SEQUENCE.get())return JSON.toJson(map("accepted",false,"error","No current authorized recovery request; synchronize first"));
        saveRecovery(true);var saved=vault.load();if(!PROTOCOL.sessionId.equals(saved.get("generation").getAsString()))throw new IllegalStateException("Recovery record belongs to a different generation");
        preserveForRecovery=true;ALLOWED.clear();PROTOCOL.invalidate("disconnected");return JSON.toJson(map("accepted",true,"error",null));
    }
    private static JsonObject peerRecord(Peer p){return JSON.toJsonTree(map("name",p.name,"restore",p.session.getSessionId(),"game",p.gameId,"player",p.playerId,"deck",deckRecord(p.matchDeck))).getAsJsonObject();}
    private static UUID uuid(JsonObject value,String key){return value.has(key)&&!value.get(key).isJsonNull()?UUID.fromString(value.get(key).getAsString()):null;}
    private static synchronized void saveRecovery(boolean force){
        if(vault==null||!PLAYABLE||!recoveryWritable)return;
        if(LIMITED.active()){
            if(LIMITED.tournamentId==null||LIMITED.playerId==null){if(vault.exists())vault.clear();return;}
            if(!peersLive()||(!force&&System.nanoTime()-recoverySavedAt<TimeUnit.SECONDS.toNanos(1)))return;
            var data=JSON.toJsonTree(map("version",viewer.getVersion().toString(),"generation",PROTOCOL.sessionId,"room",LIMITED.roomId,"limited",LIMITED.record(),"draft",DRAFT.record(),"match",MATCH.projection(PROTOCOL.sessionId,null),"viewer",peerRecord(viewer),"opponent",peerRecord(opponent),"deck",deckRecord(MATCH.deck),"uncertain",LIMITED.pending||DRAFT.pending||DRAFT.lastSubmission.equals("unknown")||inFlight||Set.of("queued","sent","unknown").contains(Objects.toString(PROTOCOL.submissionStatus,"")))).getAsJsonObject();
            vault.save(data);recoverySavedAt=System.nanoTime();return;
        }
        if(Set.of("idle","finished","failed","terminated").contains(MATCH.status)){if(vault.exists())vault.clear();return;}
        if(MATCH.tableId==null||viewer.gameId==null||viewer.playerId==null||!peersLive())return;
        if(!force&&System.nanoTime()-recoverySavedAt<TimeUnit.SECONDS.toNanos(1))return;
        var data=JSON.toJsonTree(map("version",viewer.getVersion().toString(),"generation",PROTOCOL.sessionId,"room",MATCH.roomId,"match",MATCH.projection(PROTOCOL.sessionId,null),"viewer",peerRecord(viewer),"opponent",peerRecord(opponent),"deck",deckRecord(MATCH.deck),"opponentKind",MATCH.opponentKind,"uncertain",inFlight||MATCH.controlPending||Set.of("queued","sent","unknown").contains(Objects.toString(PROTOCOL.submissionStatus,"")))).getAsJsonObject();
        vault.save(data);recoverySavedAt=System.nanoTime();
    }
    private static void finishRecovery(){
        if(!RESTORE||!recoveryWritable||restorationVerified||!recoveryStage.equals("restoring"))return;
        if((viewer.view!=null&&PROTOCOL.decisionId!=null)||(MATCH.status.equals("sideboarding")&&PROTOCOL.decisionId!=null)||(LIMITED.authority&&LIMITED.decisionId!=null)||(DRAFT.authority&&DRAFT.id!=null&&Set.of("picking","waiting","complete").contains(DRAFT.status))){
            restorationVerified=true;recoveryStage="restored";if(LIMITED.active())LIMITED.recovery="restored";MATCH.revision++;log("RECOVERY verified authoritative native decision; no gameplay replay");saveRecovery(true);
        }
    }
    private static void restoreNative()throws Exception{
        if(vault==null)throw new IllegalStateException("Protected restoration is not configured");var data=vault.load();
        if(data.has("limited")){restoreLimitedNative(data);return;}
        recoveryStage="restoring";recoveryStartedAt=System.nanoTime();recoveryFrom=data.get("generation").getAsString();recoveryUncertain=data.get("uncertain").getAsBoolean();
        // An anonymous, disposable probe checks the server-instance room before either saved identity is attached.
        var probeClient=new MageClient(){public MageVersion getVersion(){return new MageVersion(MageClient.class);}public void connected(String s){}public void disconnected(boolean a,boolean b){}public void showMessage(String s){}public void showError(String s){}public void onNewConnection(){}public void onCallback(ClientCallback c){}};
        var probe=new SessionImpl(probeClient);var connection=new Connection("&numberOfCallRetries=1&timeout=5000");connection.setHost("127.0.0.1");connection.setPort(17181);connection.setProxyType(Connection.ProxyType.NONE);connection.setUsername("check_"+UUID.randomUUID().toString().substring(0,6));connection.setPassword("");
        try{
            if(!probe.connectStart(connection))throw new IllegalStateException("Local engine unavailable");RemotingPolicy.singleAttempt(probe);
            if(!data.get("room").getAsString().equals(probe.getMainRoomId().toString())||!data.get("version").getAsString().equals(probeClient.getVersion().toString()))throw new IllegalStateException("The original engine instance is gone. The active match cannot be restored.");
            var saved=data.getAsJsonObject("match");var table=probe.getTable(uuid(data,"room"),uuid(saved,"tableId")).orElseThrow(()->new IllegalStateException("Original match is gone"));
            for(String role:List.of("viewer","opponent")){
                if(role.equals("opponent")&&!data.get("opponentKind").getAsString().equals("practice"))continue;
                var p=data.getAsJsonObject(role);UUID player=uuid(p,"player");if(player==null||table.getSeats().stream().noneMatch(seat->p.get("name").getAsString().equals(seat.getPlayerName())&&player.equals(seat.getPlayerId())))throw new IllegalStateException("Original seat binding is gone");
            }
        }finally{probe.connectStop(false,false);}
        var m=data.getAsJsonObject("match");MATCH.format=m.has("format")?m.get("format").getAsString():"Modern";MATCH.playerCount=m.has("playerCount")?m.get("playerCount").getAsInt():2;MATCH.gameType=m.has("gameType")?m.get("gameType").getAsString():ConstructedFormats.gameType(MATCH.format,MATCH.playerCount);MATCH.tableId=uuid(m,"tableId");MATCH.roomId=uuid(data,"room");MATCH.deckId=m.get("deckId").getAsString();MATCH.deckRevision=m.get("deckRevision").getAsLong();MATCH.startCommandId=m.get("startCommandId").getAsString();MATCH.opponentKind=data.get("opponentKind").getAsString();MATCH.revision=m.get("revision").getAsLong()+1;MATCH.state("restoring");
        for(var g:m.getAsJsonArray("gameIds"))MATCH.gameIds.add(g.getAsString());MATCH.deck=MatchLane.resolve(data.getAsJsonArray("deck"));
        if(m.has("lastGameResult")&&!m.get("lastGameResult").isJsonNull())MATCH.lastGameResult=m.get("lastGameResult").getAsString();
        for(var entry:m.getAsJsonArray("games")){var history=entry.getAsJsonObject();String id=history.get("gameId").getAsString();if(MATCH.gameIds.contains(id))MATCH.games.add(map("gameId",id,"result",plain(history.get("result").getAsString())));}
        JsonObject a=data.getAsJsonObject("viewer"),b=data.getAsJsonObject("opponent");viewer=restoredPeer(a,false);opponent=restoredPeer(b,true);
        viewer.connect();opponent.connect();
        var table=viewer.session.getTable(MATCH.roomId,MATCH.tableId).orElseThrow(()->new IllegalStateException("The original native match no longer exists"));
        if(!viewer.session.isTableOwner(MATCH.roomId,MATCH.tableId)||table.getSeats().stream().noneMatch(s->viewer.name.equals(s.getPlayerName())&&viewer.playerId.equals(s.getPlayerId())))throw new IllegalStateException("Restored match ownership was not verified");
        if(MATCH.opponentKind.equals("practice")&&table.getSeats().stream().noneMatch(s->opponent.name.equals(s.getPlayerName())&&opponent.playerId.equals(s.getPlayerId())))throw new IllegalStateException("Restored opponent binding was not verified");
        recoveryWritable=true;while(!DEFERRED_OPPONENT.isEmpty())opponent.onCallback(DEFERRED_OPPONENT.remove());finishRecovery();saveRecovery(true);publish();
    }
    private static Peer restoredPeer(JsonObject value,boolean harness){
        var p=new Peer(value.get("name").getAsString(),harness);p.gameId=uuid(value,"game");p.playerId=uuid(value,"player");p.matchDeck=value.getAsJsonArray("deck").isEmpty()?null:MatchLane.resolve(value.getAsJsonArray("deck"));p.session.setRestoreSessionId(value.get("restore").getAsString());return p;
    }
    private static void restoreLimitedNative(JsonObject data)throws Exception{
        LIMITED.restore(data.getAsJsonObject("limited"));DRAFT.restore(data.getAsJsonObject("draft"));recoveryStage="restoring";recoveryStartedAt=System.nanoTime();recoveryFrom=data.get("generation").getAsString();recoveryUncertain=data.get("uncertain").getAsBoolean();
        var probeClient=new MageClient(){public MageVersion getVersion(){return new MageVersion(MageClient.class);}public void connected(String s){}public void disconnected(boolean a,boolean b){}public void showMessage(String s){}public void showError(String s){}public void onNewConnection(){}public void onCallback(ClientCallback c){}};
        var probe=new SessionImpl(probeClient);var connection=new Connection("&numberOfCallRetries=1&timeout=5000");connection.setHost("127.0.0.1");connection.setPort(17181);connection.setProxyType(Connection.ProxyType.NONE);connection.setUsername("evtck_"+UUID.randomUUID().toString().substring(0,6));connection.setPassword("");
        try{
            if(!probe.connectStart(connection))throw new IllegalStateException("Original native engine is unavailable");RemotingPolicy.singleAttempt(probe);
            if(!LIMITED.roomId.equals(probe.getMainRoomId())||!data.get("version").getAsString().equals(probeClient.getVersion().toString()))throw new IllegalStateException("Original engine instance is gone; a saved pool is not a restorable event");
            var table=probe.getTable(LIMITED.roomId,LIMITED.tableId).orElseThrow(()->new IllegalStateException("Original native tournament table is gone"));
            String owner=data.getAsJsonObject("viewer").get("name").getAsString();if(table.getSeats().stream().noneMatch(s->owner.equals(s.getPlayerName())&&LIMITED.playerId.equals(s.getPlayerId())))throw new IllegalStateException("Original native event seat is gone");
        }finally{probe.connectStop(false,false);}
        var m=data.getAsJsonObject("match");MATCH.roomId=LIMITED.roomId;MATCH.format="Limited";MATCH.playerCount=2;MATCH.gameType="Two Player Duel";MATCH.startCommandId=LIMITED.startCommandId;MATCH.opponentKind="computer";MATCH.tableId=uuid(m,"tableId");MATCH.deckId=null;MATCH.deckRevision=0;MATCH.revision=m.get("revision").getAsLong()+1;MATCH.status=MATCH.tableId==null?"idle":"restoring";
        for(var g:m.getAsJsonArray("gameIds"))MATCH.gameIds.add(g.getAsString());if(!data.getAsJsonArray("deck").isEmpty())MATCH.deck=MatchLane.resolve(data.getAsJsonArray("deck"));LIMITED.submittedDeck=MATCH.deck;
        if(m.has("lastGameResult"))MATCH.lastGameResult=m.get("lastGameResult").getAsString();for(var entry:m.getAsJsonArray("games")){var history=entry.getAsJsonObject();MATCH.games.add(map("gameId",history.get("gameId").getAsString(),"result",plain(history.get("result").getAsString())));}
        viewer=restoredPeer(data.getAsJsonObject("viewer"),false);opponent=restoredPeer(data.getAsJsonObject("opponent"),true);viewer.connect();opponent.connect();
        var table=viewer.session.getTable(LIMITED.roomId,LIMITED.tableId).orElseThrow(()->new IllegalStateException("Native tournament disappeared during restoration"));
        if(!viewer.session.isTableOwner(LIMITED.roomId,LIMITED.tableId)||table.getSeats().stream().noneMatch(s->viewer.name.equals(s.getPlayerName())&&LIMITED.playerId.equals(s.getPlayerId())))throw new IllegalStateException("Restored event ownership was not verified");
        recoveryWritable=true;finishRecovery();saveRecovery(true);publish();
    }
    private static List<String> visibleLog(){var lines=new ArrayList<String>();if(PLAYABLE&&logOmitted>0)lines.add("Adapter: "+logOmitted+" earlier log entries omitted (bounded history).");lines.addAll(LOG);return lines;}
    private static Map<String,Object> engineContext(long revision,List<Object> choices,List<String> objects){
        var context=PROTOCOL.context(revision,choices,objects);context.put("triggerOrdering",TRIGGERS.projection());context.put("notice",nativeNotice);context.put("requests",REQUESTS.projection(viewer.gameId,revision,gameInteractive()));if(PLAYABLE)context.put("match",matchProjection());return context;
    }
    private static synchronized String matchControl(JsonObject input){
        Set<String> fields=Set.of("id","protocolVersion","sessionId","expectedRevision","operation","deckId","deckRevision","opponent","tableId","gameId","playerId","deck");
        var expectedFields=new HashSet<>(fields);if(input.has("format"))expectedFields.add("format");if(input.has("playerCount"))expectedFields.add("playerCount");if(!input.keySet().equals(expectedFields))throw new IllegalArgumentException("Invalid fields");
        String id=input.get("id").getAsString(),payload=input.toString();if(UUID.fromString(id).equals(new UUID(0,0)))throw new IllegalArgumentException("Empty command ID");
        if(CONTROL_RECEIPTS.containsKey(id))return Objects.equals(CONTROL_PAYLOADS.get(id),payload)?CONTROL_RECEIPTS.get(id):JSON.toJson(map("accepted",false,"error","Command ID payload changed"));
        if(!PLAYABLE||input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1||!PROTOCOL.sessionId.equals(input.get("sessionId").getAsString())||input.get("expectedRevision").getAsBigDecimal().longValueExact()!=MATCH.revision)
            return JSON.toJson(map("accepted",false,"error","Stale or invalid match context"));
        String operation=input.get("operation").getAsString();
        if(operation.equals("start")){
            if(LIMITED.active()||!MATCH.canStart()||MATCH.formats.isEmpty()||!peersLive())return JSON.toJson(map("accepted",false,"error","Match cannot start in its current state; close any active Limited event first"));
            String format=input.has("format")?input.get("format").getAsString():"Modern";if(!MATCH.formats.contains(format))throw new IllegalArgumentException("Format workflow unavailable");MATCH.format=format;
            int count=input.has("playerCount")?input.get("playerCount").getAsBigDecimal().intValueExact():2;
            String gameType=ConstructedFormats.gameType(format,count);
            if(viewer.session.getGameTypes().stream().noneMatch(t->t.getName().equals(gameType)&&count>=t.getMinPlayers()&&count<=t.getMaxPlayers()))throw new IllegalArgumentException("The native game type does not support this player count");
            MATCH.playerCount=count;MATCH.gameType=gameType;
            UUID.fromString(input.get("deckId").getAsString());String kind=input.get("opponent").getAsString();if(!MATCH.opponents.contains(kind))throw new IllegalArgumentException("Unsupported opponent");
            if(!input.get("tableId").isJsonNull()||!input.get("gameId").isJsonNull()||!input.get("playerId").isJsonNull())throw new IllegalArgumentException("Start context must not bind an old game");
            MATCH.reset();recoveryStage="none";recoveryFrom=null;recoveryUncertain=false;LOG.clear();logOmitted=0;MATCH.controlPending=true;matchSubmittedAt=System.nanoTime();MATCH.startCommandId=id;MATCH.deckId=input.get("deckId").getAsString();MATCH.deckRevision=input.get("deckRevision").getAsBigDecimal().longValueExact();MATCH.opponentKind=kind;
            JsonArray entries=input.getAsJsonArray("deck").deepCopy();
            ALLOWED.clear();LABELS.clear();inFlight=false;PROTOCOL.decisionId=null;PROTOCOL.status="closed";PROTOCOL.commandId=null;currentJson=null;
            for(Peer peer:new Peer[]{viewer,opponent}){peer.view=null;peer.gameId=null;peer.playerId=null;}
            RESPONSES.execute(()->startPlayable(entries,kind));
        }else{
            if(MATCH.format.equals("Limited")&&operation.equals("terminate"))return JSON.toJson(map("accepted",false,"error","Use the owned Sealed event controls to close a tournament"));
            if(MATCH.controlPending||MATCH.tableId==null||viewer.gameId==null||viewer.playerId==null||!MATCH.tableId.toString().equals(input.get("tableId").getAsString())||!viewer.gameId.toString().equals(input.get("gameId").getAsString())||!viewer.playerId.toString().equals(input.get("playerId").getAsString())||!(operation.equals("terminate")?Set.of("playing","eliminated","gameOver").contains(MATCH.status):MATCH.status.equals("playing")))return JSON.toJson(map("accepted",false,"error","Wrong match/player/game or inactive game"));
            if(MULTIPLAYER&&!operation.equals("concede"))throw new IllegalArgumentException("Use the multiplayer lobby for table lifecycle");
            if(!Set.of("concede","terminate").contains(operation))throw new IllegalArgumentException("Unknown match operation");
            UUID game=viewer.gameId,ownedTable=MATCH.tableId;MATCH.revision++;MATCH.controlPending=true;matchSubmittedAt=System.nanoTime();ALLOWED.clear();PROTOCOL.invalidate("completed");publish();
            RESPONSES.execute(()->{
                boolean ok=operation.equals("concede")?viewer.session.sendPlayerAction(PlayerAction.CONCEDE,game,null):viewer.session.removeTable(MATCH.roomId,ownedTable);
                if(ok&&operation.equals("terminate"))synchronized(HeadlessBridge.class){if(Objects.equals(ownedTable,MATCH.tableId)){MATCH.controlPending=false;MATCH.result=null;MATCH.state("terminated");ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;viewer.prompt="You closed the owned local table. No winner was declared.";publish();}}
                if(!ok)synchronized(HeadlessBridge.class){MATCH.error="Submission outcome uncertain. Synchronize; do not retry automatically.";MATCH.state("unknown");publish();}
            });
        }
        String receipt=JSON.toJson(map("accepted",true,"error",null,"status",matchProjection()));
        CONTROL_RECEIPTS.put(id,receipt);CONTROL_PAYLOADS.put(id,payload);if(CONTROL_RECEIPTS.size()>128){String old=CONTROL_RECEIPTS.keySet().iterator().next();CONTROL_RECEIPTS.remove(old);CONTROL_PAYLOADS.remove(old);}return receipt;
    }
    private static synchronized String matchDecision(JsonObject input){
        if(!input.keySet().equals(Set.of("id","protocolVersion","sessionId","tableId","playerId","decisionId","expectedRevision","choices")))throw new IllegalArgumentException("Invalid sideboard context");
        String id=input.get("id").getAsString(),payload="sideboard|"+input;
        if(UUID.fromString(id).equals(new UUID(0,0)))throw new IllegalArgumentException("Empty command ID");
        if(CONTROL_RECEIPTS.containsKey(id))return Objects.equals(CONTROL_PAYLOADS.get(id),payload)?CONTROL_RECEIPTS.get(id):JSON.toJson(map("accepted",false,"error","Command ID payload changed"));
        if(!PLAYABLE||!peersLive()||inFlight||!PROTOCOL.status.equals("open")||!"sideboard".equals(PROTOCOL.category)||!MATCH.status.equals("sideboarding")||input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1||!PROTOCOL.sessionId.equals(input.get("sessionId").getAsString())||!Objects.equals(MATCH.tableId.toString(),input.get("tableId").getAsString())||!Objects.equals(viewer.playerId.toString(),input.get("playerId").getAsString())||!Objects.equals(PROTOCOL.decisionId,input.get("decisionId").getAsString())||MATCH.revision!=input.get("expectedRevision").getAsBigDecimal().longValueExact())return JSON.toJson(map("accepted",false,"error","Stale or unauthorized sideboard decision"));
        var answer=MATCH.sideboardAnswer(input.getAsJsonArray("choices"));UUID table=MATCH.tableId;inFlight=true;submittedAt=System.nanoTime();PROTOCOL.submitted(id);ALLOWED.clear();MATCH.revision++;saveRecovery(true);publish();
        String receipt=JSON.toJson(map("accepted",true,"error",null,"status",matchProjection()));CONTROL_RECEIPTS.put(id,receipt);CONTROL_PAYLOADS.put(id,payload);
        if(CONTROL_RECEIPTS.size()>128){String old=CONTROL_RECEIPTS.keySet().iterator().next();CONTROL_RECEIPTS.remove(old);CONTROL_PAYLOADS.remove(old);}
        RESPONSES.execute(()->{boolean sent=viewer.session.submitDeck(table,answer);synchronized(HeadlessBridge.class){
            boolean currentDecision=Objects.equals(PROTOCOL.commandId,id)&&Objects.equals(PROTOCOL.decisionId,PROTOCOL.submittedDecision);
            PROTOCOL.sent(id,sent);if(currentDecision)inFlight=false;
            if(!Objects.equals(MATCH.tableId,table))return;
            if(sent){MATCH.deck=answer;MATCH.error=null;if(MATCH.status.equals("sideboarding"))MATCH.state("waitingForNextGame");}
            else if(currentDecision&&MATCH.status.equals("sideboarding")){PROTOCOL.open(viewer.gameId.toString(),viewer.playerId.toString(),PROTOCOL.callbackId,"sideboard",false);allow("sideboard","Confirm sideboard",new Reply("deck",MATCH.tableId,viewer.gameId));MATCH.revision++;}
            saveRecovery(true);publish();
        }});return receipt;
    }
    private static void startPlayable(JsonArray entries,String kind){
        if(MULTIPLAYER)throw new IllegalStateException("Independent players require private table setup");
        try{
            var deck=MatchLane.resolve(entries,MATCH.format);
            opponent.matchDeck=deck.copy();
            MatchOptions options=ConstructedFormats.localPracticeOptions("MTGO Next playable alpha",MATCH.gameType);
            options.setDeckType(ConstructedFormats.nativeName(MATCH.format));options.setLimited(false);options.setWinsNeeded(MATCH.format.equals("Commander")?1:2);options.setRange(RangeOfInfluence.ALL);options.setAttackOption(MultiplayerAttackOption.MULTIPLE);options.setMatchTimeLimit(MatchTimeLimit.MIN__60);options.setMullgianType(mage.game.mulligan.MulliganType.LONDON);
            var type=kind.equals("computer")?mage.players.PlayerType.COMPUTER_MAD:mage.players.PlayerType.HUMAN;
            options.getPlayerTypes().add(mage.players.PlayerType.HUMAN);for(int seat=1;seat<MATCH.playerCount;seat++)options.getPlayerTypes().add(type);
            TableView table=viewer.session.createTable(MATCH.roomId,options);if(table==null)throw new IllegalStateException("XMage did not create the table");
            synchronized(HeadlessBridge.class){MATCH.tableId=table.getTableId();MATCH.deck=deck;MATCH.revision++;}
            if(!viewer.session.joinTable(MATCH.roomId,table.getTableId(),viewer.name,mage.players.PlayerType.HUMAN,1,deck,""))throw new IllegalStateException("XMage rejected the deck for "+MATCH.format+". Check card legality, mainboard and sideboard quantities.");
            var peer=kind.equals("computer")?viewer:opponent;
            for(int seat=1;seat<MATCH.playerCount;seat++)if(!peer.session.joinTable(MATCH.roomId,table.getTableId(),kind.equals("computer")?"XMage computer "+seat:opponent.name,type,1,deck.copy(),""))throw new IllegalStateException("XMage could not seat opponent "+seat+" with this deck");
            if(!viewer.session.startMatch(MATCH.roomId,table.getTableId()))throw new IllegalStateException("XMage did not start the match");
        }catch(Exception error){
            UUID table; synchronized(HeadlessBridge.class){table=MATCH.tableId;MATCH.controlPending=false;if(MATCH.error==null)MATCH.error=error instanceof IllegalArgumentException||error instanceof IllegalStateException?error.getMessage():"Local XMage match startup failed";MATCH.state("failed");}
            if(table!=null)viewer.session.removeTable(MATCH.roomId,table);
        }
    }
    private static String networkTable(){
        UUID table; synchronized(HeadlessBridge.class){table=MATCH.tableId;}
        var view=table==null?Optional.<TableView>empty():viewer.session.getTable(MATCH.roomId,table);
        synchronized(HeadlessBridge.class){return JSON.toJson(map("protocolVersion",1,"sessionId",PROTOCOL.sessionId,"tableId",table,"state",view.map(v->v.getTableState().name()).orElse(table==null?"idle":"absent"),"seats",view.map(v->v.getSeats().stream().map(p->map("playerId",p.getPlayerId(),"name",p.getPlayerName(),"type",p.getPlayerType().name())).toList()).orElse(List.of()),"match",MATCH.projection(PROTOCOL.sessionId,viewer.view)));}
    }
    private static String networkCommand(JsonObject input){
        if(!MULTIPLAYER||!peersLive())throw new IllegalStateException("Independent player is not connected");
        String id=input.get("id").getAsString();UUID.fromString(id);String fingerprint=input.toString(),operation=input.get("operation").getAsString();
        synchronized(HeadlessBridge.class){if(NETWORK_RECEIPTS.containsKey(id))return NETWORK_PAYLOADS.get(id).equals(fingerprint)?NETWORK_RECEIPTS.get(id):JSON.toJson(map("accepted",false,"error","Command ID reused with another payload"));}
        if(!NETWORK_BUSY.compareAndSet(false,true))return JSON.toJson(map("accepted",false,"error","Private table operation already pending"));
        String result;
        try{
            if(input.get("protocolVersion").getAsBigDecimal().intValueExact()!=1)throw new IllegalArgumentException("Unsupported private table protocol");
            Set<String> fields=new HashSet<>(Set.of("id","operation","protocolVersion"));
            if(Set.of("create","join").contains(operation)){
                fields.addAll(Set.of("format","playerCount","displayName","password","deckId","deckRevision","entries"));if(operation.equals("join"))fields.add("tableId");
                if(input.has("winsNeeded"))fields.add("winsNeeded");if(input.has("allowSpectators"))fields.add("allowSpectators");
                if(!input.keySet().equals(fields))throw new IllegalArgumentException("Invalid private deck request");
                int wins=input.has("winsNeeded")?input.get("winsNeeded").getAsBigDecimal().intValueExact():0;
                if(input.has("winsNeeded")&&wins!=1&&wins!=2)throw new IllegalArgumentException("Invalid match length");
                boolean watching=input.has("allowSpectators")&&input.get("allowSpectators").getAsBoolean();
                String format=input.get("format").getAsString(),name=input.get("displayName").getAsString(),password=input.get("password").getAsString();
                int count=input.get("playerCount").getAsBigDecimal().intValueExact();
                if(!MATCH.formats.contains(format)||!(count==2||format.equals("Commander")&&count==4)||name.isBlank()||name.length()>32||name.codePoints().anyMatch(Character::isISOControl)||!password.matches("[A-Za-z0-9_-]{43}"))throw new IllegalArgumentException("Unsupported private table configuration");
                UUID.fromString(input.get("deckId").getAsString());long revision=input.get("deckRevision").getAsBigDecimal().longValueExact();if(revision<1)throw new IllegalArgumentException("Invalid saved deck revision");
                synchronized(HeadlessBridge.class){if(!MATCH.canStart())throw new IllegalArgumentException("Leave the previous table before joining another");}
                var deck=MatchLane.resolve(input.getAsJsonArray("entries"),format);UUID table;
                if(operation.equals("create")){
                    var options=new MatchOptions("MTGO Next private human table",ConstructedFormats.gameType(format,count),true);
                    options.setDeckType(ConstructedFormats.nativeName(format));options.setLimited(false);options.setWinsNeeded(wins==0?(format.equals("Commander")?1:2):wins);options.setRange(RangeOfInfluence.ALL);options.setAttackOption(MultiplayerAttackOption.MULTIPLE);options.setMatchTimeLimit(MatchTimeLimit.MIN__60);options.setMullgianType(mage.game.mulligan.MulliganType.LONDON);options.setSpectatorsAllowed(watching);options.setRated(false);options.setPassword(password);
                    for(int seat=0;seat<count;seat++)options.getPlayerTypes().add(mage.players.PlayerType.HUMAN);
                    var created=viewer.session.createTable(MATCH.roomId,options);if(created==null)throw new IllegalStateException("Native table creation uncertain");table=created.getTableId();
                }else table=UUID.fromString(input.get("tableId").getAsString());
                synchronized(HeadlessBridge.class){MATCH.reset();MATCH.tableId=table;MATCH.format=format;MATCH.playerCount=count;MATCH.gameType=ConstructedFormats.gameType(format,count);MATCH.opponentKind="human";MATCH.deck=deck;MATCH.deckId=input.get("deckId").getAsString();MATCH.deckRevision=revision;MATCH.startCommandId=id;viewer.view=null;viewer.gameId=null;viewer.playerId=null;currentJson=null;ALLOWED.clear();PROTOCOL.invalidate("closed");}
                boolean joined=viewer.session.joinTable(MATCH.roomId,table,name,mage.players.PlayerType.HUMAN,1,deck,password);
                if(!joined&&operation.equals("create")&&!viewer.session.removeTable(MATCH.roomId,table))throw new IllegalStateException("Empty private table cleanup uncertain");
                synchronized(HeadlessBridge.class){MATCH.state(joined?"lobby":"failed");if(!joined)MATCH.error="XMage rejected this deck or private seat. Check its format, printing support and invitation.";}
                result=JSON.toJson(map("accepted",joined,"error",joined?null:MATCH.error,"table",JsonParser.parseString(networkTable())));
            }else{
                fields.add("tableId");if(!input.keySet().equals(fields))throw new IllegalArgumentException("Invalid private lifecycle request");UUID table=UUID.fromString(input.get("tableId").getAsString());
                synchronized(HeadlessBridge.class){if(!Objects.equals(MATCH.tableId,table))throw new IllegalArgumentException("Private table binding mismatch");}
                boolean ok;
                if(operation.equals("start")){
                    var nativeTable=viewer.session.getTable(MATCH.roomId,table).orElseThrow();if(!viewer.session.isTableOwner(MATCH.roomId,table)||!nativeTable.getTableState().name().equals("READY_TO_START"))throw new IllegalArgumentException("Native table is not ready or this player is not its owner");
                    ok=viewer.session.startMatch(MATCH.roomId,table);
                }else if(operation.equals("leave")){
                    if(!MATCH.status.equals("lobby"))throw new IllegalArgumentException("A playing match requires an explicit native concession or quit");
                    ok=viewer.session.leaveTable(MATCH.roomId,table);if(ok)synchronized(HeadlessBridge.class){MATCH.state("terminated");}
                }else if(operation.equals("quit")){
                    if(viewer.gameId==null)throw new IllegalArgumentException("No owned game to quit");ok=viewer.session.quitMatch(viewer.gameId);
                }else throw new IllegalArgumentException("Unsupported private table operation");
                result=JSON.toJson(map("accepted",ok,"error",ok?null:"Native table operation was not confirmed","table",JsonParser.parseString(networkTable())));
            }
        }catch(IllegalArgumentException invalid){result=JSON.toJson(map("accepted",false,"error",invalid.getMessage()));}
        catch(Exception uncertain){synchronized(HeadlessBridge.class){MATCH.error="Private table operation outcome uncertain. Synchronize; do not replay it.";MATCH.state("unknown");}result=JSON.toJson(map("accepted",false,"error",MATCH.error));}
        finally{NETWORK_BUSY.set(false);}
        synchronized(HeadlessBridge.class){NETWORK_RECEIPTS.put(id,result);NETWORK_PAYLOADS.put(id,fingerprint);while(NETWORK_RECEIPTS.size()>256){String oldest=NETWORK_RECEIPTS.keySet().iterator().next();NETWORK_RECEIPTS.remove(oldest);NETWORK_PAYLOADS.remove(oldest);}}return result;
    }
    private static void pollMatch(){
        UUID table; synchronized(HeadlessBridge.class){table=MATCH.tableId;if(table==null||Set.of("failed","finished","terminated").contains(MATCH.status))return;}
        try{
            MatchView finished=viewer.session.getFinishedMatches(MATCH.roomId).stream().filter(m->m.getTableId().equals(table)).findFirst().orElse(null);
            synchronized(HeadlessBridge.class){if(!Objects.equals(table,MATCH.tableId))return;if(finished!=null&&finished.getEndTime()!=null){MATCH.result=finished.getResult();MATCH.controlPending=false;MATCH.state("finished");ALLOWED.clear();PROTOCOL.invalidate("completed");inFlight=false;viewer.prompt="Match complete: "+MATCH.result;publish();}}
        }catch(Exception failure){/* Native peer-loss callback owns disconnect state. No replay. */}
    }
    private static synchronized String command(JsonObject input){
        if(currentJson==null)return JSON.toJson(map("accepted",false,"error","Game not ready","snapshot",null));
        var fields=new HashSet<>(input.keySet());fields.remove("holdPriority");if(!fields.equals(Set.of("id","gameId","expectedSequence","actionId","choices","engine")))throw new IllegalArgumentException("Invalid command fields");
        input.get("expectedSequence").getAsBigDecimal().longValueExact();
        input.getAsJsonObject("engine").get("protocolVersion").getAsBigDecimal().intValueExact();
        String receipt=input.get("id").getAsString();
        if(UUID.fromString(receipt).equals(new UUID(0,0)))throw new IllegalArgumentException("Command ID is required");
        JsonObject context=input.getAsJsonObject("engine");
        String payload=input.get("gameId").getAsString()+"|"+input.get("expectedSequence").getAsLong()+"|"+input.get("actionId").getAsString()+"|"+input.get("choices")+"|"+context.get("protocolVersion")+"|"+context.get("sessionId")+"|"+context.get("playerId")+"|"+context.get("decisionId")+"|"+input.get("holdPriority");
        if(RECEIPTS.containsKey(receipt)){
            if(!payload.equals(RECEIPT_PAYLOADS.get(receipt)))return JSON.toJson(map("accepted",false,"error","Command ID reused with a different payload","snapshot",JsonParser.parseString(currentJson)));
            return RECEIPTS.get(receipt);
        }
        String action=input.get("actionId").getAsString(); Reply reply=ALLOWED.get(action);
        long expected=input.get("expectedSequence").getAsLong();
        String rejection=PROTOCOL.reject(input,SEQUENCE.get(),ALLOWED.keySet());
        if(!peersLive() || inFlight || TRIGGERS.resetPending || rejection!=null || reply==null)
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
        final boolean priorityPlay=PROTOCOL.category.equals("priority")&&reply.kind.equals("uuid");
        final boolean hold=input.has("holdPriority")&&input.get("holdPriority").getAsBoolean();
        TRACE.record("bridge.submission_received",PROTOCOL.sessionId,viewer.gameId,viewer.playerId,PROTOCOL.decisionId,SEQUENCE.get(),receipt,PROTOCOL.callbackId,"validated",ALLOWED.size());
        // Receipt acknowledges submission, never resolution. Only a later server callback establishes the resulting state.
        inFlight=true;nativeNotice=null;submittedAt=System.nanoTime();PROTOCOL.submitted(receipt);ALLOWED.clear();saveRecovery(true);publish();
        String result=JSON.toJson(map("accepted",true,"error",null,"snapshot",JsonParser.parseString(currentJson)));
        RECEIPTS.put(receipt,result);RECEIPT_PAYLOADS.put(receipt,payload);
        if(RECEIPTS.size()>256){String oldest=RECEIPTS.keySet().iterator().next();RECEIPTS.remove(oldest);RECEIPT_PAYLOADS.remove(oldest);}
        RESPONSES.execute(()->{
            TRACE.record("native.send_started",PROTOCOL.sessionId,dispatch.gameId,viewer.playerId,context.get("decisionId").getAsString(),expected,receipt,null,"unconfirmed",0);
            boolean preferenceSent=!viewer.priorityResetUncertain&&(!priorityPlay||viewer.session.sendPlayerAction(hold?PlayerAction.HOLD_PRIORITY:PlayerAction.UNHOLD_PRIORITY,dispatch.gameId,null));
            boolean sent=preferenceSent&&switch(dispatch.kind){
                case "boolean" -> viewer.session.sendPlayerBoolean(dispatch.gameId,(Boolean)dispatch.value);
                case "integer" -> viewer.session.sendPlayerInteger(dispatch.gameId,(Integer)dispatch.value);
                case "string" -> viewer.session.sendPlayerString(dispatch.gameId,(String)dispatch.value);
                case "mana" -> viewer.session.sendPlayerManaType(dispatch.gameId,viewer.playerId,(ManaType)dispatch.value);
                case "deck" -> viewer.session.submitDeck((UUID)reply.value,(DeckCardLists)dispatch.value);
                default -> viewer.session.sendPlayerUUID(dispatch.gameId,(UUID)dispatch.value);
            };
            TRACE.record("native.rpc_returned",PROTOCOL.sessionId,dispatch.gameId,viewer.playerId,context.get("decisionId").getAsString(),expected,receipt,null,sent?"transport_return_only":"failed",0);
            synchronized(HeadlessBridge.class){PROTOCOL.sent(receipt,sent);if(!sent&&Objects.equals(PROTOCOL.commandId,receipt)&&Objects.equals(PROTOCOL.decisionId,PROTOCOL.submittedDecision)&&Set.of("submitted","failed","unknown").contains(PROTOCOL.status)){viewer.prompt="Submission failed; synchronize; do not retry automatically";inFlight=false;if(dispatch.kind.equals("deck")&&MATCH.status.equals("sideboarding")){PROTOCOL.open(viewer.gameId.toString(),viewer.playerId.toString(),PROTOCOL.callbackId,"sideboard",false);ALLOWED.clear();allow("sideboard","Confirm sideboard",new Reply("deck",MATCH.tableId,viewer.gameId));}}else if(sent&&dispatch.kind.equals("deck")&&Objects.equals(MATCH.tableId,reply.value)){MATCH.error=null;MATCH.deck=(DeckCardLists)dispatch.value;if(MATCH.status.equals("sideboarding"))MATCH.state("waitingForNextGame");
                // submitDeck returned true from the native table controller. Other
                // humans may still be sideboarding; this is not a missing game
                // decision. Keep the response non-actionable and unconfirmed
                // until a real callback, without a 15-second gameplay watchdog.
                if(Objects.equals(PROTOCOL.commandId,receipt)&&Objects.equals(PROTOCOL.decisionId,PROTOCOL.submittedDecision))inFlight=false;
            }publish();}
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
                if(!preserveForRecovery&&(!RESTORE||restorationVerified)&&peer.gameId!=null && peer.live())peer.session.quitMatch(peer.gameId);
                if(peer.chatId!=null && peer.live())peer.session.leaveChat(peer.chatId);
                peer.session.connectStop(false,preserveForRecovery);
            }
        },"bounded-remote-cleanup");
        remote.setDaemon(true);remote.start();
        try{remote.join(4500);}catch(InterruptedException interrupted){Thread.currentThread().interrupt();}
        if(remote.isAlive())System.err.println("Remote cleanup deadline exceeded; no commands will be replayed.");
        if(vault!=null&&!preserveForRecovery&&(!RESTORE||restorationVerified))try{vault.clear();}catch(Exception ignored){}
    }
    public static void main(String[] args){
        SerializationProbe.install();
        BoundedJavaSerializationManager.install();
        NativeRuntimeTrace.install("bridge_runtime");
        Runtime.getRuntime().addShutdownHook(new Thread(HeadlessBridge::cleanup,"bridge-cleanup"));
        try{start();}catch(Exception error){System.err.println(RESTORE?"Native recovery failed; the original match was not reconstructed or replayed.":"Local bridge startup failed; inspect the owned runtime and capabilities.");System.exit(1);}
    }
    private static void start()throws Exception{
        boolean playerMode="1".equals(System.getenv("MTGONEXT_PLAYER_MODE"));
        if(playerMode&&(!PLAYABLE||TEST_CONTROL||DELAY_RESTORE_START))throw new IllegalStateException("Player Mode cannot start QA scenarios or fault controls");
        System.setProperty("java.awt.headless","true");
        // Upstream ping errors include native session credentials; retain only our sanitized lifecycle diagnostics.
        org.apache.log4j.Logger.getLogger(SessionImpl.class).setLevel(org.apache.log4j.Level.OFF);
        if(MULTIPLAYER&&(!playerMode||RESTORE||MANAGED_RECOVERY||TEST_CONTROL))throw new IllegalStateException("Invalid independent player mode");
        ACCESS=new BridgeAccess(System.getenv("MTGONEXT_BRIDGE_TOKEN"),HTTP_PORT,MULTIPLAYER);
        UUID.fromString(System.getenv("MTGONEXT_BRIDGE_SESSION"));
        vault=PLAYABLE?RecoveryVault.environment():null;
        if(RESTORE)restoreNative();else{
            String runId=UUID.randomUUID().toString().substring(0,6);
            viewer=new Peer(MULTIPLAYER?"n"+UUID.randomUUID().toString().replace("-","").substring(0,13):"next_p_"+runId,false);opponent=MULTIPLAYER?null:new Peer("next_h_"+runId,true);
            viewer.connect();if(opponent!=null)opponent.connect();recoveryWritable=!MULTIPLAYER;
        }
        UUID room=viewer.session.getMainRoomId();
        MATCH.roomId=room;
        MATCH.formats=ConstructedFormats.offered(viewer.session.getDeckTypes());MATCH.supportsModern=MATCH.formats.contains("Modern");
        if(PLAYABLE)limitedConfigurations=LimitedLane.configurations(viewer.session);
        if(Arrays.asList(viewer.session.getPlayerTypes()).contains(mage.players.PlayerType.COMPUTER_MAD))MATCH.opponents=playerMode?List.of("computer"):List.of("computer","practice");
        else if(playerMode)MATCH.opponents=List.of();
        if(MULTIPLAYER){MATCH.opponents=List.of("human");MATCH.opponentKind="human";}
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
        server=HttpServer.create(new InetSocketAddress("127.0.0.1",HTTP_PORT),8);
        context("/",e->{json(e,404,"{}");});
        context("/shutdown",e->{
            if(!e.getRequestMethod().equals("POST") || !"application/json".equals(e.getRequestHeaders().getFirst("Content-Type")) || e.getRequestHeaders().getFirst("Origin")!=null){json(e,403,"{}");return;}
            json(e,200,"{\"stopping\":true}");new Thread(()->System.exit(0),"local-bridge-shutdown").start();
        });
        if(MULTIPLAYER)context("/multiplayer",e->{try{if(e.getRequestMethod().equals("GET")){json(e,200,networkTable());return;}byte[] body=e.getRequestBody().readNBytes(131073);if(body.length>131072){json(e,413,"{}");return;}json(e,200,networkCommand(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}catch(Exception invalid){json(e,400,"{\"error\":\"Invalid private table request\"}");}});
        context("/state",e->{String state=state();json(e,state==null?(PLAYABLE?404:503):200,state==null?(PLAYABLE?"{\"code\":\"game_not_started\",\"error\":\"No active game\"}":"{\"error\":\"Waiting for engine\"}"):state);});
        context("/diagnostics",e->{synchronized(HeadlessBridge.class){json(e,200,JSON.toJson(diagnostics()));}});
        context("/capabilities",e->{if(!e.getRequestMethod().equals("GET")){json(e,405,"{}");return;}json(e,200,JSON.toJson(NativeCapabilities.inspect(viewer.session,PROTOCOL.sessionId)));});
        context("/validate-deck",e->{
            if(!e.getRequestMethod().equals("POST")){json(e,405,"{}");return;}
            if(!DECK_CHECK.tryAcquire()){json(e,429,"{\"error\":\"A native deck check is already running. Try again explicitly.\"}");return;}
            try{byte[] body=e.getRequestBody().readNBytes(131073);if(body.length>131072){json(e,413,"{}");return;}
                json(e,200,JSON.toJson(DeckPreflight.validate(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject(),PROTOCOL.sessionId,viewer.session.getVersionInfo())));
            }catch(IllegalArgumentException invalid){json(e,400,"{\"error\":\"Invalid deck check request\"}");}
            catch(Exception unavailable){json(e,503,"{\"error\":\"Installed native deck validator unavailable; no legality result was invented\"}");}
            finally{DECK_CHECK.release();}
        });
        context("/test/miss-next-decision",e->{if(!TEST_CONTROL){json(e,404,"{}");return;}byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}synchronized(HeadlessBridge.class){missNextDecision=true;}json(e,200,"{\"armed\":true}");});
        context("/test/decision-fault",e->{
            if(!TEST_CONTROL){json(e,404,"{}");return;}
            byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}
            try{
                var input=JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject();if(!input.keySet().equals(Set.of("mode","milliseconds")))throw new IllegalArgumentException();
                String mode=input.get("mode").getAsString();int delay=input.get("milliseconds").getAsBigDecimal().intValueExact();if(!Set.of("inspect","release","duplicate","delay","hold_prompt","hold_view").contains(mode)||delay<0||delay>30000)throw new IllegalArgumentException();
                if(mode.equals("release"))releaseDeliveryFault();
                synchronized(HeadlessBridge.class){if(!Set.of("inspect","release").contains(mode)){if(heldPrompt!=null||heldView!=null||!deliveryFault.equals("none")){json(e,409,"{}");return;}deliveryFault=mode;deliveryDelay=delay;}json(e,200,JSON.toJson(map("mode",deliveryFault,"heldPrompt",heldPrompt!=null,"heldView",heldView!=null)));}
            }catch(Exception bad){json(e,400,"{}");}
        });
        context("/recover",e->{try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}String result=requestRecovery(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject());
            if(TEST_CONTROL&&preserveForRecovery&&"1".equals(e.getRequestHeaders().getFirst("X-Mtgo-Test-Drop-Recovery-Reply"))){e.close();return;}
            json(e,200,result);
        }catch(Exception invalid){json(e,400,"{\"accepted\":false,\"error\":\"Recovery context unavailable or invalid\"}");}finally{
            // Once recovery is committed, a lost HTTP acknowledgment must not strand the bridge.
            if(preserveForRecovery)new Thread(()->{try{Thread.sleep(200);}catch(InterruptedException ignored){}System.exit(0);},"owned-recovery-restart").start();
        }});
        context("/sideboard",e->{try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,matchDecision(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}catch(Exception invalid){json(e,400,"{\"accepted\":false,\"error\":\"Invalid sideboard response\"}");}});
        context("/draft",e->{
            if(e.getRequestMethod().equals("GET")){synchronized(HeadlessBridge.class){json(e,200,JSON.toJson(draftProjection()));}return;}
            try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,draftControl(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}
            catch(Exception invalid){json(e,400,"{\"accepted\":false,\"error\":\"Invalid or unavailable native draft context\"}");}
        });
        context("/limited",e->{
            if(e.getRequestMethod().equals("GET")){synchronized(HeadlessBridge.class){json(e,200,JSON.toJson(limitedProjection()));}return;}
            try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,limitedControl(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}
            catch(IllegalArgumentException invalid){json(e,400,JSON.toJson(map("accepted",false,"error",plain(invalid.getMessage()))));}
            catch(Exception failure){json(e,400,"{\"accepted\":false,\"error\":\"Invalid or unavailable event context\"}");}
            finally{if(preserveForRecovery)new Thread(()->{try{Thread.sleep(200);}catch(InterruptedException ignored){}System.exit(0);},"owned-event-recovery").start();}
        });
        context("/match",e->{
            if(e.getRequestMethod().equals("GET")){synchronized(HeadlessBridge.class){json(e,200,JSON.toJson(PLAYABLE?matchProjection():map("enabled",false)));}return;}
            try{byte[] body=e.getRequestBody().readNBytes(131073);if(body.length>131072){json(e,413,"{}");return;}json(e,200,matchControl(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}
            catch(Exception error){json(e,400,JSON.toJson(map("accepted",false,"error","Invalid match request")));}
        });
        context("/choices",e->{try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,browseChoices(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}catch(Exception invalid){json(e,400,"{\"error\":\"Invalid native choice query\"}");}});
        context("/requests",e->{try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,answerRequest(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}catch(Exception invalid){json(e,400,"{\"error\":\"Invalid native request response\"}");}});
        context("/priority",e->{try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,controlPriority(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}catch(Exception invalid){json(e,400,"{\"error\":\"Invalid native priority preference\"}");}});
        context("/triggers",e->{try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,controlTriggers(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}catch(Exception invalid){json(e,400,"{\"error\":\"Invalid native trigger ordering\"}");}});
        context("/privacy",e->{try{byte[] body=e.getRequestBody().readNBytes(8193);if(body.length>8192){json(e,413,"{}");return;}json(e,200,revokeHandPermissions(JsonParser.parseString(new String(body,StandardCharsets.UTF_8)).getAsJsonObject()));}catch(Exception invalid){json(e,400,"{\"error\":\"Invalid native privacy command\"}");}});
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
                while(true){String event=q.poll(1,TimeUnit.SECONDS);out.write((event==null?": heartbeat\n\n":"data: "+event+"\n\n").getBytes(StandardCharsets.UTF_8));out.flush();if(event!=null)TraceSnapshot.sent(event,TRACE);}
            }
            }catch(IOException disconnected){}catch(InterruptedException interrupted){Thread.currentThread().interrupt();}finally{STREAMS.remove(q);STREAM_SLOTS.release();e.close();}
        });
        server.setExecutor(HTTP);server.start();
        WATCHDOG.scheduleAtFixedRate(()->{synchronized(HeadlessBridge.class){
            if(RESTORE&&!restorationVerified&&recoveryStage.equals("restoring")&&System.nanoTime()-recoveryStartedAt>TimeUnit.SECONDS.toNanos(25)){
                recoveryStage="failed";recoveryError="No verified native decision arrived before the recovery deadline. No action was replayed.";MATCH.error=recoveryError;MATCH.state("recoveryFailed");ALLOWED.clear();PROTOCOL.invalidate("disconnected");
            }
            if(PLAYABLE&&MATCH.controlPending&&!MATCH.status.equals("unknown")&&System.nanoTime()-matchSubmittedAt>TimeUnit.SECONDS.toNanos(30)){
                MATCH.error="Match confirmation timed out. Outcome uncertain; refresh status. No automatic retry.";MATCH.state("unknown");ALLOWED.clear();PROTOCOL.invalidate("unknown");publish();
            }
            if(PLAYABLE&&LIMITED.pending&&System.nanoTime()-limitedSubmittedAt>TimeUnit.SECONDS.toNanos(30)){
                LIMITED.pending=false;LIMITED.submission="unknown";LIMITED.error="Native event confirmation is uncertain. Synchronize or restore the owned session; do not resubmit automatically.";LIMITED.decisionId=null;LIMITED.revision++;
            }
            if(DRAFT.pending&&System.nanoTime()-DRAFT.submittedNanos>TimeUnit.SECONDS.toNanos(30)){DRAFT.lastSubmission="unknown";DRAFT.pause("Native pick confirmation timed out. Outcome uncertain; restore the current event without replay.");saveRecovery(true);}
            if(inFlight&&System.nanoTime()-submittedAt>TimeUnit.SECONDS.toNanos(15)&&Set.of("queued","sent","callbackObserved").contains(PROTOCOL.submissionStatus)){
                // A later native view can explicitly assign priority to another
                // human. Waiting for that person is not a lost owned decision.
                // Keep this response unconfirmed/non-actionable. If native
                // priority returns here without a query, the watchdog still runs.
                var nativePriority=viewer.view==null?List.<PlayerView>of():viewer.view.getPlayers().stream().filter(PlayerView::hasPriority).toList();
                boolean otherPriority=MULTIPLAYER&&nativePriority.size()==1&&!Objects.equals(nativePriority.get(0).getPlayerId(),viewer.playerId);
                if(PROTOCOL.waitingForOtherPriority(otherPriority))return;
                trace("bridge.watchdog","native_decision_missing",PROTOCOL.callbackId,RESPONSES.getQueue().size());PROTOCOL.timeout();ALLOWED.clear();inFlight=false;viewer.prompt="Engine confirmation timed out; synchronize. Do not automatically retry.";publish();
            }
        }},1,1,TimeUnit.SECONDS);
        log("HTTP_READY local authenticated player projection");
        if(PLAYABLE)MATCH_POLL.scheduleWithFixedDelay(()->{pollMatch();pollLimited();},1,1,TimeUnit.SECONDS);
    }
}
