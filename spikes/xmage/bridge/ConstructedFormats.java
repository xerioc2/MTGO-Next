import java.util.*;

/** Workflow identifiers only; legality is always the native deck validator's decision. */
final class ConstructedFormats {
    static final List<String> NAMES=List.of("Standard","Pioneer","Modern","Legacy","Vintage","Pauper","Commander");
    static String nativeName(String name){if(!NAMES.contains(name))throw new IllegalArgumentException("This client has no setup workflow for "+name);return name.equals("Commander")?"Variant Magic - Commander":"Constructed - "+name;}
    static String gameType(String format,int count){if(!NAMES.contains(format)||(!format.equals("Commander")&&count!=2)||(count!=2&&count!=4))throw new IllegalArgumentException("Unsupported format or player count");return format.equals("Commander")?(count==2?"Commander Two Player Duel":"Commander Free For All"):"Two Player Duel";}
    static List<String> offered(String[] nativeTypes){var types=Set.of(nativeTypes);return NAMES.stream().filter(name->types.contains(nativeName(name))).toList();}
}
