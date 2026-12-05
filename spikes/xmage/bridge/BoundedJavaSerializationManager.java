import java.io.*;
import java.util.*;
import org.jboss.remoting.loading.ObjectInputStreamWithClassLoader;
import org.jboss.remoting.serialization.SerializationStreamFactory;
import org.jboss.remoting.serialization.impl.java.JavaSerializationManager;

/** Same Java wire format; the existing resource policy applies to each complete remoting message. */
public final class BoundedJavaSerializationManager extends JavaSerializationManager {
    private static final Map<ObjectInputStream,FrameFilter> FILTERS=Collections.synchronizedMap(new WeakHashMap<>());
    public static void install(){
        if(ObjectInputFilter.Config.getSerialFilter()==null)throw new IllegalStateException("Native deserialization resource policy is required");
        try{
            SerializationStreamFactory.setManagerClassName("java",BoundedJavaSerializationManager.class.getName());
            SerializationStreamFactory.setManagerClassName("default",BoundedJavaSerializationManager.class.getName());
            if(!(SerializationStreamFactory.getManagerInstance("java") instanceof BoundedJavaSerializationManager))throw new IllegalStateException("Native serialization registration failed");
        }catch(ReflectiveOperationException|IOException failure){throw new IllegalStateException("Native serialization policy could not be installed",failure);}
    }
    @Override public ObjectInputStream createInput(InputStream input,ClassLoader loader)throws IOException{
        ObjectInputStream stream=new ClearingInput(input,loader);
        ObjectInputFilter policy=ObjectInputFilter.Config.getSerialFilter();if(policy==null)throw new InvalidClassException("Missing native resource policy");
        FrameFilter filter=new FrameFilter(policy);stream.setObjectInputFilter(filter);
        if(!SerializationProbe.isEffective(stream.getObjectInputFilter(),filter))throw new InvalidClassException("Unsupported native filter factory");
        FILTERS.put(stream,filter);return stream;
    }
    @Override public ObjectInputStream createRegularInput(InputStream input)throws IOException{return createInput(input,null);}
    private static final class ClearingInput extends ObjectInputStreamWithClassLoader {
        ClearingInput(InputStream input,ClassLoader loader)throws IOException{
            super(input,loader);
            // The upstream public clearCache method uses the launcher's existing java.io opening.
            // Refuse message-relative budgets if its handle-table cleanup is unavailable.
            if(clearMethod==null||!clearMethod.canAccess(this))throw new IOException("Native stream cache cleanup is unavailable");
        }
    }
    @Override public Object receiveObject(InputStream input,ClassLoader loader,int version)throws IOException,ClassNotFoundException{
        ObjectInputStream stream=input instanceof ObjectInputStream existing?existing:createInput(input,loader);
        FrameFilter filter=FILTERS.get(stream);if(filter==null||!(stream instanceof ObjectInputStreamWithClassLoader))throw new InvalidClassException("Unregistered native input stream");
        filter.begin();try{return super.receiveObject(stream,loader,version);}
        finally{filter.end();((ObjectInputStreamWithClassLoader)stream).clearCache();}
    }
    private static final class FrameFilter implements ObjectInputFilter,SerializationProbe.RelativeMetrics {
        private final ObjectInputFilter policy;
        private long lastReferences,lastBytes,baseReferences,baseBytes;private boolean active;
        FrameFilter(ObjectInputFilter policy){this.policy=policy;}
        synchronized void begin()throws IOException{if(active)throw new IOException("Concurrent native frame read");baseReferences=lastReferences;baseBytes=lastBytes;active=true;}
        synchronized void end(){active=false;}
        public synchronized Status checkInput(FilterInfo raw){
            if(!active)return Status.REJECTED;
            if(raw.references()<lastReferences||raw.streamBytes()<lastBytes)return Status.REJECTED;
            lastReferences=raw.references();lastBytes=raw.streamBytes();return policy.checkInput(metrics(raw));
        }
        public synchronized FilterInfo metrics(FilterInfo raw){return new RelativeInfo(raw,baseReferences,baseBytes);}
    }
    private record RelativeInfo(ObjectInputFilter.FilterInfo raw,long referencesBefore,long bytesBefore) implements ObjectInputFilter.FilterInfo {
        public Class<?> serialClass(){return raw.serialClass();}public long arrayLength(){return raw.arrayLength();}public long depth(){return raw.depth();}
        public long references(){return raw.references()-referencesBefore;}public long streamBytes(){return raw.streamBytes()-bytesBefore;}
    }
}
