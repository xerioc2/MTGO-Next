import mage.cards.decks.*;
import mage.view.*;
import java.util.*;

/** External review deck/custom-hand overlay. Never packaged; no battlefield/state mutation. */
final class RulesFixtures {
 static boolean enabled(String name){return name.equals("m27-payment");}
 static List<String> cards(String name,boolean opponent){return opponent?List.of("Island"):List.of("Plains","Mox Pearl","Mox Ruby","Sol Ring","Arcbound Worker","Bonesplitter","Holy Strength","Icy Manipulator");}
 static int handSize(String name){return 30;}
 static DeckCardLists deck(String name,boolean opponent){var deck=new DeckCardLists();deck.setName("External visual-review witnesses");for(String card:cards(name,opponent)){var printing=MatchLane.find(card,"mock","");deck.getCards().add(new DeckCardInfo(card,printing.getCardNumber(),printing.getSetCode(),opponent?60:4));}return deck;}
 static UUID opponentSelection(String name,GameView view,String method,GameClientMessage message){return null;}
}
