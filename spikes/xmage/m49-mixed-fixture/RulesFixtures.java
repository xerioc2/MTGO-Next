import mage.cards.decks.*;import mage.view.*;import java.util.*;
/** External deck and native custom-hand options only. Never in a portable runtime. */
final class RulesFixtures {
 static final LinkedHashMap<String,Integer> DECK=new LinkedHashMap<>();
 static {DECK.put("Plains",12);DECK.put("Forest",7);DECK.put("Island",2);
  for(String name:List.of("Mox Pearl","Mox Emerald","Mox Ruby","Mox Sapphire","Mox Jet","Black Lotus","Sol Ring","Mana Vault"))DECK.put(name,1);
  for(String name:List.of("Arcbound Worker","Ornithopter","Memnite","Llanowar Elves","Raise the Alarm","Holy Strength","Bonesplitter","Exploration"))DECK.put(name,2);
  for(String name:List.of("Serra Angel","Raging Goblin","Glorious Anthem","Icy Manipulator","Ajani Goldmane","Invasion of Kamigawa","Howling Mine"))DECK.put(name,1);DECK.put("Lightning Bolt",4);DECK.put("Dark Ritual",4);
 }
 static boolean enabled(String name){return name.equals("m27-payment");}
 static int handSize(String name){return 56;}
 static List<String> cards(String name,boolean opponent){return opponent?List.of("Island"):List.copyOf(DECK.keySet());}
 static DeckCardLists deck(String name,boolean opponent){var deck=new DeckCardLists();deck.setName("M4.9 mixed permanents — external native custom-hand QA");if(opponent){var p=MatchLane.find("Island","mock","");deck.getCards().add(new DeckCardInfo("Island",p.getCardNumber(),p.getSetCode(),60));}else for(var entry:DECK.entrySet()){var p=MatchLane.find(entry.getKey(),"mock","");deck.getCards().add(new DeckCardInfo(entry.getKey(),p.getCardNumber(),p.getSetCode(),entry.getValue()));}return deck;}
 static UUID opponentSelection(String name,GameView view,String method,GameClientMessage message){return null;}
}
