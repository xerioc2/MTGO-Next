import mage.remote.SessionImpl;
import org.jboss.remoting.Client;
import org.jboss.remoting.transport.socket.MicroSocketClientInvoker;
import java.lang.reflect.Proxy;

/** Pinned-runtime compatibility guard. No game may start unless both actual invokers use one attempt. */
final class RemotingPolicy {
    static void singleAttempt(SessionImpl session){
        try{
            var serverField=SessionImpl.class.getDeclaredField("server");serverField.setAccessible(true);
            Object handler=Proxy.getInvocationHandler(serverField.get(session));
            var remotingField=handler.getClass().getDeclaredField("remotingClient");remotingField.setAccessible(true);
            enforce((Client)remotingField.get(handler));
            var callbackField=SessionImpl.class.getDeclaredField("callbackClient");callbackField.setAccessible(true);enforce((Client)callbackField.get(session));
        }catch(ReflectiveOperationException error){throw new IllegalStateException("Pinned remoting retry policy cannot be verified",error);}
    }
    private static void enforce(Client client){
        if(!(client.getInvoker() instanceof MicroSocketClientInvoker invoker))throw new IllegalStateException("Unexpected remoting transport");
        invoker.setNumberOfCallRetries(1);
        if(invoker.getNumberOfCallRetries()!=1)throw new IllegalStateException("Remoting retry policy rejected");
    }
}
