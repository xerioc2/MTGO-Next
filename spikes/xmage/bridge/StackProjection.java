import mage.view.*;
import java.util.*;

/** Whitelisted player/public stack view. Engine order is top first (SpellStack.peek). */
final class StackProjection {
    static String controller(GameView view,UUID id){
        if(view==null)return "";
        try{
            Object field=GameView.class.getMethod("getStackControllers").invoke(view);
            if(field instanceof Map<?,?> ids&&ids.get(id) instanceof UUID player&&view.getPlayers().stream().anyMatch(p->p.getPlayerId().equals(player)))return player.toString();
        }catch(ReflectiveOperationException missing){/* Older native view: unknown, never infer from a source. */}
        return "";
    }
    static Map<String,Object> item(GameView view,CardView c){
        boolean visible=!c.isFaceDown()&&!c.hideInfo();
        CardView source=visible&&c instanceof StackAbilityView a?a.getSourceCard():null;
        return VisibleCardProjection.map("id",c.getId().toString(),"label",visible?c.getName():"Face-down object",
            "controller",controller(view,c.getId()),"kind",visible&&c.getAbilityType()!=null?c.getAbilityType().name():visible?"SPELL":"HIDDEN",
            "targets",visible&&c.getTargets()!=null?c.getTargets():List.of(),
            "rules",visible&&c.getRules()!=null?c.getRules().stream().map(VisibleCardProjection::plain).toList():List.of(),
            "source",source==null?null:VisibleCardProjection.card(source,"","source",false));
    }
}
