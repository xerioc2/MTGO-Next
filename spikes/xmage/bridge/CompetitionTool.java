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
 static Map<String,List<String>> legality()throws Exception{
  var policies=new LinkedHashMap<String,List<String>>();for(String format:ConstructedFormats.NAMES){if(format.equals("Commander"))continue;var validator=(Constructed)Class.forName("mage.deck."+format).getConstructor().newInstance();policies.put(format,validator.getSetCodes().stream().sorted().toList());}return policies;
 }
 static Map<String,Object> validate(String format,JsonArray entries)throws Exception{
   if(!ConstructedFormats.NAMES.contains(format)||format.equals("Commander"))throw new IllegalArgumentException("Choose an installed two-player constructed league format");
   try{var deck=Deck.load(MatchLane.resolve(entries,format));
    var validator=(DeckValidator)Class.forName("mage.deck."+format).getConstructor().newInstance();boolean valid=validator.validate(deck);
    String error=validator.getErrorsListInfo().replaceAll("<[^>]*>","");return Map.of("valid",valid,"error",valid?"":error.substring(0,Math.min(2000,error.length())));
   }catch(IllegalArgumentException invalid){String error=invalid.getMessage();return Map.of("valid",false,"error",error==null?"XMage rejected this card or printing.":error.substring(0,Math.min(2000,error.length())));}
 }
 static Map<String,Object> swiss(JsonObject input)throws Exception{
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
   return Map.of("pairs",paired.getPairings().stream().map(p->List.of(identifiers.get(p.getPlayer1()),identifiers.get(p.getPlayer2()))).toList(),"byes",paired.getPlayerByes().stream().map(identifiers::get).toList(),"implementation","XMage SwissPairingMinimalWeightMatching");
 }
 public static void main(String[] args)throws Exception{
  var input=JsonParser.parseString(new java.io.BufferedReader(new java.io.InputStreamReader(System.in,java.nio.charset.StandardCharsets.UTF_8)).readLine()).getAsJsonObject();
  Object result;
  if(input.get("operation").getAsString().equals("validate")){
   result=validate(input.get("format").getAsString(),input.getAsJsonArray("entries"));
  }else if(input.get("operation").getAsString().equals("legality")){
   result=legality();
  }else if(input.get("operation").getAsString().equals("swiss")){
   result=swiss(input);
  }else throw new IllegalArgumentException("Unknown helper operation");
  System.out.println("MTGONEXT_COMPETITION "+JSON.toJson(result));
 }
}
