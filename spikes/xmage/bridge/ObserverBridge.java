import com.google.gson.*;
import com.sun.net.httpserver.*;
import mage.interfaces.MageClient;
import mage.interfaces.callback.ClientCallback;
import mage.remote.*;
import mage.utils.MageVersion;
import mage.view.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

/** An independent native watcher. There are no player, choice, response or command routes. */
public final class ObserverBridge implements MageClient {
    final SessionImpl session=new SessionImpl(this);final Map<UUID,Row> games=new LinkedHashMap<>();
    final ScheduledExecutorService heartbeat=Executors.newSingleThreadScheduledExecutor();
    final ExecutorService http=Executors.newFixedThreadPool(2);final Gson json=new Gson();
    final int port=Integer.parseInt(System.getenv("MTGONEXT_BRIDGE_HTTP_PORT"));
    final BridgeAccess authentication=new BridgeAccess(System.getenv("MTGONEXT_BRIDGE_TOKEN"),port,false);
    volatile boolean live;HttpServer server;long callbacks,rejected;String lastMethod="none",lastFailure="none";
    final boolean privateMode="1".equals(System.getenv("MTGONEXT_PRIVATE_OBSERVER"));final String nativeName=username();
    static final class Row{final CallbackOrder order=new CallbackOrder();final NativeHistory history=new NativeHistory(true);final Set<UUID> allowed=new HashSet<>();GameView view;boolean updated;long sequence;List<String> log=new ArrayList<>();}
    static String username(){return "w"+UUID.randomUUID().toString().replace("-","").substring(0,13);}
    public MageVersion getVersion(){return new MageVersion(MageClient.class);}
    public void connected(String message){live=true;}public synchronized void disconnected(boolean ask,boolean keep){live=false;for(var row:games.values()){row.sequence++;if(privateMode){row.view=null;row.allowed.clear();}}}
    public void showMessage(String message){}public void showError(String message){}public void onNewConnection(){}
    public synchronized void onCallback(ClientCallback callback){
        callbacks++;lastMethod=callback.getMethod().name();Row row=games.get(callback.getObjectId());if(row==null||!row.order.event(callback.getMessageId()))return;
        String method=callback.getMethod().name();
        if(!Set.of("GAME_INIT","GAME_UPDATE","GAME_UPDATE_AND_INFORM","GAME_OVER").contains(method))return;
        try{callback.decompressData();Object data=callback.getData();GameView view=data instanceof GameView v?v:data instanceof GameClientMessage m?m.getGameView():null;
            if(view!=null&&!view.isPlayer()&&view.getMyPlayer()==null){row.view=view;row.sequence++;if(!method.equals("GAME_INIT"))row.updated=true;}
            if(data instanceof GameClientMessage message&&message.getMessage()!=null){String text=VisibleCardProjection.plain(message.getMessage());row.log.add(text.substring(0,Math.min(2000,text.length())));while(row.log.size()>80)row.log.remove(0);row.history.add(callback.getObjectId(),row.view,message.getMessage(),method,null);}
        }catch(RuntimeException failure){rejected++;lastFailure=failure.getClass().getSimpleName();live=false;}
    }
    void reply(HttpExchange e,int status,Object body)throws IOException{byte[] bytes=json.toJson(body).getBytes(StandardCharsets.UTF_8);e.getResponseHeaders().set("Content-Type","application/json");e.getResponseHeaders().set("Cache-Control","no-store");e.sendResponseHeaders(status,bytes.length);e.getResponseBody().write(bytes);e.close();}
    void handle(HttpExchange e)throws IOException{
        // Reuse strict host/token/loopback policy via a synthetic allowed health path is not safe:
        // authenticate explicitly, then admit only this watcher's exact route/method pairs.
        if(!e.getRemoteAddress().getAddress().isLoopbackAddress()||e.getRequestHeaders().containsKey("Origin")||!("127.0.0.1:"+port).equals(e.getRequestHeaders().getFirst("Host"))){reply(e,403,Map.of());return;}
        if(e.getRequestHeaders().getOrDefault("Authorization",List.of()).size()!=1||!authentication.authenticated(e.getRequestHeaders().getFirst("Authorization"))){reply(e,401,Map.of());return;}
        if(e.getRequestURI().getRawQuery()!=null){reply(e,400,Map.of());return;}
        String path=e.getRequestURI().getPath(),method=e.getRequestMethod();
        try{
            if(path.equals("/health")&&method.equals("GET")){synchronized(this){reply(e,200,Map.of("connected",live,"games",games.size(),"views",games.values().stream().filter(r->r.view!=null).count(),"callbacks",callbacks,"rejected",rejected,"lastMethod",lastMethod,"lastFailure",lastFailure,"userName",privateMode?nativeName:""));}return;}
            // The pinned server seeds a late watcher with its cached pregame GAME_INIT view.
            // Wait for a subsequent native update; never label that initial cache as a current battlefield.
            if(path.startsWith("/view/")&&method.equals("GET")){UUID id=UUID.fromString(path.substring(6));Object frame;synchronized(this){Row row=games.get(id);frame=row==null||row.view==null||!row.updated||!live?null:ObserverProjection.frameWithHistory(id,row.sequence,row.view,row.log,live,row.history);if(frame!=null&&privateMode)frame=VisibleCardProjection.map("public",frame,"hands",BroadcastProjection.hands(row.view,row.allowed));}reply(e,frame==null?404:200,frame);return;}
            if(!method.equals("POST")||!Set.of("/watch","/hand-request","/hand-scope","/shutdown").contains(path)||!privateMode&&!path.equals("/watch")){reply(e,404,Map.of());return;}
            if(!"application/json".equalsIgnoreCase(String.valueOf(e.getRequestHeaders().getFirst("Content-Type")).split(";")[0].trim())){reply(e,415,Map.of());return;}
            byte[] bytes=e.getRequestBody().readNBytes(2049);if(bytes.length>2048){reply(e,413,Map.of());return;}
            var body=JsonParser.parseString(new String(bytes,StandardCharsets.UTF_8)).getAsJsonObject();
            if(path.equals("/shutdown")){if(!body.keySet().isEmpty())throw new IllegalArgumentException();reply(e,200,Map.of("accepted",true));new Thread(()->System.exit(0)).start();return;}
            if(path.equals("/hand-request")||path.equals("/hand-scope")){
                if(!body.keySet().equals(path.equals("/hand-request")?Set.of("gameId","playerId"):Set.of("gameId","playerIds")))throw new IllegalArgumentException();
                UUID game=UUID.fromString(body.get("gameId").getAsString());
                synchronized(this){Row row=games.get(game);if(!live||row==null||row.view==null||!row.updated)throw new IllegalArgumentException();
                    if(path.equals("/hand-request")){UUID player=UUID.fromString(body.get("playerId").getAsString());if(row.view.getPlayers().stream().noneMatch(p->p.getPlayerId().equals(player)&&p.isHuman()))throw new IllegalArgumentException();reply(e,200,Map.of("accepted",session.sendPlayerAction(mage.constants.PlayerAction.REQUEST_PERMISSION_TO_SEE_HAND_CARDS,game,player)));}
                    else{var requested=new HashSet<UUID>();for(var id:body.getAsJsonArray("playerIds"))requested.add(UUID.fromString(id.getAsString()));if(requested.size()>2||requested.stream().anyMatch(id->row.view.getPlayers().stream().noneMatch(p->p.getPlayerId().equals(id))))throw new IllegalArgumentException();row.allowed.clear();row.allowed.addAll(requested);reply(e,200,Map.of("accepted",true));}
                }return;
            }
            if(!body.keySet().equals(Set.of("gameIds")))throw new IllegalArgumentException();
            Set<UUID> requested=new LinkedHashSet<>();for(var id:body.getAsJsonArray("gameIds"))requested.add(UUID.fromString(id.getAsString()));if(requested.size()>(privateMode?1:4))throw new IllegalArgumentException();
            List<UUID> removed,added;synchronized(this){removed=games.keySet().stream().filter(id->!requested.contains(id)).toList();added=requested.stream().filter(id->!games.containsKey(id)).toList();for(UUID id:removed)games.remove(id);for(UUID id:added)games.put(id,new Row());}
            for(UUID id:removed)session.stopWatching(id);
            boolean ok=true;for(UUID id:added)if(!session.watchGame(id)){synchronized(this){games.remove(id);}ok=false;}
            reply(e,200,Map.of("accepted",ok));
        }catch(RuntimeException invalid){reply(e,400,Map.of("error","Invalid public watcher request"));}
    }
    void start()throws Exception{
        org.apache.log4j.Logger.getLogger(SessionImpl.class).setLevel(org.apache.log4j.Level.OFF);
        // Public printing catalog initialization can exceed a normal view-read budget.
        // Finish it inside the bounded startup handshake, before any private scope exists.
        if(privateMode){var set=mage.cards.Sets.findSet("M10");if(set==null||set.getSetCardInfo().isEmpty())throw new IOException("Native public catalog unavailable");LimitedLane.row(set.getCode(),set.getSetCardInfo().get(0).getCardNumber(),1,false);}
        var connection=new Connection("&numberOfCallRetries=1&timeout=5000");connection.setHost("127.0.0.1");connection.setPort(17181);connection.setProxyType(Connection.ProxyType.NONE);connection.setUsername(nativeName);connection.setPassword("");
        if(!session.connectStart(connection)||!session.isConnected()||!session.isServerReady())throw new IOException("Native watcher unavailable");RemotingPolicy.singleAttempt(session);live=true;
        heartbeat.scheduleWithFixedDelay(()->{if(live)session.ping();},5,10,TimeUnit.SECONDS);
        if(privateMode){var parent=ProcessHandle.current().parent().orElseThrow();heartbeat.scheduleWithFixedDelay(()->{if(!parent.isAlive())System.exit(0);},1,1,TimeUnit.SECONDS);}
        server=HttpServer.create(new InetSocketAddress("127.0.0.1",port),8);server.createContext("/",this::handle);server.setExecutor(http);server.start();
    }
    void close(){live=false;if(server!=null)server.stop(0);heartbeat.shutdownNow();http.shutdownNow();try{session.connectStop(false,false);}catch(Exception ignored){}}
    public static void main(String[] args){SerializationProbe.install();BoundedJavaSerializationManager.install();ObserverBridge bridge=new ObserverBridge();Runtime.getRuntime().addShutdownHook(new Thread(bridge::close));try{bridge.start();}catch(Exception failure){System.err.println("Owned native public watcher failed to start.");System.exit(1);}}
}
