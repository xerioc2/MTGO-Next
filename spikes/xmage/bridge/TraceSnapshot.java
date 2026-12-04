import com.google.gson.stream.*;
import java.io.StringReader;
import java.util.UUID;

/** Reads only public correlation fields; skips all cards/logs/choices without building another object graph. */
final class TraceSnapshot {
    static void sent(String json,DecisionTrace trace){
        if(!trace.enabled())return;
        String session=null,game=null,player=null,decision=null;long revision=0;
        try(var reader=new JsonReader(new StringReader(json))){
            reader.beginObject();while(reader.hasNext())switch(reader.nextName()){
                case "gameId"->game=reader.nextString();case "sequence"->revision=reader.nextLong();
                case "engine"->{reader.beginObject();while(reader.hasNext())switch(reader.nextName()){
                    case "sessionId"->session=reader.nextString();case "playerId"->player=reader.nextString();
                    case "decision"->{if(reader.peek()==JsonToken.NULL)reader.nextNull();else{reader.beginObject();while(reader.hasNext()){if(reader.nextName().equals("id"))decision=reader.nextString();else reader.skipValue();}reader.endObject();}}
                    default->reader.skipValue();
                }reader.endObject();}
                default->reader.skipValue();
            }reader.endObject();
            trace.record("bridge.sse_sent",session,game==null?null:UUID.fromString(game),player==null?null:UUID.fromString(player),decision,revision,null,null,"written",0);
        }catch(Exception error){trace.failed();}
    }
}
