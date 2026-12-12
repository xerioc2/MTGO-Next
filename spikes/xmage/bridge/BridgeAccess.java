import com.sun.net.httpserver.HttpExchange;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;

/** All routes, including reads and shutdown, require the per-launch backend credential. */
final class BridgeAccess {
    private final byte[] expected;
    private final int port;private final boolean multiplayer;
    BridgeAccess(String token){this(token,5280,false);}
    BridgeAccess(String token,int port,boolean multiplayer){if(token==null||!token.matches("[A-Za-z0-9_-]{43}")||port<1024||port>65535)throw new IllegalArgumentException("Missing or invalid ephemeral bridge credential");expected=("Bearer "+token).getBytes(StandardCharsets.US_ASCII);this.port=port;this.multiplayer=multiplayer;}
    boolean authenticated(String header){return header!=null&&MessageDigest.isEqual(expected,header.getBytes(StandardCharsets.US_ASCII));}
    int check(HttpExchange e){
        if(!e.getRemoteAddress().getAddress().isLoopbackAddress() || e.getRequestHeaders().containsKey("Origin"))return 403;
        if(e.getRequestHeaders().getOrDefault("Authorization",java.util.List.of()).size()!=1 || !authenticated(e.getRequestHeaders().getFirst("Authorization")))return 401;
        if(!("127.0.0.1:"+port).equals(e.getRequestHeaders().getFirst("Host")))return 403;
        if(e.getRequestURI().getRawQuery()!=null)return 400;
        String path=e.getRequestURI().getPath();
        if(!Set.of("/state","/events","/commands","/choices","/requests","/privacy","/priority","/triggers","/shutdown","/match","/limited","/draft","/sideboard","/diagnostics","/capabilities","/validate-deck","/recover","/test/miss-next-decision","/test/decision-fault").contains(path)&&!(multiplayer&&path.equals("/multiplayer")))return 404;
        boolean write=path.equals("/validate-deck")||path.equals("/commands")||path.equals("/choices")||path.equals("/requests")||path.equals("/privacy")||path.equals("/priority")||path.equals("/triggers")||path.equals("/shutdown")||path.equals("/sideboard")||path.equals("/recover")||path.equals("/test/miss-next-decision")||path.equals("/test/decision-fault")||((path.equals("/multiplayer")||path.equals("/match")||path.equals("/limited")||path.equals("/draft"))&&e.getRequestMethod().equals("POST"));
        if(!e.getRequestMethod().equals(write?"POST":"GET"))return 405;
        if(write&&!"application/json".equalsIgnoreCase(String.valueOf(e.getRequestHeaders().getFirst("Content-Type")).split(";")[0].trim()))return 415;
        if(write&&e.getRequestHeaders().getFirst("Content-Length")!=null){
            try{if(Long.parseLong(e.getRequestHeaders().getFirst("Content-Length"))>(path.equals("/match")||path.equals("/multiplayer")||path.equals("/validate-deck")?131072:8192))return 413;}catch(NumberFormatException invalid){return 400;}
        }
        return 0;
    }
}
