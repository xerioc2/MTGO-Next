import mage.view.*;
import java.util.*;
import java.util.regex.Pattern;

/** Only received native player/public prose. No inferred resolutions or name-based object matching. */
final class NativeHistory {
    static final int LIMIT=2000;
    private final List<Map<String,Object>> entries=new ArrayList<>();
    private long sequence,omitted;
    private final boolean publicOnly;
    NativeHistory(){this(false);}NativeHistory(boolean publicOnly){this.publicOnly=publicOnly;}
    private static final Pattern OBJECT=Pattern.compile("\\bobject_id=['\"]([0-9a-fA-F-]{36})['\"]");
    static List<String> links(String text,GameView view){return links(text,view,false);}
    static List<String> links(String text,GameView view,boolean publicOnly){
        if(view==null)return List.of();var visible=new HashSet<UUID>();
        java.util.function.Consumer<CardView> add=c->{if(!c.isFaceDown()&&!c.hideInfo())visible.add(c.getId());};
        for(PlayerView p:view.getPlayers()){visible.add(p.getPlayerId());p.getBattlefield().values().forEach(add);p.getGraveyard().values().forEach(add);}
        view.getStack().values().forEach(add);if(!publicOnly)view.getMyHand().values().forEach(add);
        var links=new LinkedHashSet<String>();var match=OBJECT.matcher(text);while(match.find())try{UUID id=UUID.fromString(match.group(1));if(visible.contains(id))links.add(id.toString());}catch(IllegalArgumentException invalid){/* Not a native UUID. */}
        return List.copyOf(links);
    }
    synchronized void add(UUID game,GameView view,String text,String method,Date time){
        if(game==null||text==null||text.isBlank())return;
        String plain=VisibleCardProjection.plain(text);if(plain.length()>4000)plain=plain.substring(0,4000);
        // Native GameLog supplies object_id tags; link exact visible IDs, never names or previous zones.
        entries.add(VisibleCardProjection.map("sequence",++sequence,"gameId",game.toString(),"text",plain,
            "kind",Set.of("CHATMESSAGE","GAME_UPDATE_AND_INFORM").contains(method)?"game":"system","turn",view==null?null:view.getTurn(),
            "phase",view==null?null:String.valueOf(view.getStep()),"playerId",null,
            "occurredAt",time==null?null:time.toInstant().toString(),"objectIds",links(text,view,publicOnly)));
        if(entries.size()>LIMIT){entries.remove(0);omitted++;}
    }
    synchronized List<Map<String,Object>> entries(){return List.copyOf(entries);}
    synchronized long omitted(){return omitted;}
}
