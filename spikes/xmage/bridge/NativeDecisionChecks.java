import mage.interfaces.callback.ClientCallbackMethod;
import mage.interfaces.callback.ClientCallbackType;

public final class NativeDecisionChecks {
    public static void main(String[] args){
        int count=0;
        for(var method:ClientCallbackMethod.values())if(method.getType()==ClientCallbackType.DIALOG){
            count++;int paths=(NativeDecisionRegistry.supported(method)?1:0)+(NativeDecisionRegistry.sideband(method)?1:0)+(NativeDecisionRegistry.mustPause(method)?1:0);if(paths!=1)throw new AssertionError("Every native dialog needs exactly one decision/sideband/paused path: "+method);
        }
        if(count<11)throw new AssertionError("Native dialog inventory unexpectedly shrank");
        if(!NativeDecisionRegistry.mustPause(ClientCallbackMethod.GAME_ERROR))throw new AssertionError("Native errors cannot leave live controls");
        if(!NativeDecisionRegistry.sideband(ClientCallbackMethod.USER_REQUEST_DIALOG))throw new AssertionError("Consent cannot replace the active rules query");
        for(var method:new ClientCallbackMethod[]{ClientCallbackMethod.GAME_CHOOSE_PILE,ClientCallbackMethod.GAME_PLAY_XMANA})if(!NativeDecisionRegistry.supported(method))throw new AssertionError("General pile/payment contract missing");
        if(NativeDecisionRegistry.mustPause(ClientCallbackMethod.CHATMESSAGE))throw new AssertionError("Informational chat cannot cancel a pending decision");
        System.out.println("PASS exhaustive native dialog registry: supported generic decisions or explicit pause; no silent unknown dialog fallback.");
    }
}
