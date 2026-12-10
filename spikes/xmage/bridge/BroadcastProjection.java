import mage.view.*;
import java.util.*;

/** A private watcher reads only native-consented watchedHands, additionally scoped by its owner. */
final class BroadcastProjection {
    static List<Object> hands(GameView view,Set<UUID> allowed){
        if(allowed.isEmpty())return List.of();
        if(view.isPlayer()||view.getMyPlayer()!=null||allowed.size()>2)throw new IllegalArgumentException("Not a scoped native watcher");
        var result=new ArrayList<Object>();
        for(var player:view.getPlayers())if(allowed.contains(player.getPlayerId())){
            // Native watchedHands keys are native player names. Ambiguity is rejected, never guessed.
            if(view.getPlayers().stream().filter(p->Objects.equals(p.getName(),player.getName())).count()!=1)continue;
            SimpleCardsView hand=view.getWatchedHands().get(player.getName());if(hand==null)continue;
            if(hand.size()>500)throw new IllegalArgumentException("Native hand bound exceeded");
            var cards=new ArrayList<Object>();for(var c:hand.values()){
                // SimpleCardsView supplies exact authorized printing and instance IDs, not full card metadata.
                var card=new LinkedHashMap<>(DraftLane.card(c));Object types=card.get("types");if(types instanceof List<?> list)card.put("types",list.stream().map(t->t.toString().toUpperCase(Locale.ROOT)).toList());card.put("owner",player.getPlayerId().toString());card.put("controller",player.getPlayerId().toString());card.put("zone","hand");card.put("visible",true);card.put("tapped",false);cards.add(card);
            }
            result.add(VisibleCardProjection.map("playerId",player.getPlayerId().toString(),"cards",cards));
        }
        return result;
    }
}
