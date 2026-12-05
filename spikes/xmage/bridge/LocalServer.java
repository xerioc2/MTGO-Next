import java.security.SecureRandom;
import java.util.Base64;

/** Starts unchanged XMage with no blank admin credential, no password-bypass test mode, no secret arguments. */
public final class LocalServer {
    public static void main(String[] args){
        byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);
        System.setProperty("xmage.adminPassword",Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
        System.setProperty("xmage.testMode","false");
        System.setProperty("h2.bindAddress","127.0.0.1");
        SerializationProbe.install();BoundedJavaSerializationManager.install();NativeRuntimeTrace.install();
        String diagnosticPlugin=System.getenv("MTGONEXT_NATIVE_PLUGIN_CLASSES");
        if(diagnosticPlugin!=null)try{mage.server.util.PluginUtil.classLoader.addURL(java.nio.file.Path.of(diagnosticPlugin).toUri().toURL());}
        catch(java.net.MalformedURLException failure){throw new IllegalStateException("Diagnostic plugin path invalid",failure);}
        mage.server.Main.main(new String[0]);
    }
}
