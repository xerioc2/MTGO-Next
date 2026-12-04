import java.util.*;
/** Independent watermarks: public chat must not suppress a view or the engine's blocking query. */
final class CallbackOrder {
    private final Set<Integer> seen=new LinkedHashSet<>();
    private int view=-1,decision=-1;
    boolean event(int id){if(!seen.add(id))return false;if(seen.size()>512)seen.remove(seen.iterator().next());return true;}
    boolean view(int id){if(id<=view)return false;view=id;return true;}
    boolean decision(int id){if(id<=decision)return false;decision=id;return true;}
}
