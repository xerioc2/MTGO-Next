import mage.interfaces.callback.ClientCallbackMethod;
import mage.interfaces.callback.ClientCallbackType;

public final class NativeDecisionChecks {
    public static void main(String[] args){
        int count=0;
        for(var method:ClientCallbackMethod.values())if(method.getType()==ClientCallbackType.DIALOG){
            count++;if(NativeDecisionRegistry.supported(method)==NativeDecisionRegistry.mustPause(method))throw new AssertionError("Every native dialog must have exactly one supported/paused path: "+method);
        }
        if(count<11)throw new AssertionError("Native dialog inventory unexpectedly shrank");
        for(var method:new ClientCallbackMethod[]{ClientCallbackMethod.USER_REQUEST_DIALOG,ClientCallbackMethod.GAME_ERROR})if(!NativeDecisionRegistry.mustPause(method))throw new AssertionError("Unsupported interaction silently ignored");
        for(var method:new ClientCallbackMethod[]{ClientCallbackMethod.GAME_CHOOSE_PILE,ClientCallbackMethod.GAME_PLAY_XMANA})if(!NativeDecisionRegistry.supported(method))throw new AssertionError("General pile/payment contract missing");
        if(NativeDecisionRegistry.mustPause(ClientCallbackMethod.CHATMESSAGE))throw new AssertionError("Informational chat cannot cancel a pending decision");
        System.out.println("PASS exhaustive native dialog registry: supported generic decisions or explicit pause; no silent unknown dialog fallback.");
    }
}
