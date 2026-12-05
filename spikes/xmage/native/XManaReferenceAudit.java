import com.google.gson.*;
import java.io.*;import java.nio.file.*;import java.util.*;import java.util.zip.*;

/** Static audit of exact pinned jars; never injects or fabricates a native callback. */
public final class XManaReferenceAudit {
    static List<String> refs(byte[] bytes)throws IOException{
        var in=new DataInputStream(new ByteArrayInputStream(bytes));if(in.readInt()!=0xCAFEBABE)throw new IOException("Invalid class");in.skipNBytes(4);
        int count=in.readUnsignedShort();Object[] cp=new Object[count];int[] tags=new int[count];
        for(int i=1;i<count;i++){int tag=tags[i]=in.readUnsignedByte();switch(tag){
            case 1->cp[i]=in.readUTF();case 7,8,16,19,20->cp[i]=in.readUnsignedShort();
            case 9,10,11,12,17,18->cp[i]=new int[]{in.readUnsignedShort(),in.readUnsignedShort()};
            case 3,4->in.skipNBytes(4);case 5,6->{in.skipNBytes(8);i++;}case 15->in.skipNBytes(3);default->throw new IOException("Unknown constant tag");}}
        var result=new ArrayList<String>();for(int i=1;i<count;i++)if(tags[i]==10||tags[i]==11){int[] ref=(int[])cp[i],nameType=(int[])cp[ref[1]];if("firePlayXManaEvent".equals(cp[nameType[0]]))result.add(cp[(int)cp[ref[0]]]+".firePlayXManaEvent");}return result;
    }
    public static void main(String[] args)throws Exception{
        var pin=JsonParser.parseString(Files.readString(Path.of(args[1]))).getAsJsonObject();var found=new ArrayList<Object>();int jars=0,classes=0;
        for(String file:pin.getAsJsonObject("jars").keySet())try(var jar=new ZipFile(Path.of(args[0],file).toFile())){jars++;var entries=jar.entries();while(entries.hasMoreElements()){var e=entries.nextElement();if(!e.getName().endsWith(".class"))continue;classes++;try(var stream=jar.getInputStream(e)){for(String ref:refs(stream.readAllBytes()))found.add(Map.of("jar",file,"class",e.getName(),"reference",ref));}}}
        String json=new Gson().toJson(Map.of("archiveSha256",pin.get("archiveSha256").getAsString(),"jars",jars,"classes",classes,"directCallsites",found,"limitation","Static direct-call audit; reflection and artificial injected callbacks are not gameplay evidence"));Files.writeString(Path.of(args[2]),json);System.out.println(json);
    }
}
