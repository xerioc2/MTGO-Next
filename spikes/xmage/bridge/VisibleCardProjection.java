import mage.view.*;
import mage.constants.CardType;
import java.util.*;

/** The explicit visible-object whitelist shared by player and public watcher projections. */
final class VisibleCardProjection {
    // CardsView is an insertion-ordered map. Pinned PlayerView preserves Graveyard order;
    // the installed Graveyard.getTopCard walks to its last entry (verified source + bytecode).
    static Map<String,Object> graveyard(CardsView view,String owner){
        CardView top=null;for(CardView c:view.values())top=c;
        return map("owner",owner,"name","graveyard","count",view.size(),"orderKnown",true,
            "topCardId",top!=null&&!top.isFaceDown()&&!top.hideInfo()?top.getId().toString():null);
    }
    static Map<String,Object> card(CardView c,String owner,String zone,boolean tapped){
        // Only explicitly projected fields cross the JSON boundary. Face-down objects never expose identity.
        boolean visible=!c.isFaceDown()&&!c.hideInfo();
        Map<String,Integer> counters=new LinkedHashMap<>();
        if(visible&&c.getCounters()!=null)c.getCounters().forEach(counter->counters.put(counter.getName(),counter.getCount()));
        var colors=new ArrayList<String>();if(visible&&c.getColor()!=null){if(c.getColor().isWhite())colors.add("W");if(c.getColor().isBlue())colors.add("U");if(c.getColor().isBlack())colors.add("B");if(c.getColor().isRed())colors.add("R");if(c.getColor().isGreen())colors.add("G");}
        String printing=visible&&c.getExpansionSetCode()!=null&&!c.getExpansionSetCode().isBlank()&&c.getCardNumber()!=null&&!c.getCardNumber().isBlank()?"xmage:"+c.getExpansionSetCode().toLowerCase(Locale.ROOT)+":"+c.getCardNumber():null;
        return map("id",c.getId().toString(),"name",visible?c.getName():null,"owner",owner,"controller",owner,
            "zone",zone,"visible",visible,"tapped",tapped,"power",visible&&c.getCardTypes().contains(CardType.CREATURE)?c.getPower():null,"toughness",visible&&c.getCardTypes().contains(CardType.CREATURE)?c.getToughness():null,"damage",visible&&c instanceof PermanentView p?p.getDamage():0,
            "attachedTo",visible&&c instanceof PermanentView p&&p.isAttachedTo()?p.getAttachedTo():null,
            "nativeParentId",visible&&!c.isAbility()&&!Objects.equals(c.getParentId(),c.getId())?c.getParentId():null,"attachments",visible&&c instanceof PermanentView p?p.getAttachments():List.of(),"zoneId",null,
            "counters",counters,"manaCost",visible?plain(c.getManaCostStr()):null,"typeLine",visible?plain(c.getTypeText()):null,
            "types",visible?c.getCardTypes().stream().map(Enum::name).toList():List.of(),"rules",visible&&c.getRules()!=null?c.getRules().stream().map(VisibleCardProjection::plain).toList():List.of(),
            "printingId",printing,"colors",colors,"loyalty",visible&&c.getCardTypes().contains(CardType.PLANESWALKER)?c.getLoyalty():null,"defense",visible&&c.getCardTypes().contains(CardType.BATTLE)?c.getDefense():null,"token",visible&&c.isToken(),"transformed",visible&&c.isTransformed(),"flipped",visible&&c instanceof PermanentView p&&p.isFlipped());
    }
    static String plain(String value){return value==null?null:value.replaceAll("(?i)<br\\s*/?>","\n").replaceAll("<[^>]*>","").replace("&nbsp;"," ").replace("&lt;","<").replace("&gt;",">").replace("&amp;","&");}
    static Map<String,Object> map(Object... pairs){var m=new LinkedHashMap<String,Object>();for(int i=0;i<pairs.length;i+=2)m.put((String)pairs[i],pairs[i+1]);return m;}
}
