package mage.mtgonext;

import com.google.gson.Gson;
import mage.interfaces.callback.ClientCallback;
import mage.game.events.PlayerQueryEvent;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

/** Opt-in diagnostic upstream build: metadata only, no callback data/choices/native tokens. */
public final class NativeCallbackTrace {
    private static final int CAPACITY=4096,SEGMENTS=4;
    private static final long SEGMENT_BYTES=8L*1024*1024;
    private static final Gson JSON=new Gson();
    private static final String RUNTIME=UUID.randomUUID().toString();
    private static final Path FILE;
    private static final byte[] KEY;
    private static final BlockingQueue<Map<String,Object>> JOURNAL=new ArrayBlockingQueue<>(CAPACITY);
    private static final Map<String,AtomicLong> COUNTS=new ConcurrentHashMap<>();
    private static final AtomicLong OMITTED=new AtomicLong(),ERRORS=new AtomicLong(),WRITTEN=new AtomicLong();
    private static final Map<String,Query> QUERIES=Collections.synchronizedMap(new LinkedHashMap<String,Query>(){protected boolean removeEldestEntry(Map.Entry<String,Query> e){return size()>512;}});
    private static final Map<Object,Query> CALLS=Collections.synchronizedMap(new WeakHashMap<>());
    private static final Map<Object,String> SESSIONS=Collections.synchronizedMap(new WeakHashMap<>());
    private static final ThreadLocal<Query> CURRENT=new ThreadLocal<>();
    private static final ThreadLocal<String> DELIVERY=new ThreadLocal<>();
    private static final ThreadLocal<String> BATCH=new ThreadLocal<>();
    private record Query(String id,UUID game,UUID player,String category){}
    static {
        Path file=null;byte[] key=null;
        try{String directory=System.getenv("MTGONEXT_NATIVE_TRACE_DIR"),role=System.getenv("MTGONEXT_NATIVE_TRACE_ROLE"),secret=System.getenv("MTGONEXT_NATIVE_TRACE_KEY");
            if(directory!=null&&secret!=null&&Set.of("server","client").contains(role)){
                key=Base64.getDecoder().decode(secret);if(key.length!=32)throw new IllegalArgumentException();
                Path root=Path.of(directory);Files.createDirectories(root);if(Files.isSymbolicLink(root))throw new IllegalArgumentException();file=root.resolve("native_"+role+".ndjson");
            }
        }catch(Exception failure){ERRORS.incrementAndGet();}
        FILE=file;KEY=key;
        if(FILE!=null){Thread writer=new Thread(NativeCallbackTrace::writeLoop,"native-diagnostic-writer");writer.setDaemon(true);writer.start();
            emit("native.trace_started",null,null,null,null,null,-1,-1,-1,null,"enabled");}
    }
    public static boolean enabled(){return FILE!=null;}
    public static void filterRejected(String stream,long depth,long references,long bytes,long array){
        filterRejected(stream,depth,references,bytes,array,"stream");
    }
    public static void filterRejected(String stream,long depth,long references,long bytes,long array,String scope){
        if(!enabled())return;Map<String,Object> extra=new LinkedHashMap<>();extra.put("streamId",stream);extra.put("filterScope",scope);extra.put("depth",depth);extra.put("references",references);extra.put("streamBytes",bytes);extra.put("arrayLength",array);
        String reason=depth>128?"max_depth":references>200000?"max_references":array>200000?"max_array":bytes>16777216?"max_bytes":"policy";
        emit("native.deserialization_rejected",null,null,null,null,null,-1,-1,-1,null,reason,extra);
    }
    public static String session(String value){
        if(!enabled()||value==null||value.isEmpty())return null;
        try{Mac mac=Mac.getInstance("HmacSHA256");mac.init(new SecretKeySpec(KEY,"HmacSHA256"));return HexFormat.of().formatHex(Arrays.copyOf(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)),16));}
        catch(Exception failure){ERRORS.incrementAndGet();return null;}
    }
    private static String category(){
        for(StackTraceElement f:Thread.currentThread().getStackTrace())if(f.getClassName().equals("mage.player.human.HumanPlayer")){
            if(f.getMethodName().equals("priority"))return "priority";if(f.getMethodName().equals("playManaHandling"))return "mana";
        }return "other_decision";
    }
    private static Query find(UUID game,UUID player){Query current=CURRENT.get();return current!=null&&current.game.equals(game)&&current.player.equals(player)?current:QUERIES.get(game+"/"+player);}
    public static void prepare(UUID game,UUID player){if(!enabled())return;Query q=new Query(UUID.randomUUID().toString(),game,player,category());QUERIES.put(game+"/"+player,q);CURRENT.set(q);emit("engine.query_prepared",q,null,null,null,null,-1,-1,-1,null,"prepared");}
    private static Map<String,Object> recipient(UUID player){return player==null?Map.of():Map.of("recipientPlayerId",player);}
    public static PlayerQueryEvent eventCreated(PlayerQueryEvent event){if(enabled()&&event!=null){Query q=CURRENT.get();if(q!=null&&!q.player.equals(event.getPlayerId()))q=null;emit("engine.query_created",q,null,event.getQueryType()==null?"UNKNOWN":event.getQueryType().name(),null,null,-1,-1,-1,null,"constructed",recipient(event.getPlayerId()));}return event;}
    public static void queryDispatched(UUID game,UUID player,String method){if(enabled())emit("server.query_dispatched",find(game,player),null,method,game,null,-1,-1,-1,null,"received",recipient(player));}
    public static void human(UUID game,UUID player,String stage,String status){if(!enabled())return;Query q=find(game,player);CURRENT.set(q);emit(stage,q,null,null,null,null,-1,-1,-1,null,status);}
    public static void reply(UUID player,String kind,boolean open,String status){if(!enabled())return;Query q=null;synchronized(QUERIES){for(Query candidate:QUERIES.values())if(candidate.player.equals(player))q=candidate;}emit("engine.response_"+status,q,null,kind,null,null,-1,-1,-1,null,open?"open":"closed");}
    public static void assigned(UUID game,UUID player,String method,boolean present){if(!enabled())return;Query q=find(game,player);CURRENT.set(q);emit("server.player_assigned",q,null,method,null,null,-1,-1,-1,null,present?"assigned":"missing_game_session");}
    public static void gameSession(UUID game,UUID player,String method,boolean killed,boolean present){if(!enabled())return;Query q=find(game,player);CURRENT.set(q);emit("server.game_session",q,null,method,null,null,-1,-1,-1,null,killed?"killed":present?"user_present":"user_absent");}
    public static void constructed(ClientCallback call){if(!enabled())return;Query q=CURRENT.get();if(q!=null&&q.game.equals(call.getObjectId()))CALLS.put(call,q);emitCall("native.callback_constructed",q,null,call,-1,-1,-1,null,"constructed");}
    public static void register(Object queue,String nativeSession){if(enabled()){String ref=session(nativeSession);if(ref!=null)SESSIONS.put(queue,ref);}}
    public static void userTarget(String nativeSession,ClientCallback call,boolean connected,boolean present){if(enabled())emitCall("native.user_target",CALLS.get(call),session(nativeSession),call,-1,-1,-1,null,!connected?"disconnected_user":present?"session_present":"session_missing");}
    public static void queue(String stage,Object queue,ClientCallback call,int important,int normal,Boolean valid,String status){if(!enabled())return;emitCall(stage,CALLS.get(call),SESSIONS.get(queue),call,important+normal,important,normal,valid,status);}
    public static void server(String stage,Object queue,ClientCallback call,int depth,boolean valid,String status){if(!enabled())return;emitCall(stage,call==null?null:CALLS.get(call),SESSIONS.get(queue),call,depth,-1,-1,valid,status);}
    public static void sdkBatch(boolean started){if(enabled()){if(started)BATCH.set(UUID.randomUUID().toString());else BATCH.remove();}}
    public static void sdk(String stage,String nativeSession,ClientCallback call,int depth,String status){if(!enabled())return;String ref=session(nativeSession);DELIVERY.set(ref);emitCall(stage,null,ref,call,depth,-1,-1,null,status);}
    public static void sdkFailure(String nativeSession,ClientCallback failed,List<ClientCallback> batch,Exception failure){
        if(!enabled())return;
        try{
            Map<String,Object> extra=new LinkedHashMap<>();if(BATCH.get()!=null)extra.put("batchId",BATCH.get());
            String type=failure.getClass().getName();extra.put("exceptionType",type.matches("java\\.(lang|util|io)\\.[A-Za-z0-9$]+")?type:"other_exception");
            List<String> frames=new ArrayList<>();for(StackTraceElement frame:failure.getStackTrace()){
                String owner=frame.getClassName();if(owner.equals("HeadlessBridge")||owner.startsWith("HeadlessBridge$")||Set.of("DecisionProtocol","DecisionSelections","TraceSnapshot","mage.remote.SessionImpl$CallbackHandler").contains(owner))frames.add(owner+"."+frame.getMethodName()+":"+frame.getLineNumber());if(frames.size()==8)break;
            }extra.put("codeFrames",frames);
            emit("native.sdk_batch_exception",null,session(nativeSession),failed==null||failed.getMethod()==null?null:failed.getMethod().name(),failed==null?null:failed.getObjectId(),failed==null?null:failed.getMessageId(),batch.size(),-1,-1,null,"exception",extra);
            boolean after=false;for(ClientCallback call:batch){if(after)emitCall("native.sdk_batch_abandoned",null,session(nativeSession),call,batch.size(),-1,-1,null,"prior_callback_exception");if(call==failed)after=true;}
        }catch(Exception diagnosticFailure){ERRORS.incrementAndGet();}
    }
    public static void bridge(String stage,String nativeSession,String generation,ClientCallback call){if(!enabled())return;Map<String,Object> extra=new LinkedHashMap<>();if(validUuid(generation))extra.put("publicGeneration",generation);emit(stage,null,session(nativeSession),call==null||call.getMethod()==null?null:call.getMethod().name(),call==null?null:call.getObjectId(),call==null?null:call.getMessageId(),-1,-1,-1,null,"observed",extra);}
    private static boolean validUuid(String value){try{return UUID.fromString(value).toString().equals(value);}catch(Exception e){return false;}}
    private static void emitCall(String stage,Query query,String ref,ClientCallback call,int depth,int important,int normal,Boolean valid,String status){
        emit(stage,query,ref,call==null||call.getMethod()==null?null:call.getMethod().name(),call==null?null:call.getObjectId(),call==null?null:call.getMessageId(),depth,important,normal,valid,status,stage.startsWith("native.sdk")&&BATCH.get()!=null?Map.of("batchId",BATCH.get()):Map.of());
    }
    private static void emit(String stage,Query q,String ref,String method,UUID game,Integer callback,int depth,int important,int normal,Boolean valid,String status){emit(stage,q,ref,method,game,callback,depth,important,normal,valid,status,Map.of());}
    private static void emit(String stage,Query q,String ref,String method,UUID game,Integer callback,int depth,int important,int normal,Boolean valid,String status,Map<String,Object> extra){
        if(!enabled())return;
        try{
            if(!stage.matches("[a-z][a-z0-9_.]{1,80}")||!status.matches("[a-z][a-z0-9_]{0,80}")||(method!=null&&!method.matches("[A-Z][A-Z0-9_]{0,80}"))){ERRORS.incrementAndGet();return;}
            String counter=stage+"/"+(method==null?"none":method)+"/"+status;
            if(COUNTS.size()<2048||COUNTS.containsKey(counter))COUNTS.computeIfAbsent(counter,k->new AtomicLong()).incrementAndGet();else OMITTED.incrementAndGet();
            Map<String,Object> row=new LinkedHashMap<>();row.put("at",Instant.now().toString());row.put("monotonicNs",System.nanoTime());row.put("runtimeId",RUNTIME);row.put("stage",stage);row.put("status",status);row.put("threadId",Thread.currentThread().threadId());if(valid!=null)row.put("sessionValid",valid);
            if(q!=null){row.put("queryId",q.id);row.put("gameId",q.game);row.put("playerId",q.player);row.put("category",q.category);}else if(game!=null)row.put("gameId",game);
            if(ref!=null)row.put("sessionRef",ref);if(method!=null)row.put("method",method);if(callback!=null)row.put("callbackId",callback);if(depth>=0)row.put("queueDepth",depth);if(important>=0)row.put("importantDepth",important);if(normal>=0)row.put("normalDepth",normal);row.putAll(extra);
            if(!JOURNAL.offer(row))OMITTED.incrementAndGet();
        }catch(Exception failure){ERRORS.incrementAndGet();}
    }
    public static Map<String,Object> diagnostics(){Map<String,Object> result=new LinkedHashMap<>();result.put("enabled",enabled());result.put("runtimeId",RUNTIME);result.put("written",WRITTEN.get());result.put("omitted",OMITTED.get());result.put("errors",ERRORS.get());result.put("journalQueueDepth",JOURNAL.size());result.put("pendingQueries",QUERIES.size());Map<String,Long> counters=new TreeMap<>();COUNTS.forEach((k,v)->counters.put(k,v.get()));result.put("counters",counters);return result;}
    private static void writeLoop(){long lastStats=0;while(true){try{
        Map<String,Object> row=JOURNAL.poll(250,TimeUnit.MILLISECONDS);
        if(row!=null){if(Files.exists(FILE)&&Files.size(FILE)>=SEGMENT_BYTES)for(int i=SEGMENTS-1;i>=1;i--){Path from=i==1?FILE:Path.of(FILE+"."+(i-1));if(Files.exists(from))Files.move(from,Path.of(FILE+"."+i),StandardCopyOption.REPLACE_EXISTING);}
            Files.writeString(FILE,JSON.toJson(row)+"\n",StandardCharsets.UTF_8,StandardOpenOption.CREATE,StandardOpenOption.APPEND);WRITTEN.incrementAndGet();}
        if(System.nanoTime()-lastStats>TimeUnit.SECONDS.toNanos(2)){Path stats=Path.of(FILE+".stats.json"),temp=Path.of(stats+".tmp");Files.writeString(temp,JSON.toJson(diagnostics()),StandardCharsets.UTF_8);Files.move(temp,stats,StandardCopyOption.REPLACE_EXISTING,StandardCopyOption.ATOMIC_MOVE);lastStats=System.nanoTime();}
    }catch(Exception failure){ERRORS.incrementAndGet();}}}
}
