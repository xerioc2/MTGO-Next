import com.google.gson.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;

/** Owner, tamper, expiry and atomic replacement checks, not simulated game recovery. */
public final class RecoveryChecks {
    static void rejects(Runnable action){try{action.run();throw new AssertionError("Untrusted recovery accepted");}catch(IllegalStateException expected){if(expected.toString().contains("NATIVE_SECRET_SENTINEL"))throw new AssertionError("Secret leaked");}}
    public static void main(String[] args)throws Exception{
        Path directory=Files.createTempDirectory("mtgonext-vault-check-"),file=directory.resolve("recovery.enc");byte[] key=new byte[32];new java.security.SecureRandom().nextBytes(key);
        Instant now=Instant.parse("2026-12-04T12:00:00Z");var clock=Clock.fixed(now,ZoneOffset.UTC);var vault=new RecoveryVault(file,key,"owner-a",clock);
        try{
            var data=new JsonObject();data.addProperty("restore","NATIVE_SECRET_SENTINEL");vault.save(data);
            if(new String(Files.readAllBytes(file),StandardCharsets.ISO_8859_1).contains("NATIVE_SECRET_SENTINEL"))throw new AssertionError("Plaintext persisted");
            if(!vault.load().get("restore").getAsString().equals("NATIVE_SECRET_SENTINEL"))throw new AssertionError("Own secret did not round-trip");
            rejects(()->new RecoveryVault(file,key,"owner-b",clock).load());var otherKey=key.clone();otherKey[0]^=1;rejects(()->new RecoveryVault(file,otherKey,"owner-a",clock).load());
            rejects(()->new RecoveryVault(file,key,"owner-a",Clock.fixed(now.plusSeconds(121),ZoneOffset.UTC)).load());
            var bytes=Files.readAllBytes(file);bytes[bytes.length-1]^=1;Files.write(file,bytes);rejects(vault::load);
            vault.save(data);vault.save(data);try(var files=Files.list(directory)){if(files.count()!=1)throw new AssertionError("Temporary files accumulated");}vault.clear();
            System.out.println("PASS recovery vault: encrypted secret, owner/key binding, tamper detection, expiry, atomic replacement and cleanup.");
        }finally{Files.deleteIfExists(file);Files.delete(directory);Arrays.fill(key,(byte)0);}
    }
}
