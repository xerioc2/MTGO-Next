import com.google.gson.Gson;
import mage.cards.*;
import mage.cards.repository.CardInfo;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.time.ZoneOffset;
import java.util.*;

/** Build-time public metadata from the pinned engine's implemented sets. Never reads a game/session. */
public final class ExportCardCatalog {
    private static final Gson JSON=new Gson();
    private static Map<String,Object> map(Object... values){var result=new LinkedHashMap<String,Object>();for(int i=0;i<values.length;i+=2)result.put((String)values[i],values[i+1]);return result;}
    private static String plain(String text){return text==null?"":text.replaceAll("<[^>]*>","");}
    private static List<String> colors(mage.ObjectColor c){var result=new ArrayList<String>();if(c.isWhite())result.add("W");if(c.isBlue())result.add("U");if(c.isBlack())result.add("B");if(c.isRed())result.add("R");if(c.isGreen())result.add("G");return result;}
    private static String type(CardInfo info){String sub=info.getSubTypes().toString().replace("[","").replace("]","").replace(", "," ");return (String.join(" ",info.getSupertypes().stream().map(Object::toString).toList())+" "+String.join(" ",info.getTypes().stream().map(Object::toString).toList())).trim()+(sub.isBlank()?"":" - "+sub);}
    private static Map<String,Object> face(Card card){var info=new CardInfo(card);return map("name",card.getName(),"manaCost",card.getManaCost().getText(),"typeLine",type(info),"oracleText",String.join("\n",card.getRules().stream().map(ExportCardCatalog::plain).toList()),"colors",colors(card.getColor()),"images",Map.of());}
    public static void main(String[] args)throws Exception{
        if(args.length!=2)throw new IllegalArgumentException("Output and pinned metadata version required");
        org.apache.log4j.Logger.getRootLogger().setLevel(org.apache.log4j.Level.ERROR);
        Path output=Path.of(args[0]);Files.createDirectories(output.toAbsolutePath().getParent());
        var metadata=new HashMap<Class<?>,Map<String,Object>>();var skipped=new ArrayList<Object>();var ids=new HashSet<String>();int count=0;
        try(var writer=Files.newBufferedWriter(output,StandardCharsets.UTF_8)){
            writer.write(JSON.toJson(map("version",1,"pin",args[1],"source","xmage","artwork","Original MTGO Next placeholders; no external artwork"))+"\n");
            for(var set:Sets.getInstance().values().stream().sorted(Comparator.comparing(ExpansionSet::getCode)).toList())for(var printing:set.getSetCardInfo()){
                String id="xmage:"+set.getCode().toLowerCase(Locale.ROOT)+":"+printing.getCardNumber();
                if(!ids.add(id))continue;
                try{
                    var base=metadata.get(printing.getCardClass());
                    if(base==null){
                        var card=CardImpl.createCard(printing.getCardClass(),new CardSetInfo(printing.getName(),set.getCode(),printing.getCardNumber(),printing.getRarity()));
                        if(card==null)throw new IllegalStateException("Native card factory returned null");
                        var info=new CardInfo(card);var faces=new ArrayList<Object>();
                        if(card instanceof CardWithHalves halves){faces.add(face(halves.getLeftHalfCard()));faces.add(face(halves.getRightHalfCard()));}
                        else if(card.getSecondCardFace()!=null)faces.add(face(card.getSecondCardFace()));
                        if(card instanceof CardWithSpellOption option&&option.getSpellCard()!=null)faces.add(face(option.getSpellCard()));
                        var identity=card.getColorIdentity();var identityColor=new mage.ObjectColor();identityColor.setWhite(identity.isWhite());identityColor.setBlue(identity.isBlue());identityColor.setBlack(identity.isBlack());identityColor.setRed(identity.isRed());identityColor.setGreen(identity.isGreen());
                        base=map("oracleId",null,"manaCost",card.getManaCost().getText(),"manaValue",info.getManaValue(),"colors",colors(info.getColor()),"colorIdentity",colors(identityColor),"typeLine",type(info).trim(),"oracleText",String.join("\n",info.getRules().stream().map(ExportCardCatalog::plain).toList()),"legalities",Map.of(),"images",Map.of(),"faces",faces,"layout",info.isDoubleFaced()?"transform":info.isSplitCard()?"split":"normal","language","en","finishes",List.of(),"artist",null,"digital",false,"mtgoId",null,"source","xmage","owned",0);
                        metadata.put(printing.getCardClass(),base);
                    }
                    var row=new LinkedHashMap<String,Object>(base);row.put("id",id);row.put("name",printing.getName());row.put("setCode",set.getCode().toLowerCase(Locale.ROOT));row.put("collectorNumber",printing.getCardNumber());row.put("rarity",printing.getRarity().name().toLowerCase(Locale.ROOT));row.put("releasedAt",set.getReleaseDate().toInstant().atOffset(ZoneOffset.UTC).toLocalDate().toString());
                    writer.write(JSON.toJson(row)+"\n");count++;
                }catch(Exception failure){skipped.add(map("name",printing.getName(),"set",set.getCode(),"number",printing.getCardNumber(),"errorType",failure.getClass().getSimpleName()));}
            }
        }
        Files.writeString(output.resolveSibling("catalog-report.json"),JSON.toJson(map("pin",args[1],"printings",count,"implementedClasses",metadata.size(),"sets",Sets.getInstance().size(),"skipped",skipped)),StandardCharsets.UTF_8);
        if(count<10000)throw new IllegalStateException("Native catalog unexpectedly incomplete");
        System.out.println(JSON.toJson(map("printings",count,"implementedClasses",metadata.size(),"skipped",skipped.size())));
    }
}
