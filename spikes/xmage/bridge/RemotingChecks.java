import mage.interfaces.*;
import mage.interfaces.callback.ClientCallback;
import mage.remote.*;
import mage.utils.MageVersion;
import java.util.UUID;

/** Own local-server negative checks only; never invokes privileged administration. */
public final class RemotingChecks implements MageClient {
    public MageVersion getVersion(){return new MageVersion(MageClient.class);}
    public void connected(String message){}public void disconnected(boolean a,boolean b){}
    public void showMessage(String message){}public void showError(String message){}
    public void onNewConnection(){}public void onCallback(ClientCallback callback){}
    public static void main(String[] args)throws Exception{
        var peer=new RemotingChecks();var session=new SessionImpl(peer);
        try{
            var c=new Connection("&numberOfCallRetries=1&timeout=5000");c.setHost("127.0.0.1");c.setPort(17181);c.setProxyType(Connection.ProxyType.NONE);c.setUsername("audit_"+UUID.randomUUID().toString().substring(0,6));c.setPassword("");
            if(!session.connectStart(c))throw new AssertionError("Local probe connection failed");RemotingPolicy.singleAttempt(session);
            var field=SessionImpl.class.getDeclaredField("server");field.setAccessible(true);var server=(MageServer)field.get(session);
            if(server.getServerState().isTestMode())throw new AssertionError("Upstream test mode enabled");
            boolean denied=false;
            try{denied=!server.connectAdmin("",session.getSessionId(),peer.getVersion());}catch(mage.MageException expected){if(!"Wrong password".equals(expected.getMessage()))throw expected;denied=true;}
            if(!denied)throw new AssertionError("Blank admin password accepted");
            System.out.println("PASS native boundaries: test mode off, blank admin rejected, actual remoting invokers single-attempt.");
        }finally{session.connectStop(false,false);}
    }
}
