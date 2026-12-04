import com.google.gson.JsonParser;
import mage.util.MultiAmountMessage;
import java.util.*;

public final class AmountChecks {
    static void invalid(AmountAnswer a,String json){try{a.parse(JsonParser.parseString(json).getAsJsonArray());throw new AssertionError(json);}catch(IllegalArgumentException expected){}}
    public static void main(String[] args){
        var x=new AmountAnswer(List.of(new MultiAmountMessage("X",0,12)),0,12,true);
        if(!x.parse(JsonParser.parseString("[\"7\"]").getAsJsonArray()).equals(7))throw new AssertionError();
        for(String bad:List.of("[]","[7]","[\"1.5\"]","[\"01\"]","[\"13\"]","[\"-1\"]","[\"2147483648\"]","[\"1\",\"2\"]"))invalid(x,bad);
        var multi=new AmountAnswer(List.of(new MultiAmountMessage("A",0,3),new MultiAmountMessage("B",1,4)),4,4,false);
        if(!multi.parse(JsonParser.parseString("[\"3\",\"1\"]").getAsJsonArray()).equals("3 1"))throw new AssertionError("Native encoding");
        invalid(multi,"[\"3\",\"2\"]");invalid(multi,"[\"0\",\"0\"]");
        var p=new DecisionProtocol("session");p.open("game","viewer",1,"amount",false);p.amount=x;p.invalidate("disconnected");
        if(p.reject(ProtocolChecks.command(p),7,Set.of("offered"))==null)throw new AssertionError("Disconnect");
        p.open("game","viewer",2,"priority",false);if(p.amount!=null)throw new AssertionError("Old bounds retained");
        System.out.println("PASS scalar/vector bounds, native encoding, malformed amounts, disconnect and decision reset.");
    }
}
