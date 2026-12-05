import mage.interfaces.*;
import mage.interfaces.callback.ClientCallback;
import mage.remote.*;
import mage.utils.MageVersion;
import mage.view.*;
import mage.cards.decks.*;
import mage.game.tournament.*;
import mage.players.PlayerType;
import java.util.*;
import java.util.concurrent.*;

/** External QA only. Does not run inside Player Mode or publish another seat's private pool. */
public final class SealedNativeProbe implements MageClient {
    final SessionImpl session=new SessionImpl(this);
    final ExecutorService commands=Executors.newSingleThreadExecutor();
    final CountDownLatch construction=new CountDownLatch(1),game=new CountDownLatch(1);
    final Map<String,Integer> callbacks=new ConcurrentHashMap<>();
    volatile UUID table,tournament,player,gameId;
    volatile DeckView pool;
    public MageVersion getVersion(){return new MageVersion(MageClient.class);}
    public void connected(String s){}public void disconnected(boolean a,boolean b){}
    public void showMessage(String s){}public void showError(String s){}public void onNewConnection(){}
    public void onCallback(ClientCallback callback){
        callback.decompressData();String method=callback.getMethod().name();Object data=callback.getData();callbacks.merge(method,1,Integer::sum);
        if(method.equals("START_TOURNAMENT")&&data instanceof TableClientMessage m&&Objects.equals(table,m.getCurrentTableId())){tournament=callback.getObjectId();player=m.getPlayerId();commands.execute(()->session.joinTournament(tournament));}
        if(method.equals("CONSTRUCT")&&data instanceof TableClientMessage m&&Objects.equals(table,m.getCurrentTableId())){pool=m.getDeck();construction.countDown();}
        if(method.equals("START_GAME")&&data instanceof TableClientMessage m&&Objects.equals(table,m.getParentTableId())&&Objects.equals(player,m.getPlayerId())){gameId=m.getGameId();commands.execute(()->session.joinGame(gameId));game.countDown();}
    }
    static DeckCardInfo printing(SimpleCardView card){var set=mage.cards.Sets.findSet(card.getExpansionSetCode());var info=set.getSetCardInfo().stream().filter(c->c.getCardNumber().equals(card.getCardNumber())).findFirst().orElseThrow();return new DeckCardInfo(info.getName(),card.getCardNumber(),card.getExpansionSetCode(),1);}
    public static void main(String[] args)throws Exception{
        SerializationProbe.install();BoundedJavaSerializationManager.install();org.apache.log4j.Logger.getLogger(SessionImpl.class).setLevel(org.apache.log4j.Level.OFF);
        var probe=new SealedNativeProbe();UUID room=null;var result=new LinkedHashMap<String,Object>();result.put("completedEvent",false);
        try{
            var c=new Connection("&numberOfCallRetries=1&timeout=5000");c.setHost("127.0.0.1");c.setPort(17181);c.setProxyType(Connection.ProxyType.NONE);String name="sealed_"+UUID.randomUUID().toString().substring(0,6);c.setUsername(name);c.setPassword("");
            if(!probe.session.connectStart(c))throw new AssertionError("Owned native connection failed");RemotingPolicy.singleAttempt(probe.session);room=probe.session.getMainRoomId();
            var options=new TournamentOptions("MTGO Next native Sealed probe","Two Player Duel",false);options.setTournamentType("Sealed Swiss");options.setNumberRounds(1);options.setWatchingAllowed(false);options.setPassword("");
            options.getPlayerTypes().add(PlayerType.HUMAN);options.getPlayerTypes().add(PlayerType.COMPUTER_MAD);
            options.getMatchOptions().setDeckType("Limited");options.getMatchOptions().setLimited(true);options.getMatchOptions().setWinsNeeded(2);
            var limited=new LimitedOptions();limited.setConstructionTime(args.length==0?0:Integer.parseInt(args[0]));limited.setNumberBoosters(6);for(int i=0;i<6;i++)limited.getSetCodes().add("M10");options.setLimitedOptions(limited);
            var table=probe.session.createTournamentTable(room,options);if(table==null)throw new AssertionError("Native event creation failed");probe.table=table.getTableId();
            if(!probe.session.joinTournamentTable(room,probe.table,name,PlayerType.HUMAN,1,new DeckCardLists(),""))throw new AssertionError("Human tournament join failed");
            if(!probe.session.joinTournamentTable(room,probe.table,"Native sealed computer",PlayerType.COMPUTER_MAD,1,new DeckCardLists(),""))throw new AssertionError("Computer tournament join failed");
            if(!probe.session.startTournament(room,probe.table))throw new AssertionError("Native event start failed");
            if(!probe.construction.await(20,TimeUnit.SECONDS))throw new AssertionError("No native construction pool: "+probe.callbacks);
            var cards=new ArrayList<>(probe.pool.getCards().values());cards.addAll(probe.pool.getSideboard().values());result.put("poolCards",cards.size());result.put("poolUniqueIds",cards.stream().map(SimpleCardView::getId).distinct().count());
            result.put("nativeEntrants",probe.session.getTournament(probe.tournament).getPlayers().stream().map(p->Map.of("name",p.getName(),"state",p.getState())).toList());
            boolean rejected=!probe.session.submitDeck(probe.table,new DeckCardLists());if(!rejected)throw new AssertionError("Native empty Limited deck accepted");result.put("invalidDeckRejected",true);
            var deck=new DeckCardLists();for(int i=0;i<cards.size();i++)(i<23?deck.getCards():deck.getSideboard()).add(printing(cards.get(i)));
            var land=MatchLane.find("Mountain","M10","243");deck.getCards().add(new DeckCardInfo(land.getCardName(),land.getCardNumber(),land.getSetCode(),17));
            if(!probe.session.submitDeck(probe.table,deck))throw new AssertionError("Native generated-pool deck rejected");result.put("validDeckAccepted",true);
            if(!probe.game.await(30,TimeUnit.SECONDS))throw new AssertionError("No actual tournament submatch: "+probe.callbacks);result.put("nativeSubmatchStarted",true);result.put("callbacks",probe.callbacks);
            System.out.println(new com.google.gson.Gson().toJson(result));
        }finally{if(probe.tournament!=null)probe.session.quitTournament(probe.tournament);if(room!=null&&probe.table!=null)probe.session.removeTable(room,probe.table);probe.commands.shutdownNow();probe.session.connectStop(false,false);}
    }
}
