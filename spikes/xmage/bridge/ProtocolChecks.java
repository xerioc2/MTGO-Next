import com.google.gson.JsonObject;
import java.util.*;

/** Protocol/transport unit checks only: synthetic contexts, no simulated Magic rules. */
public final class ProtocolChecks {
    static JsonObject command(DecisionProtocol p){
        JsonObject c=new JsonObject();c.addProperty("gameId","game");c.addProperty("expectedSequence",7);c.addProperty("actionId","offered");c.add("choices",new com.google.gson.JsonArray());
        JsonObject e=new JsonObject();e.addProperty("protocolVersion",1);e.addProperty("sessionId",p.sessionId);e.addProperty("playerId","viewer");e.addProperty("decisionId",p.decisionId);c.add("engine",e);return c;
    }
    static void check(boolean ok,String message){if(!ok)throw new AssertionError(message);}
    public static void main(String[] args){
        var p=new DecisionProtocol(UUID.randomUUID().toString());p.open("game","viewer",10,"target",false);
        var c=command(p);check(p.reject(c,7,Set.of("offered"))==null,"Offered decision accepted");
        c.addProperty("holdPriority",true);check(p.reject(c,7,Set.of("offered"))!=null,"Hold priority rejected outside a native priority play");c.remove("holdPriority");
        var hold=new DecisionProtocol(UUID.randomUUID().toString());hold.open("game","viewer",10,"priority",false);
        var play=command(hold);play.addProperty("actionId","uuid:card");play.addProperty("holdPriority",true);
        check(hold.reject(play,7,Set.of("uuid:card"))==null,"Hold attaches to an explicitly offered priority play");
        check(hold.reject(play,8,Set.of("uuid:card"))!=null,"Hold cannot bypass stale state");
        play.addProperty("holdPriority","true");check(hold.reject(play,7,Set.of("uuid:card"))!=null,"Hold requires a JSON boolean");
        play.addProperty("holdPriority",false);check(hold.reject(play,7,Set.of("uuid:card"))==null,"Explicit unhold accepted");
        var remove=command(p);remove.addProperty("actionId","remove:authorized-target");
        check(p.reject(remove,7,Set.of("offered"))!=null,"Unprovided target removal rejected");
        check(p.reject(remove,7,Set.of("remove:authorized-target"))==null,"Explicit removal allowlist honored");
        remove.getAsJsonObject("engine").addProperty("playerId","opponent");check(p.reject(remove,7,Set.of("remove:authorized-target"))!=null,"Removal stays player-bound");
        check(p.reject(c,8,Set.of("offered"))!=null,"Stale state rejected");
        c.getAsJsonObject("engine").addProperty("playerId","opponent");check(p.reject(c,7,Set.of("offered"))!=null,"Wrong player rejected");
        c=command(p);c.addProperty("actionId","invented");check(p.reject(c,7,Set.of("offered"))!=null,"Invented target rejected");
        c=command(p);p.submitted("id");check(p.reject(c,7,Set.of("offered"))!=null,"Submitted decision cannot execute twice");
        p.observe(9,8);check(p.observedRevision==null,"Old callback is not completion");p.observe(11,8);p.sent("id",true);
        check("callbackObserved".equals(p.submissionStatus)&&p.observedRevision==8,"Late RPC receipt does not undo observed callback");
        check("unconfirmed".equals(p.engineAcceptance),"Callback must not claim engine acceptance");
        check(p.waitingForOtherPriority(true),"A later native view assigning another player priority is a legitimate human wait");
        check(!p.waitingForOtherPriority(false),"Without another native priority owner the missing-decision watchdog remains enabled");
        p.timeout();check("unknown".equals(p.status)&&"unknown".equals(p.submissionStatus),"Informational callback without a fresh decision can still time out safely");
        check(!p.waitingForOtherPriority(true),"An unknown response cannot be repaired by another player's priority view");
        check(p.reject(command(p),9,Set.of("offered"))!=null,"Observed callback never authorizes replay of an unresolved response");
        p.open("game","viewer",12,"sideboard",false);p.submitted("old-response");p.open("game","viewer",13,"ability",false);p.sent("old-response",false);
        check("open".equals(p.status)&&"ability".equals(p.category),"Late failed RPC cannot close a fresh view-less native query");
        p.submitted("new-response");p.sent("old-response",false);check("submitted".equals(p.status)&&"queued".equals(p.submissionStatus),"Old RPC cannot clear a newer submission");
        check(!p.waitingForOtherPriority(true),"Transport-only evidence cannot establish an authoritative human wait");
        p.open("game","viewer",12,"mana",false);p.submitted("timeout");p.timeout();p.sent("timeout",true);check("unknown".equals(p.submissionStatus),"Late transport receipt cannot resolve a timeout");
        check(p.reject(command(p),9,Set.of("offered"))!=null,"Ambiguous command is never automatically replayed");
        p.open("game","viewer",13,"priority",false);p.submitted("ending");p.invalidate("completed");p.sent("ending",false);
        check("completed".equals(p.status)&&"unknown".equals(p.submissionStatus),"Late failure cannot reopen or override a terminated game");
        p.open("game","viewer",12,"mana",false);check(p.reject(c,9,Set.of("offered"))!=null,"Previous decision cannot answer new prompt");
        for(String kind:List.of("ability","question","attackers","blockers")){p.open("game","viewer",13,kind,false);check(p.reject(command(p),7,Set.of("offered"))==null,"Supported category "+kind);}
        p.invalidate("disconnected");check(p.reject(command(p),7,Set.of("offered"))!=null,"Disconnected decision rejected");
        p.invalidate("unsupported");check(p.reject(command(p),7,Set.of("offered"))!=null,"Unsupported trigger/amount choice fails closed");
        BridgeAccess access=new BridgeAccess("a".repeat(43));check(access.authenticated("Bearer "+"a".repeat(43)),"Credential accepted");
        check(!access.authenticated(null)&&!access.authenticated("Bearer "+"b".repeat(43)),"Missing/wrong token rejected");
        var order=new CallbackOrder();check(order.event(30)&&order.event(20),"Late public log retained");check(!order.event(20),"Duplicate log rejected");
        check(order.view(25)&&!order.view(24),"Newer view retained despite reordered delivery");
        check(order.decision(23)&&!order.decision(22),"Informational view cannot suppress a pending query; older query rejected");
        System.out.println("PASS protocol unit checks: revisions, ownership, choices, duplicate decisions, correlation, categories, disconnect and credentials.");
    }
}
