import java.util.UUID;
import mage.interfaces.MageClient;import mage.interfaces.callback.ClientCallback;import mage.remote.*;import mage.utils.MageVersion;import mage.constants.PlayerAction;

/** External local QA observer. It requests consent; it never answers a player's game decision or logs card objects. */
public final class ConsentProbe implements MageClient {
    public MageVersion getVersion(){return new MageVersion(MageClient.class);}
    public void connected(String message){}public void disconnected(boolean a,boolean b){}
    public void showMessage(String message){}public void showError(String message){}
    public void onNewConnection(){}public void onCallback(ClientCallback callback){}
    public static void main(String[] args)throws Exception{
        SerializationProbe.install();BoundedJavaSerializationManager.install();
        if(args.length!=2)throw new IllegalArgumentException("Owned local game and controlled player required");
        UUID game=UUID.fromString(args[0]),player=UUID.fromString(args[1]);var session=new SessionImpl(new ConsentProbe());
        try{
            var connection=new Connection("&numberOfCallRetries=1&timeout=5000");connection.setHost("127.0.0.1");connection.setPort(17181);connection.setProxyType(Connection.ProxyType.NONE);connection.setUsername("consent_"+UUID.randomUUID().toString().substring(0,6));connection.setPassword("");
            if(!session.connectStart(connection))throw new IllegalStateException("Owned local observer failed to connect");RemotingPolicy.singleAttempt(session);
            if(!session.watchGame(game))throw new IllegalStateException("Owned local observer failed to watch");
            if(!session.sendPlayerAction(PlayerAction.REQUEST_PERMISSION_TO_SEE_HAND_CARDS,game,player))throw new IllegalStateException("Native consent request failed");
            System.out.println("NATIVE_CONSENT_REQUEST_SENT");System.out.flush();Thread.sleep(20000);
        }finally{session.stopWatching(game);session.connectStop(false,false);}
    }
}
