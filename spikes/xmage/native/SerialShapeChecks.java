import java.io.ObjectStreamClass;
import java.net.*;
import java.nio.file.*;
import java.util.*;

/** Offline compatibility check against original and diagnostic class loaders. No engine objects are serialized. */
public final class SerialShapeChecks {
    public static void main(String[] args)throws Exception{
        Path server=Path.of(args[0]),classes=Path.of(args[1]);var urls=new ArrayList<URL>();
        for(String folder:List.of("lib","plugins"))try(var files=Files.list(server.resolve(folder))){for(Path file:files.filter(p->p.toString().endsWith(".jar")).sorted().toList())urls.add(file.toUri().toURL());}
        var modified=new ArrayList<>(urls);modified.addFirst(classes.toUri().toURL());int checked=0;
        try(var original=new URLClassLoader(urls.toArray(URL[]::new),ClassLoader.getPlatformClassLoader());var diagnostic=new URLClassLoader(modified.toArray(URL[]::new),ClassLoader.getPlatformClassLoader())){
            for(String name:List.of("mage.interfaces.callback.ClientCallback","mage.game.events.PlayerQueryEventSource","mage.player.human.HumanPlayer","mage.server.Session","mage.server.User","mage.server.game.GameController","mage.server.game.GameSessionPlayer","mage.remote.SessionImpl")){
                var a=ObjectStreamClass.lookup(Class.forName(name,false,original));var b=ObjectStreamClass.lookup(Class.forName(name,false,diagnostic));
                if(a==null||b==null){if(a!=b)throw new AssertionError("Serialization kind changed: "+name);continue;}
                if(a.getSerialVersionUID()!=b.getSerialVersionUID())throw new AssertionError("serialVersionUID changed: "+name);
                if(!Arrays.toString(a.getFields()).equals(Arrays.toString(b.getFields())))throw new AssertionError("Serialized fields changed: "+name);checked++;
            }
        }System.out.println("PASS original/diagnostic serialVersionUID and serialized-field shape: "+checked+" serializable native classes; no engine serialization exposed.");
    }
}
