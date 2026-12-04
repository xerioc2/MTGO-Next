import java.io.*;
public final class SerializationChecks {
    static Object roundTrip(Object value)throws Exception{
        var bytes=new ByteArrayOutputStream();try(var out=new ObjectOutputStream(bytes)){out.writeObject(value);}
        try(var in=new ObjectInputStream(new ByteArrayInputStream(bytes.toByteArray()))){return in.readObject();}
    }
    public static void main(String[] args)throws Exception{
        if(!"safe".equals(roundTrip("safe")))throw new AssertionError("Basic serialization broken");
        try{roundTrip(new byte[200001]);throw new AssertionError("Oversized array admitted");}catch(InvalidClassException expected){}
        System.out.println("PASS serialization resource filter: ordinary object allowed, oversized array rejected. No gadget-sandbox claim.");
    }
}
