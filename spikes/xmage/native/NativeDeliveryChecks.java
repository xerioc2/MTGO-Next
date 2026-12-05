import mage.interfaces.*;
import mage.interfaces.callback.*;
import mage.remote.SessionImpl;
import mage.server.Session;
import mage.server.managers.*;
import mage.utils.MageVersion;
import org.jboss.remoting.callback.*;
import java.lang.reflect.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.ReentrantLock;

/** Controlled transport envelopes against pinned native classes, never a simulated game or legal action. */
public final class NativeDeliveryChecks {
    static final UUID GAME=UUID.fromString("a2710000-0000-4000-8000-000000000001");
    static void check(boolean ok,String message){if(!ok)throw new AssertionError(message);}
    static ClientCallback call(ClientCallbackMethod method,int id){var c=new ClientCallback(method,GAME,null,false);c.setMessageId(id);return c;}
    @SuppressWarnings("unchecked") static <T>T proxy(Class<T> type,InvocationHandler handler){return (T)Proxy.newProxyInstance(type.getClassLoader(),new Class<?>[]{type},handler);}
    static Object field(Object object,String name)throws Exception{var f=object.getClass().getDeclaredField(name);f.setAccessible(true);return f.get(object);}
    static void set(Object object,String name,Object value)throws Exception{var f=object.getClass().getDeclaredField(name);f.setAccessible(true);f.set(object,value);}
    static final class Tasks extends AbstractExecutorService {
        final Queue<Runnable> tasks=new ConcurrentLinkedQueue<>();public void execute(Runnable r){tasks.add(r);}public void shutdown(){}public List<Runnable> shutdownNow(){return List.of();}public boolean isShutdown(){return false;}public boolean isTerminated(){return false;}public boolean awaitTermination(long n,TimeUnit u){return true;}
        void drain(){for(int i=0;i<256;i++){Runnable r=tasks.poll();if(r==null)return;r.run();}throw new AssertionError("Unbounded native flush");}
    }
    static void queueChecks(){
        var queue=new ClientCallbacksQueue();var overflow=new ArrayList<ClientCallback>();var outdated=new ArrayList<ClientCallback>();
        for(int i=1;i<=101;i++)queue.add(call(ClientCallbackMethod.GAME_PLAY_MANA,i),true,overflow,outdated);
        check(queue.size()==100&&overflow.size()==1&&overflow.get(0).getMessageId()==1,"Actual important capacity/oldest drop changed");
        for(int i=2;i<=101;i++)check(queue.poll().getMessageId()==i,"Important FIFO changed");
        queue.add(call(ClientCallbackMethod.CHATMESSAGE,1),false,overflow,outdated);queue.add(call(ClientCallbackMethod.GAME_SELECT,2),true,overflow,outdated);
        check(queue.poll().getMessageId()==2&&queue.poll().getMessageId()==1,"Separate priority queues changed");
        queue.addUpdate(call(ClientCallbackMethod.GAME_UPDATE,20),overflow,outdated);queue.addUpdate(call(ClientCallbackMethod.GAME_UPDATE,19),overflow,outdated);queue.addUpdate(call(ClientCallbackMethod.GAME_UPDATE,21),overflow,outdated);
        check(queue.size()==1&&queue.poll().getMessageId()==21&&outdated.size()==2,"View coalescing changed");
        for(int i=1;i<=100;i++)queue.add(call(ClientCallbackMethod.GAME_SELECT,i),true,overflow,outdated);
        var returned=call(ClientCallbackMethod.GAME_SELECT,0);queue.returnBack(returned,true,overflow,outdated);check(overflow.contains(returned),"Full return-to-head must record its drop");
        System.out.println("PASS native bounded important overflow, FIFO priority, outdated view coalescing and full return-to-head.");
    }
    static Session server(AsynchInvokerCallbackHandler receiver,AtomicInteger disconnects,Tasks tasks){
        SessionManager sessions=proxy(SessionManager.class,(p,m,a)->{if(m.getName().equals("disconnect")){disconnects.incrementAndGet();return null;}throw new AssertionError(m.getName());});
        ThreadExecutor threads=proxy(ThreadExecutor.class,(p,m,a)->{if(m.getName().equals("getCallExecutor"))return tasks;throw new AssertionError(m.getName());});
        ManagerFactory factory=proxy(ManagerFactory.class,(p,m,a)->switch(m.getName()){case "sessionManager"->sessions;case "threadExecutor"->threads;default->throw new AssertionError(m.getName());});
        return new Session(factory,"synthetic-native-delivery-check",receiver);
    }
    static void serverChecks()throws Exception{
        var disconnects=new AtomicInteger();var tasks=new Tasks();var received=new CopyOnWriteArrayList<Integer>();
        AsynchInvokerCallbackHandler receiver=proxy(AsynchInvokerCallbackHandler.class,(p,m,a)->{received.add(((ClientCallback)((Callback)a[0]).getCallbackObject()).getMessageId());return null;});
        Session session=server(receiver,disconnects,tasks);var lock=(ReentrantLock)field(session,"callBackLock");var locked=new CountDownLatch(1);var release=new CountDownLatch(1);
        Thread holder=new Thread(()->{lock.lock();try{locked.countDown();release.await();}catch(InterruptedException e){Thread.currentThread().interrupt();}finally{lock.unlock();}});holder.start();check(locked.await(2,TimeUnit.SECONDS),"Lock fixture failed");
        try{session.fireCallback(call(ClientCallbackMethod.GAME_SELECT,0));check(received.isEmpty()&&((ClientCallbacksQueue)field(session,"callbacksQueue")).size()==1,"Contended important callback was not retained");}
        finally{release.countDown();holder.join(2000);}tasks.drain();check(received.equals(List.of(1)),"Flush duplicated or lost the retained callback");
        AsynchInvokerCallbackHandler failing=proxy(AsynchInvokerCallbackHandler.class,(p,m,a)->{throw new HandleCallbackException("SYNTHETIC_PRIVATE_MESSAGE_NOT_FOR_TRACE");});
        Session broken=server(failing,disconnects,tasks);broken.fireCallback(call(ClientCallbackMethod.GAME_PLAY_MANA,0));check(disconnects.get()==1&&Boolean.FALSE.equals(field(broken,"valid")),"Send failure did not invalidate/disconnect");
        broken.fireCallback(call(ClientCallbackMethod.GAME_SELECT,0));check(disconnects.get()==1,"Invalid session attempted another send");
        System.out.println("PASS native send exception, session invalidation, 1.5-second callback lock contention, retained flush and no duplicate send.");
        var sending=new CountDownLatch(1);var unblock=new CountDownLatch(1);var slowReceived=new CopyOnWriteArrayList<Integer>();
        AsynchInvokerCallbackHandler slow=proxy(AsynchInvokerCallbackHandler.class,(p,m,a)->{
            int id=((ClientCallback)((Callback)a[0]).getCallbackObject()).getMessageId();slowReceived.add(id);
            if(id==1){sending.countDown();check(unblock.await(5,TimeUnit.SECONDS),"Slow receiver was not released");}return null;
        });
        Session pressured=server(slow,disconnects,tasks);Thread sender=new Thread(()->pressured.fireCallback(call(ClientCallbackMethod.GAME_SELECT,0)));sender.start();check(sending.await(2,TimeUnit.SECONDS),"No native send handoff");
        try{
            for(int i=0;i<101;i++)pressured.addCallback(call(ClientCallbackMethod.GAME_PLAY_MANA,0));
            check(slowReceived.equals(List.of(1))&&((ClientCallbacksQueue)field(pressured,"callbacksQueue")).size()==100,"Slow receiver pressure changed the native bound");
        }finally{unblock.countDown();sender.join(3000);}check(!sender.isAlive(),"Native send did not return");tasks.drain();
        check(slowReceived.size()==101&&slowReceived.get(0)==1&&!slowReceived.contains(2),"Pressure did not drop only the oldest important callback");
        for(int i=1;i<slowReceived.size();i++)check(slowReceived.get(i)==i+2,"Native pressure drain reordered/duplicated a callback");
        System.out.println("PASS actual native slow send receiver plus 101 queued dialogs: bounded oldest drop, serialized FIFO drain and no fabricated resend.");
    }
    @SuppressWarnings("unchecked") static void sdkChecks()throws Exception{
        var received=new ArrayList<Integer>();var shouldThrow=new AtomicBoolean(false);
        MageClient client=proxy(MageClient.class,(p,m,a)->{if(m.getName().equals("getVersion"))return new MageVersion(SessionImpl.class);if(m.getName().equals("onCallback")){ClientCallback c=(ClientCallback)a[0];received.add(c.getMessageId());if(shouldThrow.get()&&c.getMessageId()==1)throw new IllegalStateException("SYNTHETIC_PRIVATE_MESSAGE_NOT_FOR_TRACE");}return null;});
        SessionImpl sdk=new SessionImpl(client);set(sdk,"sessionId","synthetic-native-delivery-check");
        set(sdk,"serverState",new ServerState(List.of(),List.of(),new mage.players.PlayerType[0],new String[0],new String[0],false,new MageVersion(SessionImpl.class),0,0));
        Class<?> type=Class.forName("mage.remote.SessionImpl$CallbackHandler");var constructor=type.getDeclaredConstructor(SessionImpl.class);constructor.setAccessible(true);InvokerCallbackHandler handler=(InvokerCallbackHandler)constructor.newInstance(sdk);
        List<ClientCallback> waiting=(List<ClientCallback>)field(handler,"waitingCallbacks");
        waiting.add(call(ClientCallbackMethod.GAME_PLAY_MANA,2));waiting.add(call(ClientCallbackMethod.CHATMESSAGE,1));handler.handleCallback(new Callback(call(ClientCallbackMethod.GAME_SELECT,3)));
        check(received.equals(List.of(1,2,3)),"SDK did not sort its actual drained batch");received.clear();shouldThrow.set(true);
        waiting.add(call(ClientCallbackMethod.GAME_PLAY_MANA,2));waiting.add(call(ClientCallbackMethod.CHATMESSAGE,1));handler.handleCallback(new Callback(call(ClientCallbackMethod.GAME_SELECT,3)));
        check(received.equals(List.of(1))&&waiting.isEmpty(),"Upstream whole-batch failure behavior differs; review before claiming diagnosis");
        handler.handleCallback(new Callback(call(ClientCallbackMethod.GAME_SELECT,4)));check(received.equals(List.of(1,4)),"SDK did not remain alive after abandoning the prior batch");
        System.out.println("PASS controlled SDK reorder and proven drained-batch abandonment after an injected client exception; not proof of the historical stalls.");
    }
    public static void main(String[] args)throws Exception{
        org.apache.log4j.Logger.getRootLogger().setLevel(org.apache.log4j.Level.OFF);
        check(!Session.isAsyncMessagesEnabled(),"Test requires actual default synchronous native delivery");queueChecks();serverChecks();sdkChecks();
        // The production writer is asynchronous. Wait for observed writes, never an arbitrary sleep
        // that could mistake process-exit truncation for an uninstrumented callback.
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(5);boolean drained=false;
        while(System.nanoTime()<deadline){var diagnostic=mage.mtgonext.NativeCallbackTrace.diagnostics();
            @SuppressWarnings("unchecked") var counts=(Map<String,Long>)diagnostic.get("counters");long expected=counts.values().stream().mapToLong(Long::longValue).sum();
            if(((Number)diagnostic.get("written")).longValue()>=expected){check(((Number)diagnostic.get("errors")).longValue()==0&&((Number)diagnostic.get("omitted")).longValue()==0,"Diagnostic evidence incomplete");drained=true;break;}Thread.sleep(10);
        }check(drained,"Native test metadata did not drain within its bounded deadline");
    }
}
