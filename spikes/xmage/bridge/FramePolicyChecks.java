import java.io.*;
import java.util.*;
import mage.interfaces.callback.*;
import org.jboss.remoting.serialization.SerializationStreamFactory;
import org.jboss.remoting.serialization.impl.java.JavaSerializationManager;

/** Native transport/security tests only. Synthetic callback envelopes are not engine decisions. */
public final class FramePolicyChecks {
    private static final ClassLoader LOADER=FramePolicyChecks.class.getClassLoader();
    private static final UUID GAME=UUID.fromString("a2710000-0000-4000-8000-000000000002");
    private static final class Link implements Serializable {Link next;}
    private record Marker(int id) implements Serializable {}
    private static void check(boolean ok,String message){if(!ok)throw new AssertionError(message);}
    private static byte[] encoded(Object object)throws Exception{
        var bytes=new ByteArrayOutputStream();try(var output=new JavaSerializationManager().createOutput(bytes)){new JavaSerializationManager().sendObject(output,object,22);}return bytes.toByteArray();
    }
    private static Object read(Object value)throws Exception{
        var manager=SerializationStreamFactory.getManagerInstance("java");try(var input=manager.createInput(new ByteArrayInputStream(encoded(value)),LOADER)){return manager.receiveObject(input,LOADER,22);}
    }
    private static void rejects(Object value,String name)throws Exception{
        var original=new JavaSerializationManager();boolean rejected=false;
        try(var input=original.createInput(new ByteArrayInputStream(encoded(value)),LOADER)){original.receiveObject(input,LOADER,22);}catch(InvalidClassException expected){rejected=true;}
        check(rejected,"Fixture did not exceed original "+name+" budget");
        try{read(value);throw new AssertionError(name+" resource limit weakened");}catch(InvalidClassException expected){}
    }
    private static void persistentCallbacks()throws Exception{
        var original=new JavaSerializationManager();var bytes=new ByteArrayOutputStream();
        try(var output=original.createOutput(bytes)){
            for(int i=1;i<=220;i++){byte[] data=new byte[100000];data[0]=(byte)i;var callback=new ClientCallback(i%2==0?ClientCallbackMethod.GAME_SELECT:ClientCallbackMethod.GAME_PLAY_MANA,GAME,data,false);callback.setMessageId(i);original.sendObject(output,callback,22);}
        }
        int count=0;boolean rejected=false;try(var input=original.createInput(new ByteArrayInputStream(bytes.toByteArray()),LOADER)){
            for(;count<220;count++)original.receiveObject(input,LOADER,22);
        }catch(InvalidClassException expected){rejected=true;}
        check(rejected&&count>100&&count<220,"Original lifetime failure did not reproduce");
        var bounded=SerializationStreamFactory.getManagerInstance("java");try(var input=bounded.createInput(new ByteArrayInputStream(bytes.toByteArray()),LOADER)){
            for(int i=1;i<=220;i++){ClientCallback callback=(ClientCallback)bounded.receiveObject(input,LOADER,22);check(callback.getMessageId()==i&&callback.getObjectId().equals(GAME)&&((byte[])callback.getData())[0]==(byte)i,"Bounded remoting altered a callback");}
        }
        System.out.println("PASS original persistent stream drops synthetic native dialog "+(count+1)+"; identical wire bytes deliver all 220 with message-boundary resource accounting.");
    }
    public static void main(String[] args)throws Exception{
        org.apache.log4j.Logger.getRootLogger().setLevel(org.apache.log4j.Level.OFF);BoundedJavaSerializationManager.install();
        check(SerializationStreamFactory.getManagerInstance("java") instanceof BoundedJavaSerializationManager,"Supported SPI not active");
        if(Arrays.asList(args).contains("--missing-cache-access")){
            try{new BoundedJavaSerializationManager().createInput(new ByteArrayInputStream(new byte[]{(byte)0xac,(byte)0xed,0,5}),LOADER);throw new AssertionError("Missing native cache access accepted");}
            catch(IOException expected){check(expected.getMessage().equals("Native stream cache cleanup is unavailable"),"Unexpected input creation failure");}
            catch(ExceptionInInitializerError expected){check(expected.getCause() instanceof java.lang.reflect.InaccessibleObjectException,"Unexpected native initialization failure");}
            System.out.println("PASS missing native input-cache access fails closed.");return;
        }
        check(read("ordinary").equals("ordinary"),"Ordinary message failed");persistentCallbacks();
        rejects(new byte[200001],"array length");Link root=new Link(),tail=root;for(int i=0;i<150;i++){tail.next=new Link();tail=tail.next;}rejects(root,"depth");
        Object[][] references=new Object[2][120000];for(int i=0;i<2;i++)for(int j=0;j<references[i].length;j++)references[i][j]=new Marker(i*120000+j);rejects(references,"reference count");
        byte[][] oversized=new byte[170][];for(int i=0;i<oversized.length;i++)oversized[i]=new byte[100000];rejects(oversized,"single-message bytes");
        try(var unregistered=new ObjectInputStream(new ByteArrayInputStream(encoded("ordinary")))){
            try{SerializationStreamFactory.getManagerInstance("java").receiveObject(unregistered,LOADER,22);throw new AssertionError("Unregistered stream bypassed accounting");}catch(InvalidClassException expected){}
        }
        System.out.println("PASS unchanged per-message depth 128, references 200,000, array 200,000 and 16 MiB byte filter budgets; unknown streams fail closed.");
    }
}
