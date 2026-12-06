import java.util.*;import mage.view.UserRequestMessage;import mage.constants.PlayerAction;

/** Native DTO contracts, not gameplay or usability certification. */
public final class GeneralChoiceChecks {
    static void check(boolean value){if(!value)throw new AssertionError();}
    public static void main(String[] args){
        var preferences=ManualPreferences.create(false);check(!preferences.isAllowRequestHandToAll());check(!preferences.isAutoOrderTrigger());check(preferences.getAutoTargetLevel()==0);check(!preferences.isManaPoolAutomatic());check(!preferences.isManaPoolAutomaticRestricted());check(!preferences.isUseSameSettingsForReplacementEffects());check(!preferences.isPassPriorityCast());check(!preferences.isPassPriorityActivation());check(!preferences.isUseFirstManaAbility());check(ManualPreferences.create(true).isAllowRequestHandToAll());
        var connection=new mage.remote.Connection("");connection.setUserData(preferences);check(connection.getUserData()==preferences);check(connection.getUserData().getAutoTargetLevel()==0);
        var items=new ArrayList<ChoiceWindow.Item>();for(int i=0;i<35000;i++)items.add(new ChoiceWindow.Item("choice:"+i,"Native card "+i,"native-exact-key:"+i));
        var window=new ChoiceWindow(items);check(window.page("",0).size()==40);check(window.page("",40).getFirst().value().equals("native-exact-key:40"));
        check(window.page("CARD 34999",0).getFirst().id().equals("choice:34999"));check(window.total==1);check(window.page("nonexistent",0).isEmpty());
        try{window.page("x".repeat(161),0);throw new AssertionError();}catch(IllegalArgumentException expected){}
        try{window.page("",-1);throw new AssertionError();}catch(IllegalArgumentException expected){}
        var p=new DecisionProtocol("session");var game=UUID.randomUUID();p.open(game.toString(),"player",5,"target",false);String pending=p.decisionId;
        var requests=new UserRequests();var user=UUID.randomUUID();var nativeRequest=new UserRequestMessage("<b>Hand request</b>","Native consent");nativeRequest.setGameId(game);nativeRequest.setRelatedUser(user,"Requester");nativeRequest.setButton1("Accept",PlayerAction.ADD_PERMISSION_TO_SEE_HAND_CARDS);nativeRequest.setButton2("Decline",null);
        requests.receive(nativeRequest,UUID.randomUUID(),6);check(requests.entries.isEmpty());requests.receive(nativeRequest,game,6);requests.receive(nativeRequest,game,6);check(requests.entries.size()==1);check(p.decisionId.equals(pending));
        var entry=requests.entries.getFirst();check(entry.status.equals("open"));check(entry.title.equals("Hand request"));check(entry.buttons.get(1).action()==null);
        String projection=requests.projection(game,9,true).toString();check(!projection.contains(user.toString()));check(!projection.contains("ADD_PERMISSION"));check(requests.projection(UUID.randomUUID(),9,true).isEmpty());
        check(requests.projection(game,10,false).toString().contains("disconnected"));check(!requests.projection(game,10,false).toString().contains("button:1"));
        var unknown=new UserRequestMessage("Client management","Must remain unavailable");unknown.setGameId(game);unknown.setRelatedUser(user,"Requester");unknown.setButton1("Manage",Arrays.stream(PlayerAction.values()).filter(a->a.name().startsWith("CLIENT_")).findFirst().orElseThrow());requests.receive(unknown,game,7);check(requests.entries.getLast().status.equals("unsupported"));
        System.out.println("PASS bounded exact-native choice paging, search bounds, owned sideband consent, native dismissal, unavailable management and unchanged main decision.");
    }
}
