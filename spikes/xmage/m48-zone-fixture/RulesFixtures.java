import mage.cards.decks.*;import mage.view.*;import java.util.*;
/** External native QA deck/custom hand only. Never packaged; no seeded zones or outcomes. */
final class RulesFixtures {
 static boolean enabled(String name){return name.equals("m27-payment");}
 static List<String> cards(String name,boolean opponent){return opponent?List.of("Island"):List.of("Mountain","Mox Ruby","Mox Jet","Sol Ring","Raging Goblin","Lightning Bolt","Raise Dead","Light Up the Stage","Elixir of Immortality");}
 static int handSize(String name){return 49;}
 static DeckCardLists deck(String name,boolean opponent){var d=new DeckCardLists();d.setName("External M4.8 physical-zone witnesses");for(String nameCard:cards(name,opponent)){var p=MatchLane.find(nameCard,"mock","");d.getCards().add(new DeckCardInfo(nameCard,p.getCardNumber(),p.getSetCode(),opponent?60:10));}return d;}
 static UUID opponentSelection(String name,GameView view,String method,GameClientMessage message){return null;}
}
