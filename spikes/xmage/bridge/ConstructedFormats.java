import java.util.*;

/** Workflow identifiers only; legality is always the native deck validator's decision. */
final class ConstructedFormats {
    static final List<String> NAMES=List.of("Standard","Pioneer","Modern","Legacy","Vintage","Pauper");
    static String nativeName(String name){if(!NAMES.contains(name))throw new IllegalArgumentException("This client has no setup workflow for "+name);return "Constructed - "+name;}
    static List<String> offered(String[] nativeTypes){var types=Set.of(nativeTypes);return NAMES.stream().filter(name->types.contains(nativeName(name))).toList();}
}
