import com.google.gson.*;
import mage.cards.*;
import mage.cards.decks.*;
import mage.view.*;
import java.util.*;

/** Match metadata and authorized deck projection. All match outcomes come from native views. */
final class MatchLane {
    UUID tableId, roomId;
    long revision;
    String status="idle",error,result,lastGameResult,deckId,startCommandId,opponentKind="practice";
    long deckRevision;
    boolean supportsModern;
    List<String> formats=List.of();
    String format="Modern";
    int playerCount=2;
    String gameType="Two Player Duel";
    boolean controlPending;
    List<String> opponents=List.of("practice");
    final List<String> gameIds=new ArrayList<>();
    final List<Object> games=new ArrayList<>();
    List<Object> scores=List.of();
    final Map<String,SideRow> sideRows=new LinkedHashMap<>();
    DeckCardLists deck;
    record SideRow(String id,String name,String set,String number,int main,int side){}
    boolean canStart(){return Set.of("idle","finished","failed","terminated").contains(status);}
    void state(String next){if(!status.equals(next)){status=next;revision++;}}
    Map<String,Object> projection(String session,GameView view){
        var scores=new ArrayList<>();if(view!=null)for(var p:view.getPlayers())scores.add(map("playerId",p.getPlayerId(),"name",p.getName(),"wins",p.getWins()));
        return map("enabled",true,"sessionId",session,"revision",revision,"status",status,"formats",formats.isEmpty()&&supportsModern?List.of("Modern"):formats,"format",format,"playerCount",playerCount,"gameType",gameType,"opponents",opponents,"startCommandId",startCommandId,"controlPending",controlPending,
            "tableId",tableId,"gameNumber",gameIds.size(),"gameIds",new ArrayList<>(gameIds),"result",result,"lastGameResult",lastGameResult,"deckId",deckId,"deckRevision",deckRevision,
            "error",error,"scores",this.scores.isEmpty()?scores:this.scores,"games",new ArrayList<>(games),"sideboard",status.equals("sideboarding")?sideRows.values().stream().map(r->map("id",r.id,"name",r.name,"set",r.set,"number",r.number,"main",r.main,"side",r.side)).toList():List.of());
    }
    void reset(){tableId=null;gameIds.clear();games.clear();scores=List.of();sideRows.clear();result=null;lastGameResult=null;error=null;controlPending=false;state("starting");}
    static DeckCardLists resolve(JsonArray entries){
        return resolve(entries,null);
    }
    static DeckCardLists resolve(JsonArray entries,String format){
        if(entries.size()==0||entries.size()>512)throw new IllegalArgumentException("Deck needs 1–512 printing entries");
        var deck=new DeckCardLists();deck.setName("MTGO Next saved deck");int total=0,commanders=0,special=0;boolean commanderFormat="Commander".equals(format),ambiguousCommander=false;
        for(var entry:entries){
            var e=entry.getAsJsonObject();var fields=new HashSet<>(Set.of("name","set","number","quantity","sideboard"));if(e.has("role"))fields.add("role");if(!e.keySet().equals(fields))throw new IllegalArgumentException("Invalid deck fields");
            String name=e.get("name").getAsString(),set=e.get("set").getAsString(),number=e.get("number").getAsString();
            int qty=e.get("quantity").getAsBigDecimal().intValueExact();if(qty<1||qty>1000||name.length()>200)throw new IllegalArgumentException("Invalid card quantity or name");total+=qty;
            var printing=find(name,set,number);var row=new DeckCardInfo(name,printing.getCardNumber(),printing.getSetCode(),qty);
            String role=e.has("role")&&!e.get("role").isJsonNull()?e.get("role").getAsString():e.get("sideboard").getAsBoolean()?"sideboard":"main";
            if(!Set.of("main","sideboard","commander","background","companion").contains(role)||e.get("sideboard").getAsBoolean()!=role.equals("sideboard"))throw new IllegalArgumentException("Invalid deck region");
            if(format!=null){
                if(Set.of("commander","background").contains(role)){if(!commanderFormat)throw new IllegalArgumentException("Commander roles require the Commander workflow");commanders+=qty;}
                if(commanderFormat&&role.equals("sideboard"))throw new IllegalArgumentException("Assign explicit Commander, Background or Companion roles; ordinary sideboard entries are not interpreted as commanders");
                if(!role.equals("main")&&!role.equals("sideboard"))special+=qty;
                if(Set.of("companion","commander","background").contains(role)){
                    var expansion=Sets.findSet(printing.getSetCode());var info=expansion.getSetCardInfo().stream().filter(c->c.getCardNumber().equals(printing.getCardNumber())).findFirst().orElseThrow();
                    var card=CardImpl.createCard(info.getCardClass(),new CardSetInfo(info.getName(),expansion.getCode(),info.getCardNumber(),info.getRarity()));
                    boolean nativeCompanion=card.getAbilities().stream().anyMatch(mage.abilities.keyword.CompanionAbility.class::isInstance);
                    if(role.equals("background")&&!card.hasSubTypeForDeckbuilding(mage.constants.SubType.BACKGROUND))throw new IllegalArgumentException("The native card is not a Background: "+name);
                    if(role.equals("companion")&&!nativeCompanion)throw new IllegalArgumentException("The native card has no Companion ability: "+name);
                    if(!role.equals("companion")&&nativeCompanion)ambiguousCommander=true;
                }
            }
            (role.equals("main")?deck.getCards():deck.getSideboard()).add(row);
        }
        if(commanderFormat&&commanders==0)throw new IllegalArgumentException("Select explicit commander roles before starting Commander; the engine validates eligibility and legal pairs");
        if(commanderFormat&&special>1&&ambiguousCommander)throw new IllegalArgumentException("This pinned native deck contract treats a Companion-ability card as the companion when multiple special-role cards are submitted. That requested commander combination cannot be represented safely.");
        if(total>1000)throw new IllegalArgumentException("This client supports up to 1000 cards per submitted deck");return deck;
    }
    static DeckCardInfo find(String name,String set,String number){
        if(!set.isBlank()&&!set.equals("mock")){
            var expansion=Sets.findSet(set.toUpperCase(Locale.ROOT));
            if(expansion==null)throw new IllegalArgumentException("XMage does not implement set "+set);
            var info=expansion.getSetCardInfo().stream().filter(c->c.getName().equals(name)&&c.getCardNumber().equals(number)).findFirst().orElseThrow(()->new IllegalArgumentException("XMage printing not found: "+name+" ("+set+") "+number));
            return new DeckCardInfo(info.getName(),info.getCardNumber(),expansion.getCode(),1);
        }
        for(var expansion:List.of(mage.sets.Magic2010.getInstance(),mage.sets.TenthEdition.getInstance()))for(var c:expansion.getSetCardInfo())if(c.getName().equals(name))return new DeckCardInfo(name,c.getCardNumber(),expansion.getCode(),1);
        for(var expansion:Sets.getInstance().values().stream().sorted(Comparator.comparing(ExpansionSet::getCode)).toList())for(var c:expansion.getSetCardInfo())if(c.getName().equals(name))return new DeckCardInfo(name,c.getCardNumber(),expansion.getCode(),1);
        throw new IllegalArgumentException("Card is not implemented in XMage: "+name);
    }
    void sideboard(DeckView view){
        sideRows.clear();Map<String,int[]> counts=new LinkedHashMap<>();
        for(var zone:List.of(view.getCards(),view.getSideboard()))for(var c:zone.values()){
            String key=c.getExpansionSetCode()+"|"+c.getCardNumber();var n=counts.computeIfAbsent(key,k->new int[2]);n[zone==view.getCards()?0:1]++;
        }
        int index=0;for(var e:counts.entrySet()){
            var parts=e.getKey().split("\\|",2);var expansion=Sets.findSet(parts[0]);
            var info=expansion.getSetCardInfo().stream().filter(c->c.getCardNumber().equals(parts[1])).findFirst().orElseThrow();
            String id="sb"+(index++);sideRows.put(id,new SideRow(id,info.getName(),parts[0],parts[1],e.getValue()[0],e.getValue()[1]));
        }state("sideboarding");
    }
    DeckCardLists sideboardAnswer(JsonArray answers){
        if(answers.size()!=sideRows.size())throw new IllegalArgumentException("Every sideboard row is required");
        var next=new DeckCardLists();next.setName(deck.getName());var seen=new HashSet<String>();
        for(var answer:answers){
            String[] parts=answer.getAsString().split(":",-1);if(parts.length!=2||!parts[1].matches("0|[1-9][0-9]{0,2}"))throw new IllegalArgumentException("Invalid sideboard amount");
            var row=sideRows.get(parts[0]);if(row==null||!seen.add(parts[0]))throw new IllegalArgumentException("Invalid sideboard row");int main=Integer.parseInt(parts[1]),side=row.main+row.side-main;
            if(side<0)throw new IllegalArgumentException("Cards cannot be added to the match pool");
            if(main>0)next.getCards().add(new DeckCardInfo(row.name,row.number,row.set,main));if(side>0)next.getSideboard().add(new DeckCardInfo(row.name,row.number,row.set,side));
        }return next;
    }
    static Map<String,Object> map(Object... pairs){Map<String,Object> m=new LinkedHashMap<>();for(int i=0;i<pairs.length;i+=2)m.put((String)pairs[i],pairs[i+1]);return m;}
}
