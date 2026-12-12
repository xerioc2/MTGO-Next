import java.util.*;
import mage.interfaces.callback.*;
import mage.remote.SessionImpl;

/** Public native metadata only. Workflow availability never predicts legal game actions. */
final class NativeCapabilities {
    private static final Set<String> DECISIONS=NativeDecisionRegistry.SUPPORTED;
    private static final Set<String> VIEWS=Set.of("START_GAME","GAME_INIT","GAME_UPDATE","GAME_UPDATE_AND_INFORM","GAME_INFORM_PERSONAL","GAME_OVER","END_GAME_INFO","SIDEBOARD","START_TOURNAMENT","TOURNAMENT_INIT","TOURNAMENT_UPDATE","CONSTRUCT","START_DRAFT","DRAFT_INIT","DRAFT_UPDATE","DRAFT_PICK","DRAFT_OVER","CHATMESSAGE","SHOW_USERMESSAGE");
    static Map<String,Object> inspect(SessionImpl session,String generation){
        List<Object> callbacks=new ArrayList<>();for(var method:ClientCallbackMethod.values()){
            String name=method.name(),status=DECISIONS.contains(name)||VIEWS.contains(name)||NativeDecisionRegistry.sideband(method)?"partial":"unavailable";
            String reason=DECISIONS.contains(name)?"Generic engine-offered UUID/boolean/mana/choice/amount responses; uncommon variants remain unsupported":VIEWS.contains(name)?"Implemented for the documented constructed, Commander or Sealed workflow; individual variants retain coverage limits":"No player-facing handler; associated workflow is not offered";
            if(NativeDecisionRegistry.sideband(method))reason="Owned-game hand/rollback consent buttons in a separate manual lane; unsupported client-management actions stay unavailable";
            callbacks.add(map("method",name,"nativeType",method.getType().name(),"availability",status,"reason",reason,"canComeInAnyOrder",method.getType().canComeInAnyOrder(),"ignoreOutdated",method.getType().mustIgnoreOnOutdated()));
        }
        var formats=Arrays.stream(session.getDeckTypes()).sorted().map(name->{boolean offered=name.equals("Limited")||ConstructedFormats.NAMES.stream().anyMatch(f->ConstructedFormats.nativeName(f).equals(name));return (Object)map("name",name,"availability",offered?"partial":"unavailable","reason",offered?"Saved constructed/Commander or event-scoped Limited setup and native validation implemented; consult per-workflow executed gameplay evidence. Unsupported variants still pause.":"Advertised by the engine; client setup and full workflow unavailable");}).toList();
        var games=session.getGameTypes().stream().map(g->(Object)map("name",g.getName(),"minPlayers",g.getMinPlayers(),"maxPlayers",g.getMaxPlayers(),"teams",g.getNumTeams(),"playersPerTeam",g.getPlayersPerTeam(),"availability",Set.of("Two Player Duel","Commander Two Player Duel","Commander Free For All").contains(g.getName())?"partial":"unavailable")).toList();
        var tournaments=session.getTournamentTypes().stream().map(t->(Object)map("name",t.getName(),"minPlayers",t.getMinPlayers(),"maxPlayers",t.getMaxPlayers(),"draft",t.isDraft(),"limited",t.isLimited(),"availability",Set.of("Sealed Swiss","Booster Draft Swiss","Booster Draft Elimination","Booster Draft Swiss (Cube)").contains(t.getName())?"partial":"unavailable")).toList();
        return map("protocolVersion",1,"sessionId",generation,"playerMode","1".equals(System.getenv("MTGONEXT_PLAYER_MODE")),"engineVersion",session.getVersionInfo(),"callbackCount",callbacks.size(),"callbacks",callbacks,"formats",formats,"gameTypes",games,"tournaments",tournaments,"draftCubes",Arrays.asList(session.getDraftCubes()),"priorityPreferences","1".equals(System.getenv("MTGONEXT_PLAYER_MODE")));
    }
    private static Map<String,Object> map(Object... pairs){Map<String,Object> m=new LinkedHashMap<>();for(int i=0;i<pairs.length;i+=2)m.put((String)pairs[i],pairs[i+1]);return m;}
}
