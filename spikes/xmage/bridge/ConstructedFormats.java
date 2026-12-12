import java.util.*;

/** Workflow identifiers only; legality is always the native deck validator's decision. */
final class ConstructedFormats {
    // This anonymous, loopback practice table must remain usable after its owner closes a test game.
    // MatchOptions defaults to a 0% quit-ratio admission filter; XMage then rejects that user's next table.
    // This is native table admission, not a game rule or a fabricated match result. Human hosting is separate.
    static mage.game.match.MatchOptions localPracticeOptions(String name,String gameType){var options=new mage.game.match.MatchOptions(name,gameType,true);options.setQuitRatio(100);return options;}
    static final List<String> NAMES=List.of("Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander");
    static String nativeName(String name){if(!NAMES.contains(name))throw new IllegalArgumentException("This client has no setup workflow for "+name);return name.equals("Commander")?"Variant Magic - Commander":"Constructed - "+name;}
    static String gameType(String format,int count){if(!NAMES.contains(format)||(!format.equals("Commander")&&count!=2)||(count!=2&&count!=4))throw new IllegalArgumentException("Unsupported format or player count");return format.equals("Commander")?(count==2?"Commander Two Player Duel":"Commander Free For All"):"Two Player Duel";}
    static List<String> offered(String[] nativeTypes){var types=Set.of(nativeTypes);return NAMES.stream().filter(name->types.contains(nativeName(name))).toList();}
}
