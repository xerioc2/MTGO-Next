import java.io.ObjectInputFilter;
import java.util.UUID;
import mage.mtgonext.NativeCallbackTrace;

/** Diagnostic-only public JDK filter factory. Every original verdict is preserved. */
final class SerializationProbe {
    interface RelativeMetrics {ObjectInputFilter.FilterInfo metrics(ObjectInputFilter.FilterInfo raw);}
    static boolean isEffective(ObjectInputFilter actual,ObjectInputFilter expected){return actual==expected||actual instanceof Observed observed&&observed.delegate==expected;}
    static void install(){
        if(!NativeCallbackTrace.enabled())return;
        var original=ObjectInputFilter.Config.getSerialFilterFactory();
        ObjectInputFilter.Config.setSerialFilterFactory((current,requested)->{
            ObjectInputFilter selected=original.apply(current,requested);
            return selected==null||selected instanceof Observed?selected:new Observed(selected);
        });
    }
    private static final class Observed implements ObjectInputFilter {
        private final ObjectInputFilter delegate;private final String stream=UUID.randomUUID().toString();
        Observed(ObjectInputFilter delegate){this.delegate=delegate;}
        public Status checkInput(FilterInfo info){
            Status result=delegate.checkInput(info);
            if(result==Status.REJECTED){boolean framed=delegate instanceof RelativeMetrics;FilterInfo metrics=framed?((RelativeMetrics)delegate).metrics(info):info;NativeCallbackTrace.filterRejected(stream,metrics.depth(),metrics.references(),metrics.streamBytes(),metrics.arrayLength(),framed?"remoting_frame":"stream");}
            return result;
        }
    }
}
