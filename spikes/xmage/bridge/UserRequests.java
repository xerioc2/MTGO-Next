import java.util.*;import mage.constants.PlayerAction;import mage.view.UserRequestMessage;

/** Sideband native consent. It never replaces the current rules-engine decision. */
final class UserRequests {
    static final Set<PlayerAction> ACTIONS=Set.of(PlayerAction.ADD_PERMISSION_TO_SEE_HAND_CARDS,PlayerAction.ADD_PERMISSION_TO_ROLLBACK_TURN,PlayerAction.DENY_PERMISSION_TO_ROLLBACK_TURN);
    record Button(String id,String label,PlayerAction action){}
    static final class Entry {final String id=UUID.randomUUID().toString();final UUID game,user;final int callback;final String title,message,kind,userName;final List<Button> buttons;String status;
        Entry(UserRequestMessage m,int callback){this.game=m.getGameId();this.user=m.getRelatedUserId();this.userName=plain(m.getRelatedUserName(),100);this.callback=callback;title=plain(m.getTitle(),200);message=plain(m.getMessage(),3000);var b=new ArrayList<Button>();
            if(m.getButton1Text()!=null)b.add(new Button("button:1",plain(m.getButton1Text(),200),m.getButton1Action()));if(m.getButton2Text()!=null)b.add(new Button("button:2",plain(m.getButton2Text(),200),m.getButton2Action()));if(m.getButton3Text()!=null)b.add(new Button("button:3",plain(m.getButton3Text(),200),m.getButton3Action()));buttons=List.copyOf(b);
            boolean supported=user!=null&&!b.isEmpty()&&b.stream().allMatch(v->v.action()==null||ACTIONS.contains(v.action()));kind=b.stream().anyMatch(v->v.action()==PlayerAction.ADD_PERMISSION_TO_SEE_HAND_CARDS)?"handPermission":b.stream().anyMatch(v->v.action()==PlayerAction.ADD_PERMISSION_TO_ROLLBACK_TURN)?"rollback":"unsupported";status=supported&&!kind.equals("unsupported")?"open":"unsupported";
        }
    }
    final List<Entry> entries=new ArrayList<>();
    void receive(UserRequestMessage message,UUID game,int callback){if(game==null||!game.equals(message.getGameId()))return;if(entries.stream().anyMatch(e->e.game.equals(game)&&e.callback==callback))return;
        entries.removeIf(e->!e.game.equals(game));if(entries.size()>=4)entries.removeIf(e->!e.status.equals("open")&&!e.status.equals("queued"));if(entries.size()>=4)throw new IllegalStateException("Native consent capacity exceeded; no request was answered");entries.add(new Entry(message,callback));}
    Entry find(String id,UUID game){return entries.stream().filter(e->e.id.equals(id)&&e.game.equals(game)).findFirst().orElseThrow(()->new IllegalArgumentException("Unknown or retired native request"));}
    List<Object> projection(UUID game,long revision,boolean connected){return entries.stream().filter(e->e.game.equals(game)).map(e->(Object)VisibleCardProjection.map("id",e.id,"revision",revision,"kind",e.kind,"title",e.title,"message",e.message,"status",connected?e.status:"disconnected","choices",connected&&e.status.equals("open")?e.buttons.stream().map(b->Map.of("id",b.id(),"label",b.label())).toList():List.of(),"relatedUserName",e.userName,"handGrantChoiceId",connected&&e.status.equals("open")?e.buttons.stream().filter(b->b.action()==PlayerAction.ADD_PERMISSION_TO_SEE_HAND_CARDS).map(Button::id).findFirst().orElse(null):null)).toList();}
    static String plain(String value,int limit){String text=Objects.toString(value,"").replaceAll("(?i)<br\\s*/?>","\n").replaceAll("<[^>]*>","").replace("&nbsp;"," ").replace("&amp;","&");return text.substring(0,Math.min(text.length(),limit));}
}
