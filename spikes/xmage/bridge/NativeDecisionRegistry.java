import java.util.Set;
import mage.interfaces.callback.ClientCallbackMethod;
import mage.interfaces.callback.ClientCallbackType;

/** Classify native dialogs, not card names/scenarios. Unknown dialogs always pause. */
final class NativeDecisionRegistry {
    static final Set<String> SUPPORTED=Set.of("GAME_ASK","GAME_SELECT","GAME_TARGET","GAME_PLAY_MANA","GAME_PLAY_XMANA","GAME_CHOOSE_PILE","GAME_CHOOSE_ABILITY","GAME_CHOOSE_CHOICE","GAME_GET_AMOUNT","GAME_GET_MULTI_AMOUNT");
    static boolean supported(ClientCallbackMethod method){return SUPPORTED.contains(method.name());}
    static boolean sideband(ClientCallbackMethod method){return method==ClientCallbackMethod.USER_REQUEST_DIALOG;}
    static boolean mustPause(ClientCallbackMethod method){return !supported(method)&&!sideband(method)&&(method.getType()==ClientCallbackType.DIALOG||method==ClientCallbackMethod.GAME_ERROR||method==ClientCallbackMethod.SIDEBOARD);}
}
