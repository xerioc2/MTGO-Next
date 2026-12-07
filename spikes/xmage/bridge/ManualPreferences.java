import mage.players.net.UserData;import mage.players.net.UserGroup;import mage.players.net.UserSkipPrioritySteps;

/** Explicit native human preferences. No selected targets, trigger order, replacement answer or mana source is automated. */
final class ManualPreferences {
    static UserData create(boolean allowHandRequests){
        return new UserData(UserGroup.DEFAULT,0,allowHandRequests,true,new UserSkipPrioritySteps(),UserData.getDefaultUserDataView().getFlagName(),
            true,false,false,false,false,false,0,false,false,"");
    }
    static UserData create(boolean allowHandRequests,PriorityPreferences.Settings stops){var data=create(allowHandRequests);data.setUserSkipPrioritySteps(stops.nativeSettings());return data;}
}
