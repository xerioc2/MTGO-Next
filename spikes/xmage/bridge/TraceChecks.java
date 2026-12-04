import java.nio.file.*;
import java.util.*;
import com.google.gson.JsonParser;

public final class TraceChecks{
    public static void main(String[] args)throws Exception{
        Path directory=Files.createTempDirectory("mtgo-m27-trace-");String session=UUID.randomUUID().toString();
        try{
            var journal=new DecisionTrace(directory,"check");
            for(int i=0;i<2100;i++)journal.record("native.callback_entered",session,UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID().toString(),i,null,i,"received",0);
            if(!journal.diagnostics().get("retained").equals(2048))throw new AssertionError("Unbounded journal");
            journal.record("native.callback_entered","SECRET_SENTINEL",null,null,null,0,null,null,"received",0);if(!journal.diagnostics().get("writeErrors").equals(1L))throw new AssertionError("Invalid metadata was not rejected without affecting gameplay");
            Path file=directory.resolve("check.ndjson");for(String line:Files.readAllLines(file)){var row=JsonParser.parseString(line).getAsJsonObject();if(row.has("prompt")||row.has("data")||row.has("choices"))throw new AssertionError("Engine payload leaked");}
            try(var stream=Files.newByteChannel(file,StandardOpenOption.WRITE)){stream.position(8L*1024*1024);stream.write(java.nio.ByteBuffer.wrap(new byte[]{10}));}
            journal.record("bridge.watchdog",session,null,null,null,99,null,null,"native_decision_missing",0);
            if(!Files.exists(directory.resolve("check.ndjson.1"))||Files.size(file)>4096)throw new AssertionError("Trace did not rotate");
            journal.gc(12,1234,987,"young_collection");
            if(!Files.readString(file).contains("heapAfterBytes"))throw new AssertionError("Missing post-GC counters");
            String game=UUID.randomUUID().toString(),player=UUID.randomUUID().toString(),decision=UUID.randomUUID().toString();
            TraceSnapshot.sent("{\"gameId\":\""+game+"\",\"sequence\":321,\"cards\":[{\"name\":\"PRIVATE_CARD_SENTINEL\"}],\"engine\":{\"sessionId\":\""+session+"\",\"playerId\":\""+player+"\",\"decision\":{\"id\":\""+decision+"\"}}}",journal);
            TraceSnapshot.sent("{\"gameId\":\""+game+"\",\"sequence\":322,\"engine\":{\"sessionId\":\""+session+"\",\"playerId\":\""+player+"\",\"decision\":null}}",journal);
            if(Files.readString(file).contains("PRIVATE_CARD_SENTINEL")||!Files.readString(file).contains("321")||!journal.diagnostics().get("writeErrors").equals(1L))throw new AssertionError("Streaming trace projection or null-decision handling failed");
            System.out.println("PASS bounded trace retention/rotation, correlation schema, secret rejection, no engine payloads and numeric GC observations.");
        }finally{try(var files=Files.list(directory)){for(Path file:files.toList())Files.delete(file);}Files.delete(directory);}
    }
}
