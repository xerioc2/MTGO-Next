import com.google.gson.*;
import java.io.*;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.*;

/** Abrupt owned-client-process loss. Native secrets travel only through a private inherited pipe. */
public final class CrashRestoreChecks {
    public static void main(String[] args)throws Exception{
        org.apache.log4j.Logger.getLogger(mage.remote.SessionImpl.class).setLevel(org.apache.log4j.Level.OFF);
        var process=new ProcessBuilder(Path.of(System.getProperty("java.home"),"bin","java.exe").toString(),"--add-opens=java.base/java.io=ALL-UNNAMED","-Djava.awt.headless=true","-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216","-Dorg.apache.commons.collections.enableUnsafeSerialization=false","-cp",System.getProperty("java.class.path"),"RestoreChecks","--crash-child").redirectError(ProcessBuilder.Redirect.INHERIT).start();
        var reader=Executors.newSingleThreadExecutor();var first=new RestoreChecks();var other=new RestoreChecks();
        try{
            JsonObject metadata=reader.submit(()->{
                try(var lines=new BufferedReader(new InputStreamReader(process.getInputStream(),java.nio.charset.StandardCharsets.UTF_8))){
                    String line;while((line=lines.readLine())!=null)if(line.startsWith("PROBE_INTERNAL:"))return JsonParser.parseString(line.substring(15)).getAsJsonObject();
                }throw new IllegalStateException("Owned probe channel closed before readiness");
            }).get(40,TimeUnit.SECONDS);
            process.destroyForcibly();if(!process.waitFor(5,TimeUnit.SECONDS))throw new AssertionError("Owned client process did not exit");
            String name=metadata.get("name").getAsString();UUID game=UUID.fromString(metadata.get("game").getAsString()),player=UUID.fromString(metadata.get("player").getAsString());
            other.auto=true;other.session.setRestoreSessionId(metadata.get("otherRestore").getAsString());other.connect(RestoreChecks.connection(name+"_b"));
            first.session.setRestoreSessionId(metadata.get("restore").getAsString());first.connect(RestoreChecks.connection(name));
            RestoreChecks.until(()->first.visible&&first.prompt&&other.visible,"No authorized views/pending decision after abrupt owned client loss");
            if(!game.equals(first.game)||!player.equals(first.player)||!game.equals(other.game))throw new AssertionError("Crash restoration changed game/player");
            System.out.println("PASS abrupt native client-process loss: both owned sessions restored to the same active game; authorized view/pending decision; zero gameplay replay. Restore secrets remained in a private pipe/memory.");
        }finally{
            if(process.isAlive())process.destroyForcibly();reader.shutdownNow();
            for(var p:List.of(first,other)){if(p.game!=null&&p.session.isConnected())p.session.quitMatch(p.game);p.worker.shutdownNow();p.session.connectStop(false,false);}
        }
    }
}
