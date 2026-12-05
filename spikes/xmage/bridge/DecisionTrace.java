import com.google.gson.Gson;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;

/** Optional scalar-only journal. No prompts, payloads, choices, credentials or internal engine objects. */
final class DecisionTrace {
    private static final Gson JSON=new Gson();
    private static final int MAX_ROWS=2048,SEGMENTS=4;
    private static final long SEGMENT_BYTES=8L*1024*1024;
    private final Path file;
    private final ArrayDeque<Map<String,Object>> rows=new ArrayDeque<>();
    private long written,errors;
    DecisionTrace(Path directory,String role){
        file=directory==null?null:directory.resolve(role+".ndjson");
        if(directory!=null)try{Files.createDirectories(directory);if(Files.isSymbolicLink(directory))throw new IllegalArgumentException("Trace directory must be regular");}catch(java.io.IOException e){throw new IllegalStateException("Trace directory unavailable");}
    }
    static DecisionTrace environment(String role){String path=System.getenv("MTGONEXT_DECISION_TRACE_DIR");return new DecisionTrace(path==null||path.isBlank()?null:Path.of(path),role);}
    boolean enabled(){return file!=null;}
    synchronized void record(String stage,String session,UUID game,UUID player,String decision,long revision,String command,Integer callback,String status,int count){
        if(!enabled())return;
        if(!stage.matches("[a-z_.]{1,64}")||!status.matches("[a-z_]{1,64}")||!id(session)||!id(decision)||!id(command)){errors++;return;}
        var row=new LinkedHashMap<String,Object>();row.put("at",Instant.now().toString());row.put("stage",stage);row.put("sessionId",session);row.put("gameId",game);row.put("playerId",player);row.put("decisionId",decision);row.put("revision",revision);row.put("commandId",command);row.put("nativeCallbackId",callback);row.put("status",status);row.put("count",count);row.put("threadId",Thread.currentThread().threadId());
        append(row);
    }
    synchronized void gc(long duration,long heapBefore,long heapAfter,String status){
        if(!enabled())return;
        var row=new LinkedHashMap<String,Object>();row.put("at",Instant.now().toString());row.put("stage","runtime.gc_completed");row.put("status",status);row.put("durationMs",duration);row.put("heapBeforeBytes",heapBefore);row.put("heapAfterBytes",heapAfter);append(row);
    }
    private void append(Map<String,Object> row){
        row.put("monotonicNs",System.nanoTime());rows.addLast(row);if(rows.size()>MAX_ROWS)rows.removeFirst();
        try{
            if(Files.exists(file)&&Files.size(file)>=SEGMENT_BYTES){for(int i=SEGMENTS-1;i>=1;i--){Path from=i==1?file:Path.of(file+"."+(i-1)),to=Path.of(file+"."+i);if(Files.exists(from))Files.move(from,to,StandardCopyOption.REPLACE_EXISTING);}}
            Files.writeString(file,JSON.toJson(row)+"\n",StandardCharsets.UTF_8,StandardOpenOption.CREATE,StandardOpenOption.APPEND);written++;
        }catch(java.io.IOException e){errors++;}
    }
    synchronized Map<String,Object> diagnostics(){return Map.of("enabled",enabled(),"retained",rows.size(),"capacity",MAX_ROWS,"written",written,"writeErrors",errors,"segmentBytes",SEGMENT_BYTES,"segments",SEGMENTS);}
    synchronized void failed(){errors++;}
    private static boolean id(String id){if(id==null)return true;try{return UUID.fromString(id).toString().equals(id);}catch(IllegalArgumentException e){return false;}}
}
