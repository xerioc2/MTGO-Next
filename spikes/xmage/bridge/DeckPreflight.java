import com.google.gson.*;
import mage.cards.decks.*;
import java.net.URLClassLoader;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

/** Read-only native legality. No table, callback, preference or game state is changed. */
final class DeckPreflight {
    private static final class Validators {
        // Exactly the bundled plugin; never caller-selected classes, URLs or paths.
        static final URLClassLoader LOADER=create();
        private static URLClassLoader create(){try{return new URLClassLoader(new java.net.URL[]{Path.of("plugins/mage-deck-constructed-1.4.63.jar").toUri().toURL()},DeckPreflight.class.getClassLoader());}catch(Exception error){throw new IllegalStateException("Installed native validators unavailable",error);}}
    }
    static Map<String,Object> validate(JsonObject input,String session,String version)throws Exception{
        if(!input.keySet().equals(Set.of("format","deck")))throw new IllegalArgumentException("Expected format and deck");
        String format=input.get("format").getAsString();
        if(!ConstructedFormats.NAMES.contains(format))throw new IllegalArgumentException("Choose an implemented constructed or Commander workflow");
        boolean valid=false;String error;
        try{
            var deck=Deck.load(MatchLane.resolve(input.getAsJsonArray("deck"),format));
            var validator=(DeckValidator)Class.forName("mage.deck."+format,true,Validators.LOADER).getConstructor().newInstance();
            valid=validator.validate(deck);
            error=valid?"":validator.getErrorsListInfo().replaceAll("<[^>]*>"," ").replaceAll("\\s+"," ").trim();
            if(!valid&&error.isBlank())error="XMage rejected this deck. Review deck size, sideboard, roles and installed format legality.";
        }catch(IllegalArgumentException invalid){error=invalid.getMessage()==null?"Invalid card, quantity or role in the submitted deck.":invalid.getMessage();}
        return Map.of("protocolVersion",1,"sessionId",session,"format",format,"valid",valid,"error",error.substring(0,Math.min(4000,error.length())),"engineVersion",version,"checkedAt",Instant.now().toString());
    }
}
