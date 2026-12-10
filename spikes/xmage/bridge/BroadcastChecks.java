import mage.view.*;import mage.constants.PlayerAction;import java.util.*;

/** Synthetic hostile views test private collection access; actual consent is a separate engine witness. */
public final class BroadcastChecks {
 static Object allocate(Class<?> type)throws Exception{var f=sun.misc.Unsafe.class.getDeclaredField("theUnsafe");f.setAccessible(true);return ((sun.misc.Unsafe)f.get(null)).allocateInstance(type);}
 static PlayerView player(UUID id,String name)throws Exception{var p=(PlayerView)allocate(PlayerView.class);StackInteractionChecks.field(p,"playerId",id);StackInteractionChecks.field(p,"name",name);return p;}
 static final class View extends GameView {
  List<PlayerView> players;Map<String,SimpleCardsView> hands;
  View(){super(null,null,null,null);}public boolean isPlayer(){return false;}public PlayerView getMyPlayer(){return null;}public List<PlayerView> getPlayers(){return players;}
  public Map<String,SimpleCardsView> getWatchedHands(){return hands;}
  public CardsView getMyHand(){throw new AssertionError("Player hand read by watcher");}public Map<String,SimpleCardsView> getOpponentHands(){throw new AssertionError("Other private collection read");}public List<LookedAtView> getLookedAt(){throw new AssertionError("Looked-at data read");}
 }
 public static void main(String[] args)throws Exception{
  var emptyTrap=(ObserverChecks.Trap)allocate(ObserverChecks.Trap.class);if(!BroadcastProjection.hands(emptyTrap,Set.of()).isEmpty())throw new AssertionError("No-consent private read");
  UUID a=UUID.randomUUID(),b=UUID.randomUUID(),card=UUID.randomUUID();var view=(View)allocate(View.class);view.players=List.of(player(a,"Alice"),player(b,"Bob"));var set=mage.cards.Sets.findSet("M10");var printing=set.getSetCardInfo().stream().filter(p->p.getName().equals("Island")).findFirst().orElseThrow();var hand=new SimpleCardsView();hand.put(card,new SimpleCardView(card,set.getCode(),printing.getCardNumber(),false,true));
  view.hands=new HashMap<>(){@Override public SimpleCardsView get(Object key){if(!Objects.equals(key,"Alice"))throw new AssertionError("Nonconsenting player's hand consulted");return hand;}};
  var rows=BroadcastProjection.hands(view,Set.of(a));if(rows.size()!=1)throw new AssertionError("Scoped hand missing");var row=(Map<?,?>)rows.get(0);var projected=(Map<?,?>)((List<?>)row.get("cards")).get(0);if(!row.get("playerId").equals(a.toString())||!projected.get("id").equals(card.toString())||!projected.get("name").equals("Island")||!projected.get("owner").equals(a.toString()))throw new AssertionError("Native authorized printing/instance mapping changed");
  view.players=List.of(player(a,"Alice"),player(b,"Alice"));if(!BroadcastProjection.hands(view,Set.of(a)).isEmpty())throw new AssertionError("Ambiguous native name mapped to a private hand");
  var request=new UserRequestMessage("Native consent","Explicit watcher request");UUID nativeUser=UUID.randomUUID(),game=UUID.randomUUID();request.setGameId(game);request.setRelatedUser(nativeUser,"owned_watcher");request.setButton1("Accept",PlayerAction.ADD_PERMISSION_TO_SEE_HAND_CARDS);request.setButton2("Reject",null);var requests=new UserRequests();requests.receive(request,game,1);String json=new com.google.gson.Gson().toJson(requests.projection(game,1,true));if(!json.contains("owned_watcher")||!json.contains("handGrantChoiceId")||!json.contains("button:1")||json.contains(nativeUser.toString()))throw new AssertionError("Native request binding leaked user ID or lost supplied grant choice");
  ObserverChecks.main(args);System.out.println("PASS independent scoped native watchedHands, exact authorized printings/IDs, ambiguous-name refusal and native request metadata without user IDs.");
 }
}
