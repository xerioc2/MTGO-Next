import {Card,Snapshot} from './models';
export const zoneNames:Record<string,string>={library:'Library',graveyard:'Graveyard',exile:'Exile',hand:'Hand',battlefield:'Battlefield',command:'Command',stack:'Stack',revealed:'Revealed / searched cards'};
export function playerLabel(s:Snapshot,id:string){return s.players.find(p=>p.id===id)?.name??'Not supplied by engine';}
/** Layout references are native UUIDs. Unknown targets and cycles stay independently accessible. */
export function attachmentRoot(card:Card,s:Snapshot):string{
 const field=new Map(s.cards.filter(c=>c.zone==='battlefield').map(c=>[c.id,c])),seen=new Set<string>();let current=card;
 while(current.visible&&current.attachedTo){if(seen.has(current.id))return card.id;seen.add(current.id);if(s.players.some(p=>p.id===current.attachedTo))return current.attachedTo;const host=field.get(current.attachedTo);if(!host)return current.id;current=host;}
 return current.id;
}
export function relatedObjects(s:Snapshot|null,id:string|null):string[]{
 if(!s||!id)return [];const result=new Set([id]);const card=s.cards.find(c=>c.id===id&&c.visible);if(card?.attachedTo)result.add(card.attachedTo);
 const stack=s.stack.find(item=>item.id===id);if(stack){for(const target of stack.targets??[])if(s.cards.some(c=>c.id===target&&c.visible)||s.players.some(p=>p.id===target))result.add(target);if(stack.source?.visible&&s.cards.some(c=>c.visible&&c.id===stack.source!.id))result.add(stack.source.id);}
 for(const c of s.cards)if(c.visible&&c.zone==='battlefield'&&(c.attachedTo===id||card?.attachedTo&&c.attachedTo===card.attachedTo))result.add(c.id);
 return [...result];
}
export interface RecentEvent{id:string;sequence:number;kind:'movement'|'attachment'|'life'|'engine'|'stack';text:string;objectId?:string;owner?:string;zone?:string;zoneId?:string|null;}
const physical=new Set(['hand','battlefield','graveyard','exile','command','stack']);
const location=(c:Card)=>c.zone==='battlefield'?c.controller:c.owner;
const title=(c:Card)=>c.visible?(c.name??'A card'):'A card';
/** Observed transitions, not rules inference. No title/printing match and no retained hidden identity. */
export function snapshotEvents(previous:Snapshot|null,next:Snapshot):RecentEvent[]{
 if(!previous||previous.gameId!==next.gameId||previous.engine?.sessionId!==next.engine?.sessionId||next.sequence<=previous.sequence)return [];
 const events:RecentEvent[]=[],before=previous.cards.filter(c=>physical.has(c.zone)),after=next.cards.filter(c=>physical.has(c.zone));
 const add=(event:Omit<RecentEvent,'id'|'sequence'>)=>events.push({...event,id:next.sequence+':'+events.length,sequence:next.sequence});
 const lineage=(c:Card)=>c.visible?c.nativeParentId??c.id:c.id;
 const beforeRoots=new Map<string,Card[]>(),afterRoots=new Map<string,Card[]>();for(const [cards,map]of [[before,beforeRoots],[after,afterRoots]] as const)for(const c of cards)map.set(lineage(c),[...(map.get(lineage(c))??[]),c]);
 const consumed=new Set<string>();
 for(const card of after){
  const exact=before.filter(c=>c.id===card.id),root=beforeRoots.get(lineage(card))??[];
  const old=exact.length===1?exact[0]:card.visible&&root.length===1&&afterRoots.get(lineage(card))?.length===1?root[0]:undefined;
  if(old)consumed.add(old.id);
  if(old&&(old.zone!==card.zone||old.zone==='battlefield'&&old.controller!==card.controller||old.zoneId!==card.zoneId&&card.zone==='exile')){
   // Both endpoints must authorize the name. A hidden endpoint never borrows old metadata.
   const name=old.visible&&card.visible?title(card):'A card';
   add({kind:'movement',text:old.zone===card.zone?`${name} changed ${card.zone==='battlefield'?'controller':'exile group'}.`:`${name} moved from ${zoneNames[old.zone].toLowerCase()} to ${zoneNames[card.zone].toLowerCase()}.`,objectId:card.visible?card.id:undefined,owner:location(card),zone:card.zone,zoneId:card.zoneId});
  }else if(!old&&card.zone!=='stack')add({kind:'movement',text:`${title(card)} is now in ${zoneNames[card.zone].toLowerCase()}.`,objectId:card.visible?card.id:undefined,owner:location(card),zone:card.zone,zoneId:card.zoneId});
  if(card.visible&&card.zone==='battlefield'&&old?.attachedTo!==card.attachedTo){
   if(card.attachedTo){const host=next.cards.find(c=>c.id===card.attachedTo),player=next.players.find(p=>p.id===card.attachedTo);add({kind:'attachment',text:`${title(card)} is now attached to ${host?.visible?host.name:player?.name??'a native object'}.`,objectId:card.id,owner:card.controller,zone:'battlefield'});}
   else if(old?.attachedTo)add({kind:'attachment',text:`${title(card)} is no longer attached.`,objectId:card.id,owner:card.controller,zone:'battlefield'});
  }
 }
 for(const old of before)if(!consumed.has(old.id)&&!after.some(c=>c.id===old.id)){
  // A disappearing token may cease to exist. A changed/unlinked ID has no proven destination.
  if(old.zone==='battlefield'||old.zone==='stack'||old.zone==='command')add({kind:old.zone==='stack'?'stack':'movement',text:`${title(old)} left ${zoneNames[old.zone].toLowerCase()}; destination not supplied in this view.`,owner:location(old),zone:old.zone});
 }
 for(const player of next.players){const old=previous.players.find(p=>p.id===player.id);if(old&&old.life!==player.life)add({kind:'life',text:`${player.name} life: ${old.life} → ${player.life}.`,objectId:player.id});}
 // Native prose is presented as native prose, without deriving a cause or object identity from it.
 const oldLog=previous.log??[],newLog=next.log??[];let overlap=0;if(oldLog.length<=newLog.length&&oldLog.every((v,i)=>v===newLog[i]))overlap=oldLog.length;
 else for(let n=Math.min(1000,oldLog.length,newLog.length);n>0;n--)if(oldLog[oldLog.length-n]===newLog[0]&&oldLog.slice(-n).every((v,i)=>v===newLog[i])){overlap=n;break;}
 if(overlap||!oldLog.length)for(const line of newLog.slice(overlap).filter(line=>/^(GAME |ENGINE )/.test(line)&&/damage|dies|destroy|sacrific|discard|counter|resolv|exil|draw|return|command/i.test(line)).slice(-3))add({kind:'engine',text:line.replace(/^(GAME |ENGINE )/,'Engine: ').slice(0,500)});
 return events.slice(-16);
}
