import {Card,Snapshot} from './models';
import {zoneNames} from './battlefield-presentation';

export type EffectKind='arrive'|'depart'|'move'|'attach'|'detach'|'tap'|'untap'|'life'|'damage'|'counter'|'stack'|'combat'|'phase'|'priority'|'shuffle'|'draw';
export interface EffectAnchor {object?:string;owner?:string;zone?:string;area?:'stack'|'decision'|'phase';}
export interface GameplayEffect {kind:EffectKind;text:string;from?:EffectAnchor;to:EffectAnchor;object?:string;expected?:string;player?:string;value?:number;}
const zones=new Set(['hand','battlefield','graveyard','exile','command','stack']);
const anchor=(c:Card):EffectAnchor=>({object:c.id,owner:c.zone==='battlefield'?c.controller:c.owner,zone:c.zone});
export const cardPresentationKey=(c:Card)=>JSON.stringify([c.visible,c.zone,c.zoneId,c.controller,c.attachedTo,c.tapped,c.damage,c.power,c.toughness,c.counters,c.transformed,c.flipped,c.phasedOut,c.printingId]);
export function samePresentationGame(a:Snapshot|null,b:Snapshot){return !!a&&a.gameId===b.gameId&&a.engine?.sessionId===b.engine?.sessionId;}
/** Only observed authorized facts. Never correlate names, infer damage causes or calculate legal actions. */
export function gameplayEffects(previous:Snapshot|null,next:Snapshot):GameplayEffect[]{
 if(!samePresentationGame(previous,next)||!previous||next.sequence<=previous.sequence||next.connection!=='connected'||previous.connection!=='connected')return [];
 const result:GameplayEffect[]=[],old=new Map(previous.cards.map(c=>[c.id,c])),current=new Map(next.cards.map(c=>[c.id,c]));
 const roots=(cards:Card[])=>{const map=new Map<string,Card[]>();for(const c of cards)if(c.visible){const key=c.nativeParentId??c.id;map.set(key,[...(map.get(key)??[]),c]);}return map;};
 const beforeRoots=roots(previous.cards),afterRoots=roots(next.cards),consumed=new Set<string>();
 const add=(e:GameplayEffect)=>{if(result.length<24)result.push(e);};
 // Pinned PlayerImpl emits this prose only after a successful native shuffle.
 // Its log name is not a player UUID: show an anonymous table cue, never link a
 // guessed actor, library, card identity or order. Count deltas alone are not shuffles.
 const lastHistory=previous.history?.at(-1)?.sequence??0;
 if(next.history?.some(h=>h.sequence>lastHistory&&h.gameId===next.gameId&&h.kind==='game'&&h.text.includes("'s library is shuffled")))add({kind:'shuffle',text:'Library shuffled',to:{area:'phase'}});
 if(next.history?.some(h=>h.sequence>lastHistory&&h.gameId===next.gameId&&h.kind==='game'&&/\bdraws (?:a|one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\b/.test(h.text)))add({kind:'draw',text:'Card draw',to:{area:'phase'}});
 for(const p of next.players){const a=previous.players.find(x=>x.id===p.id);if(a&&a.life!==p.life)add({kind:'life',text:`${p.life-a.life>0?'+':''}${p.life-a.life} life`,to:{object:p.id},player:p.id,value:p.life});}
 for(const c of next.cards){
  if(!c.visible||!zones.has(c.zone))continue;
  const candidates=beforeRoots.get(c.nativeParentId??c.id)??[];
  const a=old.get(c.id)??(candidates.length===1&&afterRoots.get(c.nativeParentId??c.id)?.length===1?candidates[0]:undefined);
  if(a)consumed.add(a.id);
  // A visible new object must never borrow a hidden predecessor's identity or geometry.
  if(a&&!a.visible)continue;
  const state={object:c.id,expected:cardPresentationKey(c)};
  if(c.zone==='battlefield'&&a&&a.attachedTo!==c.attachedTo){
   add({kind:c.attachedTo?'attach':'detach',text:c.attachedTo?'Attached':'Detached',from:anchor(a),to:c.attachedTo?{object:c.attachedTo,owner:c.controller,zone:'battlefield'}:anchor(c),...state});
  }else if(c.zone==='battlefield'&&c.attachedTo&&!a){
   add({kind:'attach',text:'Attached',from:anchor(c),to:{object:c.attachedTo,owner:c.controller,zone:'battlefield'},...state});
  }else if(a&&(a.zone!==c.zone||a.controller!==c.controller||c.zone==='exile'&&a.zoneId!==c.zoneId)){
   add({kind:'move',text:a.zone===c.zone?'Control / group updated':`${zoneNames[a.zone]??a.zone} → ${zoneNames[c.zone]??c.zone}`,from:anchor(a),to:anchor(c),...state});
  }else if(!a)add({kind:'arrive',text:c.zone==='battlefield'?'Entered battlefield':`Now in ${zoneNames[c.zone]??c.zone}`,to:anchor(c),...state});
  if(c.zone==='battlefield'&&a?.zone==='battlefield'){
   if(c.tapped!==a.tapped)add({kind:c.tapped?'tap':'untap',text:c.tapped?'Tapped':'Untapped',to:anchor(c),...state});
   const damage=(c.damage??0)-(a.damage??0);if(damage>0)add({kind:'damage',text:`+${damage} marked`,to:anchor(c),...state});
   const counters=(card:Card)=>JSON.stringify(Object.entries(card.counters??{}).sort(([a],[b])=>a.localeCompare(b)));
   if(counters(c)!==counters(a))add({kind:'counter',text:'Counters updated',to:anchor(c),...state});
  }
 }
 for(const c of previous.cards)if(c.visible&&zones.has(c.zone)&&!consumed.has(c.id)&&!current.has(c.id)&&['battlefield','command','stack'].includes(c.zone))add({kind:'depart',text:`Left ${zoneNames[c.zone].toLowerCase()}`,from:anchor(c),to:anchor(c)});
 const added=next.stack.filter(s=>!previous.stack.some(p=>p.id===s.id)),removed=previous.stack.filter(s=>!next.stack.some(p=>p.id===s.id));
 if(added.length||removed.length)add({kind:'stack',text:added.length?'Added to stack':'Stack updated',to:{area:'stack'}});
 const combat=(s:Snapshot)=>JSON.stringify(s.combat??[]);
 if(combat(previous)!==combat(next)&&next.combat?.length){const g=next.combat[0];add({kind:'combat',text:'Combat updated',from:{object:g.attackers[0]},to:{object:g.blockers[0]??g.defender}});}
 if(previous.turn!==next.turn||previous.phase!==next.phase)add({kind:'phase',text:`Turn ${next.turn} · ${next.phase}`,to:{area:'phase'}});
 const d=next.engine?.decision;
 if(d?.category==='priority'&&d.status==='open'&&next.priorityPlayer===next.engine?.playerId&&d.id!==previous.engine?.decision?.id)add({kind:'priority',text:'Your priority',to:{area:'decision'}});
 return result;
}
