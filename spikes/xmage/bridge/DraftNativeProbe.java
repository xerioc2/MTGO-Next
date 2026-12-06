import mage.interfaces.*;
import mage.interfaces.callback.ClientCallback;
import mage.remote.*;
import mage.utils.MageVersion;
import mage.view.*;
import mage.cards.decks.*;
import mage.game.tournament.*;
import mage.game.draft.DraftOptions;
import mage.players.PlayerType;
import java.util.*;
import java.util.concurrent.*;

/** External connection QA only. All packs, AI picks and progression come from the native server. */
public final class DraftNativeProbe implements MageClient {
 final SessionImpl session=new SessionImpl(this);final ExecutorService calls=Executors.newSingleThreadExecutor();
 final CountDownLatch constructed=new CountDownLatch(1);final Set<String> offered=ConcurrentHashMap.newKeySet();final Map<String,Integer> callbacks=new ConcurrentHashMap<>();
 volatile UUID table,event,player,draft;volatile DeckView pool;volatile String error;volatile int picks;
 public MageVersion getVersion(){return new MageVersion(MageClient.class);}public void connected(String s){}public void disconnected(boolean a,boolean b){}public void showMessage(String s){}public void showError(String s){}public void onNewConnection(){}
 public void onCallback(ClientCallback callback){try{
  callback.decompressData();String method=callback.getMethod().name();Object data=callback.getData();callbacks.merge(method,1,Integer::sum);
  if(method.equals("START_TOURNAMENT")&&data instanceof TableClientMessage m&&Objects.equals(table,m.getCurrentTableId())){event=callback.getObjectId();player=m.getPlayerId();calls.execute(()->session.joinTournament(event));}
  if(method.equals("START_DRAFT")&&data instanceof TableClientMessage m&&Objects.equals(table,m.getCurrentTableId())&&Objects.equals(player,m.getPlayerId())){draft=callback.getObjectId();calls.execute(()->session.joinDraft(draft));}
  if(Set.of("DRAFT_INIT","DRAFT_PICK").contains(method)&&Objects.equals(draft,callback.getObjectId())&&data instanceof DraftClientMessage m&&m.getDraftPickView()!=null&&m.getDraftPickView().isPicking()){
   var header=m.getDraftView();var pack=m.getDraftPickView().getBooster();String key=header.getBoosterNum()+":"+header.getCardNum();if(pack.isEmpty()||!offered.add(key))return;UUID id=pack.keySet().iterator().next();
   calls.execute(()->{try{session.setBoosterLoaded(draft);/* SDK wraps a void call and always returns false. */var result=session.sendCardPick(draft,id,Set.of());if(result==null||!result.getPicks().containsKey(id))throw new AssertionError("Native offered pick was not acknowledged");picks++;}catch(Throwable ex){error=ex.toString();constructed.countDown();}});
  }
  if(method.equals("CONSTRUCT")&&data instanceof TableClientMessage m&&Objects.equals(table,m.getCurrentTableId())){pool=m.getDeck();constructed.countDown();}
 }catch(Throwable ex){error=ex.toString();constructed.countDown();}}
 public static void main(String[] args)throws Exception{
  SerializationProbe.install();BoundedJavaSerializationManager.install();org.apache.log4j.Logger.getLogger(SessionImpl.class).setLevel(org.apache.log4j.Level.OFF);
  var probe=new DraftNativeProbe();UUID room=null;int players=args.length>0?Integer.parseInt(args[0]):8;String cube=args.length>1?args[1]:null;
  try{
   String name="draft_"+UUID.randomUUID().toString().substring(0,6);var c=new Connection("&numberOfCallRetries=1&timeout=5000");c.setHost("127.0.0.1");c.setPort(17181);c.setProxyType(Connection.ProxyType.NONE);c.setUsername(name);c.setPassword("");
   if(!probe.session.connectStart(c))throw new AssertionError("Local engine connection failed");RemotingPolicy.singleAttempt(probe.session);room=probe.session.getMainRoomId();
   var options=new TournamentOptions("Native draft connection probe","Two Player Duel",false);options.setPassword("");options.setWatchingAllowed(false);options.setTournamentType(cube==null?"Booster Draft Swiss":"Booster Draft Swiss (Cube)");options.setNumberRounds(players==8?3:2);
   for(int i=0;i<players;i++)options.getPlayerTypes().add(i==0?PlayerType.HUMAN:PlayerType.COMPUTER_MAD);options.getMatchOptions().setDeckType("Limited");options.getMatchOptions().setLimited(true);options.getMatchOptions().setWinsNeeded(2);
   var limited=new DraftOptions();limited.setTiming(DraftOptions.TimingOption.BEGINNER);limited.setNumberBoosters(3);limited.setConstructionTime(0);if(cube==null)for(int i=0;i<3;i++)limited.getSetCodes().add("M10");else limited.setDraftCubeName(cube);options.setLimitedOptions(limited);
   var table=probe.session.createTournamentTable(room,options);if(table==null)throw new AssertionError("Native draft table failed");probe.table=table.getTableId();
   for(int i=0;i<players;i++)if(!probe.session.joinTournamentTable(room,probe.table,i==0?name:"Draft computer "+i,i==0?PlayerType.HUMAN:PlayerType.COMPUTER_MAD,1,new DeckCardLists(),""))throw new AssertionError("Native seat join failed");
   if(!probe.session.startTournament(room,probe.table))throw new AssertionError("Native draft start failed");
   if(!probe.constructed.await(150,TimeUnit.SECONDS))throw new AssertionError("No native draft-to-construction transition: "+probe.callbacks);if(probe.error!=null)throw new AssertionError(probe.error);
   int pool=probe.pool.getCards().size()+probe.pool.getSideboard().size();if(pool!=45||probe.picks!=45)throw new AssertionError("Expected 45 explicitly acknowledged native picks, got "+probe.picks+" / "+pool);
   System.out.println(new com.google.gson.Gson().toJson(Map.of("nativeDraftComplete",true,"eventComplete",false,"players",players,"cube",Objects.toString(cube,"M10"),"explicitHumanPicks",probe.picks,"ownedPool",pool,"callbacks",probe.callbacks)));
  }finally{if(room!=null&&probe.table!=null)probe.session.removeTable(room,probe.table);probe.calls.shutdownNow();probe.session.connectStop(false,false);}
 }
}
