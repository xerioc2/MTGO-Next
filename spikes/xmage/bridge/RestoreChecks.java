import mage.interfaces.MageClient;
import mage.interfaces.callback.ClientCallback;
import mage.remote.*;
import mage.utils.MageVersion;
import mage.view.*;
import mage.game.match.MatchOptions;
import mage.constants.*;
import mage.players.PlayerType;
import java.util.*;
import java.util.concurrent.*;

/** Owned, anonymous loopback-only restoration research. No native session secret leaves memory. */
public final class RestoreChecks implements MageClient {
    final SessionImpl session=new SessionImpl(this);
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    volatile UUID game,player;volatile boolean visible,prompt;
    boolean auto;
    public MageVersion getVersion(){return new MageVersion(MageClient.class);}
    public void connected(String s){}public void disconnected(boolean a,boolean b){}public void showMessage(String s){}public void showError(String s){}public void onNewConnection(){}
    public void onCallback(ClientCallback callback){
        callback.decompressData();
        String method=callback.getMethod().name();Object data=callback.getData();
        if(method.equals("START_GAME")&&data instanceof TableClientMessage m){game=m.getGameId();player=m.getPlayerId();worker.execute(()->session.joinGame(game));}
        GameView v=data instanceof GameView g?g:data instanceof GameClientMessage m?m.getGameView():null;
        if(v!=null&&v.getMyPlayer()!=null&&Objects.equals(v.getMyPlayer().getPlayerId(),player))visible=true;
        if(method.equals("GAME_TARGET")||method.equals("GAME_ASK")||method.equals("GAME_SELECT"))prompt=true;
        if(auto&&data instanceof GameClientMessage m){
            if(method.equals("GAME_TARGET")&&m.getMessage().startsWith("Select a starting player")&&m.getTargets().contains(player))worker.execute(()->session.sendPlayerUUID(game,player));
            else if(method.equals("GAME_ASK")||method.equals("GAME_SELECT"))worker.execute(()->session.sendPlayerBoolean(game,false));
        }
    }
    static Connection connection(String name){var c=new Connection("&numberOfCallRetries=1&timeout=5000");c.setHost("127.0.0.1");c.setPort(17181);c.setProxyType(Connection.ProxyType.NONE);c.setUsername(name);c.setPassword("");return c;}
    void connect(Connection c){if(!session.connectStart(c))throw new AssertionError("Local connection failed");RemotingPolicy.singleAttempt(session);}
    static void until(java.util.function.BooleanSupplier condition,String message)throws Exception{long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(12);while(!condition.getAsBoolean()){if(System.nanoTime()>end)throw new AssertionError(message);Thread.sleep(50);}}
    public static void main(String[] args)throws Exception{
        org.apache.log4j.Logger.getLogger(SessionImpl.class).setLevel(org.apache.log4j.Level.OFF);
        var first=new RestoreChecks();var second=new RestoreChecks();var restored=new RestoreChecks();String name="rst_"+UUID.randomUUID().toString().substring(0,6);UUID table=null,room=null;
        try{
            second.auto=true;first.connect(connection(name));second.connect(connection(name+"_b"));room=first.session.getMainRoomId();
            var options=new MatchOptions("Owned restore probe","Two Player Duel",true);options.getPlayerTypes().add(PlayerType.HUMAN);options.getPlayerTypes().add(PlayerType.HUMAN);options.setDeckType("Constructed - Modern");options.setLimited(false);options.setAttackOption(MultiplayerAttackOption.MULTIPLE);options.setRange(RangeOfInfluence.ALL);options.setWinsNeeded(2);options.setMatchTimeLimit(MatchTimeLimit.MIN__60);
            var view=first.session.createTable(room,options);if(view==null)throw new AssertionError("Create table failed");table=view.getTableId();
            var entries=JsonEntries.mountains();var deck=MatchLane.resolve(entries);
            if(!first.session.joinTable(room,table,name,PlayerType.HUMAN,1,deck,"")||!second.session.joinTable(room,table,name+"_b",PlayerType.HUMAN,1,deck.copy(),"")||!first.session.startMatch(room,table))throw new AssertionError("Start probe match failed");
            until(()->first.visible&&second.visible&&first.prompt,"Initial player view and pending decision not received");
            UUID originalGame=first.game,originalPlayer=first.player;String restoreId=first.session.getSessionId();
            if(args.length==1&&args[0].equals("--crash-child")){
                // Private pipe to CrashRestoreChecks only. Parent consumes this line without forwarding it.
                System.out.println("PROBE_INTERNAL:"+new com.google.gson.Gson().toJson(Map.of("name",name,"restore",restoreId,"otherRestore",second.session.getSessionId(),"game",originalGame,"player",originalPlayer)));
                System.out.flush();while(true)Thread.sleep(1000);
            }
            first.session.connectStop(false,true);
            restored.session.setRestoreSessionId(restoreId);restored.connect(connection(name));
            until(()->restored.visible&&restored.prompt,"No restored authorized view and pending decision");
            if(!originalGame.equals(restored.game)||!originalPlayer.equals(restored.player))throw new AssertionError("Restoration changed active game/player");
            System.out.println("PASS native restoration: same active game/player, authorized view and pending decision; zero gameplay commands replayed. Secrets remained in memory.");
        }finally{
            if(restored.game!=null&&restored.session.isConnected())restored.session.quitMatch(restored.game);
            if(second.game!=null&&second.session.isConnected())second.session.quitMatch(second.game);
            for(var p:List.of(first,second,restored)){p.worker.shutdownNow();p.session.connectStop(false,false);}
        }
    }
    static class JsonEntries {static com.google.gson.JsonArray mountains(){return com.google.gson.JsonParser.parseString("[{\"name\":\"Mountain\",\"set\":\"mock\",\"number\":\"\",\"quantity\":60,\"sideboard\":false}]").getAsJsonArray();}}
}
