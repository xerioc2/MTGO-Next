import com.google.gson.*;
import java.util.*;

/** Native interchange and visibility checks; all Commander legality remains server-owned. */
public final class CommanderChecks {
    static void check(boolean value,String detail){if(!value)throw new AssertionError(detail);}
    static void rejects(Runnable action){try{action.run();throw new AssertionError("Unsafe Commander mapping accepted");}catch(IllegalArgumentException expected){}}
    static JsonObject row(String name,String role,int count){var result=new JsonObject();result.addProperty("name",name);result.addProperty("set","mock");result.addProperty("number","");result.addProperty("quantity",count);result.addProperty("sideboard",role.equals("sideboard"));result.addProperty("role",role);return result;}
    public static void main(String[] args){
        check(ConstructedFormats.nativeName("Commander").equals("Variant Magic - Commander"),"Actual native validator name");
        check(ConstructedFormats.gameType("Commander",2).equals("Commander Two Player Duel"),"Native two-seat type");check(ConstructedFormats.gameType("Commander",4).equals("Commander Free For All"),"Native multiplayer type");rejects(()->ConstructedFormats.gameType("Modern",4));rejects(()->ConstructedFormats.gameType("Commander",1));
        var lane=new MatchLane();lane.state("terminated");check(lane.canStart(),"An explicitly closed table permits a new owned match");lane.state("eliminated");check(!lane.canStart(),"A living multiplayer table cannot be silently replaced after elimination");
        var roles=new JsonArray();roles.add(row("Rograkh, Son of Rohgahh","commander",1));roles.add(row("Kediss, Emberclaw Familiar","commander",1));roles.add(row("Mountain","main",98));var deck=MatchLane.resolve(roles,"Commander");check(deck.getSideboard().size()==2&&deck.getCards().get(0).getAmount()==98,"Explicit native commander transfer regions");
        var ordinary=new JsonArray();ordinary.add(row("Krenko, Mob Boss","sideboard",1));ordinary.add(row("Mountain","main",99));rejects(()->MatchLane.resolve(ordinary,"Commander"));rejects(()->MatchLane.resolve(roles,"Modern"));
        var companion=new JsonArray();companion.add(row("Judith, the Scourge Diva","commander",1));companion.add(row("Obosh, the Preypiercer","companion",1));companion.add(row("Mountain","main",99));check(MatchLane.resolve(companion,"Commander").getSideboard().size()==2,"Native Companion ability mapping");
        companion.set(1,row("Lightning Bolt","companion",1));rejects(()->MatchLane.resolve(companion,"Commander"));
        var ambiguous=new JsonArray();ambiguous.add(row("Obosh, the Preypiercer","commander",1));ambiguous.add(row("Kediss, Emberclaw Familiar","commander",1));ambiguous.add(row("Mountain","main",98));rejects(()->MatchLane.resolve(ambiguous,"Commander"));
        System.out.println("PASS native Commander/seat identifiers, explicit multiple-role mapping, Companion metadata and fail-closed ambiguous sideboard contracts. Native legality is tested through real games.");
    }
}
