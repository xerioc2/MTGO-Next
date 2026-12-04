import com.google.gson.*;
import javax.crypto.Cipher;
import javax.crypto.spec.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;

/** Encrypted owner-bound native recovery metadata, never a game-state or action replay log. */
final class RecoveryVault {
    private static final byte[] HEADER="MTGN26".getBytes(StandardCharsets.US_ASCII);
    private static final int LIMIT=262144;
    private final Path path;
    private final byte[] key,aad;
    private final String owner;
    private final Clock clock;
    RecoveryVault(Path path,byte[] key,String owner){
        this(path,key,owner,Clock.systemUTC());
    }
    RecoveryVault(Path path,byte[] key,String owner,Clock clock){
        if(key.length!=32||owner==null||owner.isBlank())throw new IllegalArgumentException("Invalid recovery owner/key");
        this.path=path.toAbsolutePath().normalize();this.key=key.clone();this.owner=owner;this.clock=clock;
        this.aad=("MTGO Next recovery v1|"+owner).getBytes(StandardCharsets.UTF_8);
    }
    static RecoveryVault environment(){
        String encoded=System.getenv("MTGONEXT_RECOVERY_KEY"),root=System.getenv("MTGONEXT_RECOVERY_PATH");
        if(encoded==null||root==null)return null;
        return new RecoveryVault(Path.of(root),Base64.getDecoder().decode(encoded),System.getenv("MTGONEXT_RECOVERY_OWNER"));
    }
    boolean exists(){return Files.exists(path,LinkOption.NOFOLLOW_LINKS);}
    synchronized void save(JsonObject value){
        checkPath();value=value.deepCopy();value.addProperty("schema",1);value.addProperty("owner",owner);value.addProperty("savedUtc",clock.millis());
        byte[] plain=value.toString().getBytes(StandardCharsets.UTF_8);if(plain.length>LIMIT)throw new IllegalArgumentException("Recovery metadata exceeds bound");
        Path temp=null;
        try{
            byte[] iv=new byte[12];new SecureRandom().nextBytes(iv);var cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));cipher.updateAAD(aad);
            byte[] encrypted=cipher.doFinal(plain),bytes=new byte[HEADER.length+iv.length+encrypted.length];
            System.arraycopy(HEADER,0,bytes,0,HEADER.length);System.arraycopy(iv,0,bytes,HEADER.length,iv.length);System.arraycopy(encrypted,0,bytes,HEADER.length+iv.length,encrypted.length);
            temp=Files.createTempFile(path.getParent(),"recovery-",".tmp");Files.write(temp,bytes,StandardOpenOption.TRUNCATE_EXISTING);
            Files.move(temp,path,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
        }catch(Exception error){throw new IllegalStateException("Unable to protect native recovery metadata");}
        finally{Arrays.fill(plain,(byte)0);if(temp!=null)try{Files.deleteIfExists(temp);}catch(Exception ignored){}}
    }
    synchronized JsonObject load(){
        checkPath();
        try{
            if(Files.size(path)>LIMIT+64)throw new IllegalStateException();byte[] bytes;
            try(var input=Files.newInputStream(path,LinkOption.NOFOLLOW_LINKS)){bytes=input.readNBytes(LIMIT+65);}
            if(bytes.length<HEADER.length+12+16||bytes.length>LIMIT+64||!Arrays.equals(HEADER,Arrays.copyOf(bytes,HEADER.length)))throw new IllegalStateException();
            var cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,Arrays.copyOfRange(bytes,HEADER.length,HEADER.length+12)));cipher.updateAAD(aad);
            byte[] plain=cipher.doFinal(Arrays.copyOfRange(bytes,HEADER.length+12,bytes.length));JsonObject value;
            try{value=JsonParser.parseString(new String(plain,StandardCharsets.UTF_8)).getAsJsonObject();}finally{Arrays.fill(plain,(byte)0);}
            long age=clock.millis()-value.get("savedUtc").getAsLong();
            if(value.get("schema").getAsInt()!=1||!owner.equals(value.get("owner").getAsString())||age<0||age>120000)throw new IllegalStateException();
            return value;
        }catch(Exception error){throw new IllegalStateException("Recovery data is unavailable, expired, damaged or belongs to another owner. No native session was attached.");}
    }
    synchronized void clear(){checkPath();try{Files.deleteIfExists(path);}catch(Exception error){throw new IllegalStateException("Unable to remove owned recovery metadata");}}
    private void checkPath(){if(Files.isSymbolicLink(path)||Files.isSymbolicLink(path.getParent()))throw new IllegalStateException("Recovery path must be an owned regular file");}
}
