import mage.view.*;
import java.util.*;
import static java.util.stream.Collectors.toMap;

/** Never consult myHand, opponentHands, watchedHands, lookedAt, sideboards or player decisions. */
final class ObserverProjection {
    @SuppressWarnings("unchecked")
    static Map<String,Object> frameWithHistory(UUID game,long sequence,GameView v,List<String> log,boolean live,NativeHistory history){var frame=frame(game,sequence,v,log,live);var snapshot=(Map<String,Object>)frame.get("snapshot");snapshot.put("history",history.entries());snapshot.put("historyOmitted",history.omitted());return frame;}
    static Map<String,Object> map(Object... pairs){return VisibleCardProjection.map(pairs);}
    static String identity(GameView v,String name){var rows=v.getPlayers().stream().filter(p->Objects.equals(name,p.getName())).toList();return rows.size()==1?rows.get(0).getPlayerId().toString():"";}
    static Map<String,Object> frame(UUID game,long sequence,GameView v,List<String> log,boolean live){
        List<Object> players=new ArrayList<>(),cards=new ArrayList<>(),zones=new ArrayList<>(),stack=new ArrayList<>(),scores=new ArrayList<>();
        for(PlayerView p:v.getPlayers()){
            String id=p.getPlayerId().toString();
            players.add(map("id",id,"name",p.getName(),"life",p.getLife(),"clockSeconds",p.getPriorityTimeLeftSecs(),"counters",p.getCounters().stream().collect(toMap(CounterView::getName,CounterView::getCount,(a,b)->b)),"seat",v.getPlayers().indexOf(p)+1,"active",p.isActive(),"hasPriority",p.hasPriority(),"eliminated",p.hasLeft(),"human",p.isHuman(),"designations",p.getDesignationNames()));
            scores.add(map("playerId",id,"name",p.getName(),"wins",p.getWins()));
            zones.add(map("owner",id,"name","hand","count",p.getHandCount()));zones.add(map("owner",id,"name","library","count",p.getLibraryCount()));zones.add(VisibleCardProjection.graveyard(p.getGraveyard(),id));zones.add(map("owner",id,"name","exile","count",p.getExile().size()));
            for(PermanentView c:p.getBattlefield().values()){var row=VisibleCardProjection.card(c,id,"battlefield",c.isTapped());String controller=identity(v,c.getNameController()),owner=identity(v,c.getNameOwner());row.put("owner",owner.isEmpty()&&c.isControlledByOwner()?controller:owner);row.put("controller",controller);cards.add(row);}
            for(SimpleCardView c:p.getGraveyard().values())if(c instanceof CardView full)cards.add(VisibleCardProjection.card(full,id,"graveyard",false));
            int command=0;for(CommandObjectView object:p.getCommandObjectList()){
                CardView c=object instanceof CardView full?full:object instanceof EmblemView e?new CardView(e):object instanceof DungeonView d?new CardView(d):object instanceof PlaneView plane?new CardView(plane):null;
                if(c!=null){cards.add(VisibleCardProjection.card(c,id,"command",false));command++;}
            }
            zones.add(map("owner",id,"name","command","count",command));
            // A top card is included only when the native watcher explicitly supplies a visible card.
            CardView top=p.getTopCard();if(top!=null&&!top.isFaceDown()&&!top.hideInfo()){var row=VisibleCardProjection.card(top,id,"revealed",false);row.put("zoneId","library:"+id);cards.add(row);}
        }
        for(PlayerView p:v.getPlayers())zones.add(map("owner",p.getPlayerId(),"name","battlefield","count",cards.stream().filter(c->"battlefield".equals(((Map<?,?>)c).get("zone"))&&p.getPlayerId().toString().equals(((Map<?,?>)c).get("controller"))).count()));
        Set<UUID> exile=new HashSet<>();for(ExileView group:v.getExile()){
            zones.add(map("owner","","name","exile","count",group.size(),"id",group.getId(),"label",VisibleCardProjection.plain(group.getName())));
            for(SimpleCardView c:group.values())if(c instanceof CardView full&&exile.add(c.getId())){var owners=v.getPlayers().stream().filter(p->p.getExile().containsKey(c.getId())).toList();var row=VisibleCardProjection.card(full,owners.size()==1?owners.get(0).getPlayerId().toString():"","exile",false);row.put("zoneId",group.getId());cards.add(row);}
        }
        zones.add(map("owner","","name","exile","count",exile.size()));
        for(SimpleCardView c:v.getStack().values())if(c instanceof CardView full){stack.add(StackProjection.item(v,full));var row=VisibleCardProjection.card(full,"","stack",false);row.put("controller",StackProjection.controller(v,c.getId()));cards.add(row);}
        // Public revealed groups can outlive a reveal and include private permissions in some versions.
        // Initial public broadcasts deliberately omit these and all native private-view collections.
        var snapshot=map("gameId",game,"sequence",sequence,"scenario",live?"Public spectator · read only":"Public spectator disconnected","turn",v.getTurn(),"phase",String.valueOf(v.getStep()),"activePlayer",String.valueOf(v.getActivePlayerId()),"priorityPlayer",v.getPlayers().stream().filter(PlayerView::hasPriority).map(p->p.getPlayerId().toString()).findFirst().orElse(null),"connection",live?"connected":"disconnected","players",players,"seatOrder",v.getPlayers().stream().map(p->p.getPlayerId().toString()).toList(),"cards",cards,"zones",zones,"stack",stack,"actions",List.of(),"log",List.copyOf(log),"engine",null,"combat",v.getCombat().stream().map(g->map("attackers",g.getAttackers().keySet(),"blockers",g.getBlockers().keySet(),"defender",g.getDefenderId(),"blocked",g.isBlocked())).toList());
        return map("snapshot",snapshot,"scores",scores);
    }
}
