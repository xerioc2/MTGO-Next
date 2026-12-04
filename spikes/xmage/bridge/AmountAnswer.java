import com.google.gson.JsonArray;
import mage.constants.MultiAmountType;
import mage.util.MultiAmountMessage;
import java.util.*;

/** Validates transport shape against upstream constraints, never calculates damage or costs. */
final class AmountAnswer {
    final List<MultiAmountMessage> inputs;
    final int min, max;
    final boolean scalar;
    AmountAnswer(List<MultiAmountMessage> inputs,int min,int max,boolean scalar){
        if(inputs.isEmpty()||inputs.size()>128||min>max||inputs.stream().anyMatch(m->m.min>m.max))throw new IllegalArgumentException("Unsupported engine amount constraints");
        this.inputs=List.copyOf(inputs);this.min=min;this.max=max;this.scalar=scalar;
    }
    Object parse(JsonArray values){
        if(values.size()!=inputs.size())throw new IllegalArgumentException("Wrong amount count");
        List<Integer> numbers=new ArrayList<>();
        for(var value:values){
            if(!value.isJsonPrimitive()||!value.getAsJsonPrimitive().isString()||!value.getAsString().matches("-?(0|[1-9][0-9]{0,9})"))throw new IllegalArgumentException("Integer strings required");
            numbers.add(Integer.parseInt(value.getAsString()));
        }
        if(!MultiAmountType.isGoodValues(numbers,inputs,min,max))throw new IllegalArgumentException("Amounts outside engine constraints");
        if(scalar)return numbers.getFirst();
        String answer=String.join(" ",numbers.stream().map(String::valueOf).toList());
        if(!numbers.equals(MultiAmountType.parseAnswer(answer,inputs,min,max,false)))throw new IllegalStateException("Upstream amount encoding changed");
        return answer;
    }
    List<Object> projection(){
        return inputs.stream().map(m->(Object)Map.of("label",m.message.replaceAll("<[^>]*>",""),"min",m.min,"max",m.max)).toList();
    }
}
