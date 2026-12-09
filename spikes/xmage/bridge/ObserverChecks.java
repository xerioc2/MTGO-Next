import mage.view.*;
import java.util.*;

/** Adversarial projection test: touching any native private collection fails immediately. */
public final class ObserverChecks {
 static final class Trap extends GameView {
  Trap(){super(null,null,null,null);}
  public CardsView getMyHand(){throw new AssertionError("private hand read");}
  public Map<String,SimpleCardsView> getOpponentHands(){throw new AssertionError("opponent hand read");}
  public Map<String,SimpleCardsView> getWatchedHands(){throw new AssertionError("consented hands read by public projector");}
  public List<LookedAtView> getLookedAt(){throw new AssertionError("private look read");}
  public List<RevealedView> getRevealed(){throw new AssertionError("unverified reveal read");}
  public List<PlayerView> getPlayers(){return List.of();}public List<ExileView> getExile(){return List.of();}public CardsView getStack(){return new CardsView();}public List<CombatGroupView> getCombat(){return List.of();}public UUID getActivePlayerId(){return null;}
 }
 public static void main(String[] args)throws Exception{
  if(!ObserverBridge.username().matches("[a-z0-9_]{3,14}"))throw new AssertionError("Native configured watcher username bounds");
  var field=sun.misc.Unsafe.class.getDeclaredField("theUnsafe");field.setAccessible(true);var unsafe=(sun.misc.Unsafe)field.get(null);var view=(Trap)unsafe.allocateInstance(Trap.class);
  var history=new NativeHistory(true);var game=UUID.randomUUID();history.add(game,view,"Public native message","GAME_UPDATE_AND_INFORM",null);
  var frame=ObserverProjection.frameWithHistory(game,1,view,List.of("Public log"),true,history);var snapshot=(Map<?,?>)frame.get("snapshot");
  if(snapshot.get("engine")!=null||!List.of().equals(snapshot.get("actions"))||!List.of().equals(snapshot.get("cards")))throw new AssertionError("Watcher gained player data");
  if(snapshot.containsKey("decision")||snapshot.containsKey("watchedHands"))throw new AssertionError("Unexpected private watcher field");
  System.out.println("PASS independent public projection never reads native private hands, looked-at collections or choices.");
 }
}
