import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import jdk.internal.org.objectweb.asm.*;

/** Offline instruction/signature comparison; no agent, injection or running JVM access. */
public final class BytecodeAudit {
    static String compilerNullCheck(String code){if(code==null)return null;return code
        .replace("[89]\n[182, java/lang/Object, getClass, ()Ljava/lang/Class;, false]\n[87]","[COMPILER_RECEIVER_NULL_CHECK]")
        .replace("[89]\n[184, java/util/Objects, requireNonNull, (Ljava/lang/Object;)Ljava/lang/Object;, false]\n[87]","[COMPILER_RECEIVER_NULL_CHECK]");}
    static boolean critical(String name,String method){
        if(name.equals("mage/interfaces/callback/ClientCallbacksQueue.class")||name.equals("mage/interfaces/callback/ClientCallback.class")||name.equals("mage/game/events/PlayerQueryEventSource.class")||name.equals("mage/server/game/GameSessionPlayer.class"))return true;
        if(name.equals("mage/remote/SessionImpl$CallbackHandler.class"))return method.startsWith("handleCallback(");
        if(name.equals("mage/player/human/HumanPlayer.class"))return List.of("prepareForResponse(","waitForResponse(","priority(","playManaHandling(","setResponse").stream().anyMatch(method::startsWith);
        if(name.equals("mage/server/Session.class"))return List.of("enqueueCallback(","fireCallback(","sendCallback(","flushCallbacksQueue(").stream().anyMatch(method::startsWith);
        if(name.equals("mage/server/User.class"))return method.startsWith("fireCallback(")||method.startsWith("addCallback(");
        return name.equals("mage/server/game/GameController.class")&&method.startsWith("perform(");
    }
    static Map<String,String> describe(byte[] bytes){
        Map<String,String> methods=new TreeMap<>();
        new ClassReader(bytes).accept(new ClassVisitor(Opcodes.ASM8){
            public FieldVisitor visitField(int access,String name,String descriptor,String signature,Object value){methods.put("field:"+name,access+":"+descriptor+":"+String.valueOf(value));return null;}
            public MethodVisitor visitMethod(int access,String name,String descriptor,String signature,String[] exceptions){
                List<String> code=new ArrayList<>();code.add(access+":"+descriptor+":"+Arrays.toString(exceptions));
                return new MethodVisitor(Opcodes.ASM8){
                    IdentityHashMap<Label,Integer> labels=new IdentityHashMap<>();
                    int label(Label l){return labels.computeIfAbsent(l,k->labels.size());}
                    void row(Object... v){code.add(Arrays.deepToString(v));}
                    public void visitInsn(int op){row(op);}
                    public void visitIntInsn(int op,int n){row(op,n);}
                    public void visitVarInsn(int op,int n){row(op,n);}
                    public void visitTypeInsn(int op,String type){row(op,type);}
                    public void visitFieldInsn(int op,String owner,String n,String d){row(op,owner,n,d);}
                    public void visitMethodInsn(int op,String owner,String n,String d,boolean itf){row(op,owner,n,d,itf);}
                    public void visitInvokeDynamicInsn(String n,String d,Handle b,Object... a){row("dynamic",n,d,b,a);}
                    public void visitJumpInsn(int op,Label l){row(op,label(l));}
                    public void visitLabel(Label l){row("label",label(l));}
                    public void visitLdcInsn(Object v){row("ldc",v);}
                    public void visitIincInsn(int var,int increment){row("increment",var,increment);}
                    public void visitTableSwitchInsn(int min,int max,Label d,Label... ls){row("table",min,max,label(d),Arrays.stream(ls).mapToInt(this::label).toArray());}
                    public void visitLookupSwitchInsn(Label d,int[] keys,Label[] ls){row("lookup",label(d),keys,Arrays.stream(ls).mapToInt(this::label).toArray());}
                    public void visitMultiANewArrayInsn(String d,int n){row("multiarray",d,n);}
                    public void visitTryCatchBlock(Label start,Label end,Label handler,String type){row("catch",label(start),label(end),label(handler),type);}
                    public void visitEnd(){methods.put(name+descriptor,String.join("\n",code));}
                };
            }
        },ClassReader.SKIP_DEBUG|ClassReader.SKIP_FRAMES);
        return methods;
    }
    static String hash(byte[] b)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(b));}
    public static void main(String[] args)throws Exception{
        Path baseline=Path.of(args[0]),server=Path.of(args[1]);List<Path> jars=new ArrayList<>();for(String folder:List.of("lib","plugins"))try(var s=Files.list(server.resolve(folder))){s.filter(p->p.getFileName().toString().startsWith("mage-")&&p.toString().endsWith(".jar")).forEach(jars::add);}
        int differing=0,classes=0,criticalChecked=0;
        try(var files=Files.walk(baseline)){for(Path file:files.filter(p->p.toString().endsWith(".class")).sorted().toList()){
            String name=baseline.relativize(file).toString().replace('\\','/');byte[] original=null;String jarName=null;
            for(Path jar:jars){try(ZipFile z=new ZipFile(jar.toFile())){var entry=z.getEntry(name);if(entry!=null){original=z.getInputStream(entry).readAllBytes();jarName=jar.getFileName().toString();break;}}}
            if(original==null)throw new IllegalStateException("Unmatched class: "+name);byte[] compiled=Files.readAllBytes(file);
            var a=describe(original);var b=describe(compiled);Set<String> keys=new TreeSet<>(a.keySet());keys.addAll(b.keySet());List<String> differences=keys.stream().filter(k->!Objects.equals(a.get(k),b.get(k))).toList();
            for(String key:keys)if(critical(name,key)){if(!Objects.equals(compilerNullCheck(a.get(key)),compilerNullCheck(b.get(key))))throw new IllegalStateException("Critical native behavior differs: "+name+"/"+key);criticalChecked++;}
            if(!differences.isEmpty())differing++;classes++;
            System.out.println(name+"|"+jarName+"|"+hash(original)+"|"+hash(compiled)+"|"+String.join(",",differences));
            if(args.length>2&&!differences.isEmpty()){Path detail=Path.of(args[2]).resolve(name.replace('/','_')+".txt");Files.createDirectories(detail.getParent());StringBuilder out=new StringBuilder();for(String key:differences)out.append(key).append("\nORIGINAL\n").append(a.get(key)).append("\nBASELINE\n").append(b.get(key)).append('\n');Files.writeString(detail,out,StandardCharsets.UTF_8);}
        }}
        System.out.println("AUDIT_CLASSES="+classes+" DIFFERING_CLASSES="+differing+" VERIFIED_CRITICAL_MEMBERS="+criticalChecked);
    }
}
