import java.util.*;

/** A bounded window over exactly the native offered choices; never generates an answer. */
final class ChoiceWindow {
    record Item(String id,String label,String value){}
    static final int SIZE=40;
    final List<Item> items;String query="";int offset,total;
    ChoiceWindow(List<Item> source){items=List.copyOf(source);if(items.size()>100_000)throw new IllegalArgumentException("Native choice count exceeds the supported bound");total=items.size();}
    List<Item> page(String search,int start){
        if(search==null||search.length()>160||start<0||start>items.size())throw new IllegalArgumentException("Invalid choice window");
        var filtered=items.stream().filter(i->i.label().toLowerCase(Locale.ROOT).contains(search.toLowerCase(Locale.ROOT))).toList();
        query=search;total=filtered.size();offset=Math.min(start,Math.max(0,((total-1)/SIZE)*SIZE));
        return filtered.stream().skip(offset).limit(SIZE).toList();
    }
    Map<String,Object> projection(){return Map.of("total",total,"offset",offset,"pageSize",SIZE,"query",query);}
}
