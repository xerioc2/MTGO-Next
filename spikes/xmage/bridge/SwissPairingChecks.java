import com.google.gson.*;
import java.util.*;

/** Real pinned XMage pairing, synthetic standings/history; never claims played games or event results. */
public final class SwissPairingChecks {
 static final Gson JSON=new Gson();
 static void run(int size,boolean drop)throws Exception{
  var points=new LinkedHashMap<String,Integer>();for(int i=1;i<=size;i++)points.put(new UUID(0,i).toString(),0);
  var history=new JsonArray();var met=new HashSet<String>();var byes=new HashSet<String>();
  for(int round=1;round<=3;round++){
   if(drop&&round==2)points.remove(new UUID(0,size).toString());
   var request=new JsonObject();var entries=new JsonArray();points.forEach((id,p)->{var row=new JsonObject();row.addProperty("id",id);row.addProperty("points",p);entries.add(row);});request.add("players",entries);request.add("history",history);request.addProperty("lastRound",round==3);
   var result=JSON.toJsonTree(CompetitionTool.swiss(request)).getAsJsonObject();var seen=new HashSet<String>();
   for(var pair:result.getAsJsonArray("pairs")){var ids=pair.getAsJsonArray();if(ids.size()!=2)throw new AssertionError("Invalid native pair");String a=ids.get(0).getAsString(),b=ids.get(1).getAsString();if(!seen.add(a)||!seen.add(b)||!points.containsKey(a)||!points.containsKey(b))throw new AssertionError("Native partition/ownership");var key=a.compareTo(b)<0?a+"/"+b:b+"/"+a;if(!met.add(key))throw new AssertionError("Unexpected repeat in feasible early rounds");points.put(a,points.get(a)+3);}
   for(var bye:result.getAsJsonArray("byes")){String id=bye.getAsString();if(!seen.add(id)||!points.containsKey(id)||!byes.add(id))throw new AssertionError("Duplicate or foreign bye");points.put(id,points.get(id)+3);}
   if(seen.size()!=points.size()||result.getAsJsonArray("byes").size()!=points.size()%2)throw new AssertionError("Native pairings must cover every active entrant once");history.add(result);
  }
 }
 public static void main(String[] args)throws Exception{
  run(8,false);run(7,false);run(8,true);
  System.out.println("PASS pinned native Swiss: eight entrants / three rounds, odd byes, dropped entrant history, exact partitions and no repeated opponents in these fixtures. No games simulated.");
 }
}
