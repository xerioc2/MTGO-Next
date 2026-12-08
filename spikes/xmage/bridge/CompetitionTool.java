import com.google.gson.*;
import mage.cards.decks.*;
import mage.constants.RangeOfInfluence;
import mage.game.tournament.*;
import mage.game.tournament.pairing.SwissPairingMinimalWeightMatching;
import mage.players.PlayerType;
import java.util.*;

/** Stateless private coordinator helpers. Native validation/pairing only; never plays or simulates a game. */
public final class CompetitionTool {
 static final Gson JSON=new Gson();
 public static void main(String[] args)throws Exception{
  var input=JsonParser.parseString(new java.io.BufferedReader(new java.io.InputStreamReader(System.in,java.nio.charset.StandardCharsets.UTF_8)).readLine()).getAsJsonObject();
  Object result;
  if(input.get("operation").getAsString().equals("validate")){
   if(!input.get("format").getAsString().equals("Modern"))throw new IllegalArgumentException("Only Modern community events are verified");
   try{var deck=Deck.load(MatchLane.resolve(input.getAsJsonArray("entries"),"Modern"));
    var validator=(DeckValidator)Class.forName("mage.deck.Modern").getConstructor().newInstance();boolean valid=validator.validate(deck);
    String error=validator.getErrorsListInfo().replaceAll("<[^>]*>","");result=Map.of("valid",valid,"error",valid?"":error.substring(0,Math.min(2000,error.length())));
   }catch(IllegalArgumentException invalid){String error=invalid.getMessage();result=Map.of("valid",false,"error",error==null?"XMage rejected this card or printing.":error.substring(0,Math.min(2000,error.length())));}
  }else if(input.get("operation").getAsString().equals("swiss")){
   var players=new LinkedHashMap<String,TournamentPlayer>();var identifiers=new IdentityHashMap<TournamentPlayer,String>();
   for(var row:input.getAsJsonArray("players")){var p=row.getAsJsonObject();String id=UUID.fromString(p.get("id").getAsString()).toString();
    var human=(mage.players.Player)Class.forName("mage.player.human.HumanPlayer").getConstructor(String.class,RangeOfInfluence.class,int.class).newInstance(id,RangeOfInfluence.ALL,0);
    var player=new TournamentPlayer(human,PlayerType.HUMAN);player.setPoints(p.get("points").getAsInt());if(players.put(id,player)!=null)throw new IllegalArgumentException("Duplicate entry");identifiers.put(player,id);
   }
   if(players.size()<2||players.size()>8)throw new IllegalArgumentException("Pair 2–8 active entries");
   var rounds=new ArrayList<Round>();
   for(var row:input.getAsJsonArray("history")){var r=new Round(rounds.size()+1,null);for(var pair:row.getAsJsonObject().getAsJsonArray("pairs")){var a=pair.getAsJsonArray();var first=players.get(a.get(0).getAsString());var second=players.get(a.get(1).getAsString());if(first!=null&&second!=null)r.addPairing(new TournamentPairing(first,second));}
    for(var bye:row.getAsJsonObject().getAsJsonArray("byes")){var p=players.get(bye.getAsString());if(p!=null)r.getPlayerByes().add(p);}rounds.add(r);
   }
   var paired=new SwissPairingMinimalWeightMatching(new ArrayList<>(players.values()),rounds,input.get("lastRound").getAsBoolean()).getRoundPairings();
   result=Map.of("pairs",paired.getPairings().stream().map(p->List.of(identifiers.get(p.getPlayer1()),identifiers.get(p.getPlayer2()))).toList(),"byes",paired.getPlayerByes().stream().map(identifiers::get).toList(),"implementation","XMage SwissPairingMinimalWeightMatching");
  }else throw new IllegalArgumentException("Unknown helper operation");
  System.out.println("MTGONEXT_COMPETITION "+JSON.toJson(result));
 }
}
