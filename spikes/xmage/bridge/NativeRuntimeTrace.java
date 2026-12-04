import java.lang.management.ManagementFactory;
import javax.management.NotificationEmitter;
import com.sun.management.GarbageCollectionNotificationInfo;
import javax.management.openmbean.CompositeData;
import org.apache.log4j.*;
import org.apache.log4j.spi.LoggingEvent;

/** Read-only JVM/log metadata. Never installs an engine hook or inspects game objects. */
final class NativeRuntimeTrace {
    static void install(){install("engine");}
    static void install(String role){
        var trace=DecisionTrace.environment(role);if(!trace.enabled())return;
        trace.record("engine.trace_started",null,null,null,null,0,null,null,"enabled",0);
        for(var bean:ManagementFactory.getGarbageCollectorMXBeans())if(bean instanceof NotificationEmitter emitter)emitter.addNotificationListener((notification,handback)->{
            if(GarbageCollectionNotificationInfo.GARBAGE_COLLECTION_NOTIFICATION.equals(notification.getType())){
                var info=GarbageCollectionNotificationInfo.from((CompositeData)notification.getUserData());
                var gc=info.getGcInfo();
                long before=gc.getMemoryUsageBeforeGc().entrySet().stream().filter(e->e.getKey().startsWith("G1 ")).mapToLong(e->e.getValue().getUsed()).sum(),after=gc.getMemoryUsageAfterGc().entrySet().stream().filter(e->e.getKey().startsWith("G1 ")).mapToLong(e->e.getValue().getUsed()).sum();
                trace.gc(gc.getDuration(),before,after,info.getGcName().contains("Young")?"young_collection":"old_collection_cycle");
            }
        },null,null);
        Logger.getRootLogger().addAppender(new AppenderSkeleton(){
            protected void append(LoggingEvent event){
                if(event.getLevel().isGreaterOrEqual(Level.WARN)){
                    // Do not copy logger messages, throwables, usernames, session IDs or arguments.
                    String rendered=event.getRenderedMessage();String code=rendered!=null&&rendered.contains("CALLBACKS QUEUE")?"callback_queue_warning":event.getLevel().isGreaterOrEqual(Level.ERROR)?"native_error":"native_warning";
                    trace.record("engine.log_signal",null,null,null,null,0,null,null,code,1);
                }
            }
            public boolean requiresLayout(){return false;}
            public void close(){}
        });
    }
}
