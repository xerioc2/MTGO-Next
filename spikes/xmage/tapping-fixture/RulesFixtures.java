import mage.cards.decks.*;
import mage.view.*;
import java.util.*;

/** QA-only classpath overlay. Not packaged. Native deck/custom-hand setup; no battlefield or rules mutation. */
final class RulesFixtures {
 static boolean enabled(String name){return name.equals("m27-payment");}
 static List<String> cards(String name,boolean opponent){return opponent?List.of("Island"):List.of("Plains","Raging Goblin","Serra Angel","Icy Manipulator","Bonesplitter","Holy Strength","Mox Pearl","Mox Ruby","Mox Sapphire","Twiddle");}
 static int handSize(String name){return 38;}
 static DeckCardLists deck(String name,boolean opponent){var deck=new DeckCardLists();deck.setName("External tapping regression");for(String card:cards(name,opponent)){var printing=MatchLane.find(card,"mock","");deck.getCards().add(new DeckCardInfo(card,printing.getCardNumber(),printing.getSetCode(),opponent?60:4));}return deck;}
 static UUID opponentSelection(String name,GameView view,String method,GameClientMessage message){return null;}
}
