import mage.cards.decks.*;
import mage.cards.ExpansionSet;
import mage.constants.Constants;
import mage.view.*;
import java.util.*;

/** Explicit local regression intentions, never a rules implementation or browser data source. */
final class RulesFixtures {
    static boolean enabled(String name){return Set.of("m411-stack","m27-payment","m26-modal","m26-phyrexian","m24-first","m24-first-double","m24-combo","m24-trample","m24-prevent","m24-targets","m24-target-partial","m24-target-all","m24-repeat","m24-revise","m24-replace-exile","m24-replace-library").contains(name);}
    static List<String> cards(String name,boolean opponent){
        if(!opponent&&name.equals("m27-payment"))return List.of("Mountain","Goblin Piker","Lightning Bolt","Mox Ruby","Forest","Island","Plains","Swamp","Memnite");
        if(!opponent&&name.equals("m26-modal"))return List.of("Mox Sapphire","Black Lotus","Cryptic Command","Island","Plains","Forest","Mountain","Swamp","Memnite");
        if(!opponent&&name.equals("m26-phyrexian"))return List.of("Mox Ruby","Lightning Bolt","Noxious Revival","Surgical Extraction","Island","Plains","Forest","Mountain","Memnite");
        if(opponent&&name.equals("m24-first-double"))return List.of("Mox Ruby","Fervent Champion","Ornithopter","Plains","Forest","Island","Mountain","Shock","Swamp");
        if(opponent)return List.of("Mox Sapphire","Memnite","Ornithopter","Plains","Forest","Island","Mountain","Shock","Swamp");
        if(name.equals("m24-revise"))return List.of("Mox Ruby","Mox Emerald","Mox Pearl","Black Lotus","Grizzly Bears","Raging Goblin","Arc Trail","Lightning Bolt","Rolling Thunder");
        if(name.startsWith("m24-target")||name.equals("m24-repeat"))return List.of("Mox Ruby","Mox Emerald","Mox Pearl","Black Lotus","Grizzly Bears","Raging Goblin","Arc Trail","Lightning Bolt","Common Bond");
        if(name.startsWith("m24-replace"))return List.of("Mox Ruby","Mox Pearl","Mox Emerald","Black Lotus","Rest in Peace","Wheel of Sun and Moon","Doomed Traveler","Shock","Forest");
        String creature=switch(name){case "m24-first"->"Fervent Champion";case "m24-combo","m24-first-double"->"Swiftblade Vindicator";default->"Ball Lightning";};
        return List.of(creature,"Rancor","Basilisk Collar","Swiftfoot Boots","Mox Ruby","Mox Pearl","Mox Emerald","Black Lotus","Fog");
    }
    static int handSize(String name){return name.equals("m411-stack")?138:cards(name,false).size()*4-2;}
    static ExpansionSet printing(String name){return switch(name){
        case "Cryptic Command"->mage.sets.Lorwyn.getInstance();
        case "Panharmonicon"->mage.sets.Kaladesh.getInstance();
        case "Soul's Attendant"->mage.sets.RiseOfTheEldrazi.getInstance();
        case "Man-o'-War"->mage.sets.Visions.getInstance();
        case "Noxious Revival","Surgical Extraction"->mage.sets.NewPhyrexia.getInstance();
        case "Fervent Champion"->mage.sets.ThroneOfEldraine.getInstance();
        case "Swiftblade Vindicator"->mage.sets.GuildsOfRavnica.getInstance();
        case "Basilisk Collar"->mage.sets.Worldwake.getInstance();
        case "Swiftfoot Boots"->mage.sets.Magic2012.getInstance();
        case "Rancor"->mage.sets.Magic2013.getInstance();
        case "Wheel of Sun and Moon"->mage.sets.Shadowmoor.getInstance();
        case "Rolling Thunder"->mage.sets.BattleForZendikar.getInstance();
        case "Doomed Traveler"->mage.sets.Innistrad.getInstance();
        case "Rest in Peace","Common Bond"->mage.sets.ReturnToRavnica.getInstance();
        case "Memnite","Arc Trail"->mage.sets.ScarsOfMirrodin.getInstance();
        case "Grizzly Bears"->mage.sets.LimitedEditionAlpha.getInstance();
        case "Shock"->mage.sets.TenthEdition.getInstance();
        case "Mox Ruby","Mox Pearl","Mox Emerald","Mox Sapphire","Black Lotus","Counterspell"->mage.sets.LimitedEditionAlpha.getInstance();
        default->mage.sets.Magic2010.getInstance();
    };}
    static DeckCardLists deck(String name,boolean opponent){
        if(name.equals("m411-stack")){
            var deck=new DeckCardLists();deck.setName("Explicit QA: native large-stack and targeted trigger decisions");
            var quantities=opponent?Map.of("Plains",64,"Island",64,"Mox Pearl",4,"Mox Sapphire",4,"Soul Warden",1,"Memnite",1,"Counterspell",2):Map.of("Mox Pearl",88,"Panharmonicon",24,"Soul Warden",4,"Soul's Attendant",4,"Ornithopter",4,"Mox Sapphire",4,"Man-o'-War",4,"Mox Ruby",4,"Lightning Bolt",4,"Counterspell",4);
            for(var row:quantities.entrySet()){var set=printing(row.getKey());var info=set.getSetCardInfo().stream().filter(c->c.getName().equals(row.getKey())).findFirst().orElseThrow(()->new IllegalStateException("Missing QA printing: "+row.getKey()));deck.getCards().add(new DeckCardInfo(row.getKey(),info.getCardNumber(),set.getCode(),row.getValue()));}return deck;
        }
        var deck=new DeckCardLists();deck.setName("M2.4 native fixture "+name);
        for(String card:cards(name,opponent)){
            var set=printing(card);var info=set.getSetCardInfo().stream().filter(c->c.getName().equals(card)).findFirst().orElseThrow(()->new IllegalStateException("Missing fixture printing: "+card));
            deck.getCards().add(new DeckCardInfo(card,info.getCardNumber(),set.getCode(),4));
        }return deck;
    }
    static UUID opponentSelection(String name,GameView view,String method,GameClientMessage message){
        if(name.equals("m411-stack")&&view!=null){
            var field=view.getMyPlayer().getBattlefield().values();var offered=view.getCanPlayObjects()==null?Set.<UUID>of():view.getCanPlayObjects().getObjects().keySet();
            if(method.equals("GAME_PLAY_MANA"))return field.stream().filter(c->!c.isTapped()&&offered.contains(c.getId())&&(c.getName().equals("Mox Sapphire")||c.getName().equals("Mox Pearl"))).map(CardView::getId).findFirst().orElse(null);
            if(method.equals("GAME_TARGET")&&message.getTargets()!=null)return message.getTargets().stream().findFirst().orElse(null);
            if(method.equals("GAME_SELECT")&&view.getStack().values().stream().anyMatch(c->c.getName().equals("Lightning Bolt")))return view.getMyHand().values().stream().filter(c->c.getName().equals("Counterspell")&&offered.contains(c.getId())).map(CardView::getId).findFirst().orElse(null);
            if(method.equals("GAME_SELECT")&&view.getStack().isEmpty()&&view.getActivePlayerId().equals(view.getMyPlayer().getPlayerId())){
                String desired=field.stream().noneMatch(c->c.getName().equals("Mox Pearl"))?"Mox Pearl":field.stream().filter(c->c.getName().equals("Mox Sapphire")).count()<2?"Mox Sapphire":field.stream().noneMatch(c->c.getName().equals("Soul Warden"))?"Soul Warden":field.stream().noneMatch(c->c.getName().equals("Memnite"))?"Memnite":null;
                return view.getMyHand().values().stream().filter(c->Objects.equals(c.getName(),desired)&&offered.contains(c.getId())).map(CardView::getId).findFirst().orElse(null);
            }
            return null;
        }
        if(name.equals("m24-first-double")&&method.equals("GAME_PLAY_MANA")&&view.getCanPlayObjects()!=null)
            return view.getMyPlayer().getBattlefield().values().stream().filter(c->!c.isTapped()&&c.getName().equals("Mox Ruby")&&view.getCanPlayObjects().getObjects().containsKey(c.getId())).map(CardView::getId).findFirst().orElse(null);
        if(method.equals("GAME_SELECT")&&message.getMessage().equals("Select blockers")){
            Set<UUID> assigned=new HashSet<>();view.getCombat().forEach(g->assigned.addAll(g.getBlockers().keySet()));
            Object offered=message.getOptions().get(Constants.Option.POSSIBLE_BLOCKERS);
            if(offered instanceof Collection<?> ids)for(Object object:ids)if(object instanceof UUID id&&!assigned.contains(id))return id;
        }
        if(method.equals("GAME_TARGET")&&message.getMessage().startsWith("Select attacker to block")&&message.getTargets()!=null)return message.getTargets().stream().findFirst().orElse(null);
        if(method.equals("GAME_SELECT")&&message.getMessage().startsWith("Play")&&view.getStack().isEmpty()&&view.getActivePlayerId().equals(view.getMyPlayer().getPlayerId())&&view.getCanPlayObjects()!=null){
            var field=view.getMyPlayer().getBattlefield().values();
            String blocker=name.equals("m24-first-double")?"Fervent Champion":"Memnite";
            String desired=name.equals("m24-first-double")&&field.stream().noneMatch(c->c.getName().equals("Mox Ruby"))?"Mox Ruby":field.stream().noneMatch(c->c.getName().equals(blocker))?blocker:field.stream().noneMatch(c->c.getName().equals("Ornithopter"))?"Ornithopter":null;
            if(desired!=null)for(var item:view.getMyHand().values())if(item instanceof CardView c&&desired.equals(c.getName())&&view.getCanPlayObjects().getObjects().containsKey(c.getId()))return c.getId();
        }return null;
    }
}
