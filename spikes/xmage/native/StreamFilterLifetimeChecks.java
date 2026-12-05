import java.io.*;
import org.jboss.remoting.serialization.impl.java.JavaSerializationManager;

/** Deterministic repeated remoting-frame experiment, not a Magic game or legal action. */
public final class StreamFilterLifetimeChecks {
    public static void main(String[] args)throws Exception{
        org.apache.log4j.Logger.getRootLogger().setLevel(org.apache.log4j.Level.OFF);
        var manager=new JavaSerializationManager();var bytes=new ByteArrayOutputStream();
        try(var output=manager.createOutput(bytes)){for(int i=0;i<220;i++)manager.sendObject(output,new byte[100000],22);}
        int received=0;boolean rejected=false;
        try(var input=manager.createInput(new ByteArrayInputStream(bytes.toByteArray()),StreamFilterLifetimeChecks.class.getClassLoader())){
            for(;received<220;received++){byte[] payload=(byte[])manager.receiveObject(input,StreamFilterLifetimeChecks.class.getClassLoader(),22);if(payload.length!=100000)throw new AssertionError("Payload changed");}
        }catch(InvalidClassException expected){rejected=true;}
        if(!rejected||received<100||received>=220)throw new AssertionError("Lifetime-filter hypothesis not reproduced: "+received);
        System.out.println("OBSERVED original JBoss persistent serialization stream rejects valid frame "+(received+1)+" after "+received+" individually bounded 100,000-byte arrays; total encoded bytes="+bytes.size()+". This alone does not establish the live callback root cause.");
    }
}
