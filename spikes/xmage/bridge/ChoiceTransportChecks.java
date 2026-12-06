import java.io.*;import java.util.*;import java.nio.charset.StandardCharsets;import mage.choices.*;import mage.interfaces.callback.*;import mage.view.GameClientMessage;

/** Metadata wire regression only. No game outcomes, allowed card names or decisions are invented. */
public final class ChoiceTransportChecks {
    static byte[] wire(boolean compress,Choice choice)throws IOException{var bytes=new ByteArrayOutputStream();try(var out=new ObjectOutputStream(bytes)){out.writeObject(new ClientCallback(ClientCallbackMethod.GAME_CHOOSE_CHOICE,UUID.randomUUID(),new GameClientMessage(null,null,choice),compress));}return bytes.toByteArray();}
    public static void main(String[] args)throws Exception{
        var names=new TreeSet<String>();for(int i=0;i<35000;i++)names.add("Transport metadata "+UUID.nameUUIDFromBytes(Integer.toString(i).getBytes(StandardCharsets.UTF_8)));
        var choice=new ChoiceImpl(true,ChoiceHintType.CARD);choice.setChoices(names);
        boolean rejected=false;try(var in=new ObjectInputStream(new ByteArrayInputStream(wire(true,choice)))){in.readObject();}catch(InvalidClassException expected){rejected=true;}if(!rejected)throw new AssertionError("Compressed native byte-array guard not exercised");
        var bytes=wire(false,choice);try(var in=new ObjectInputStream(new ByteArrayInputStream(bytes))){var callback=(ClientCallback)in.readObject();callback.decompressData();var received=((GameClientMessage)callback.getData()).getChoice();if(!received.getChoices().equals(names))throw new AssertionError("Native values changed in transport");}
        System.out.println("PASS native uncompressed large-choice roundtrip; compressed payload still rejected by unchanged resource guard; exact strings retained.");
    }
}
