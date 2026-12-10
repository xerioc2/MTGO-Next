import {Card,Snapshot} from './models';

/** A local pointer gesture, bound to one exact engine offer. Never a queued action. */
export interface OfferDrag {objectId:string;gameId:string;sessionId:string;decisionId:string;sequence:number;}
export function offeredDrag(state:Snapshot,id:string):OfferDrag|null {
 const e=state.engine,d=e?.decision,c=state.cards.find(c=>c.id===id);
 if(!e||d?.status!=='open'||d.category!=='priority'||state.priorityPlayer!==e.playerId||!c?.visible||c.zone!=='hand'||c.owner!==e.playerId||!d.selectableObjects.includes(id)||!state.actions.some(a=>a.id==='uuid:'+id))return null;
 return {objectId:id,gameId:state.gameId,sessionId:e.sessionId,decisionId:d.id,sequence:state.sequence};
}
export function freshDrag(state:Snapshot,drag:OfferDrag|null):boolean {
 if(!drag)return false;const current=offeredDrag(state,drag.objectId);
 return !!current&&current.gameId===drag.gameId&&current.sessionId===drag.sessionId&&current.decisionId===drag.decisionId&&current.sequence===drag.sequence;
}
/** Grouping changes presentation order only. Every UUID retains its own controls. */
export function presentationGroups(cards:Card[]):Card[][] {
 const groups=new Map<string,Card[]>();
 for(const card of cards){
  // Pose changes must not reorder an existing group while its full card rotates.
  const appearance=card.visible&&(card.printingId||card.token)?JSON.stringify([card.controller,card.owner,card.printingId,card.token,card.name,card.types,card.colors,card.power,card.toughness,card.counters,card.damage,card.attachedTo]):'instance:'+card.id;
  groups.set(appearance,[...(groups.get(appearance)??[]),card]);
 }
 return [...groups.values()];
}
export const tablePhases=['Beginning','Main I','Combat','Main II','End'];
export function phaseGroup(native:string):number {
 const phase=native.toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(/POSTCOMBATMAIN|MAIN2/.test(phase))return 3;
 if(/PRECOMBATMAIN|MAIN1/.test(phase))return 1;
 if(/COMBAT|DECLAREATTACKERS|DECLAREBLOCKERS|DAMAGE/.test(phase))return 2;
 if(/UNTAP|UPKEEP|DRAW|BEGINNING/.test(phase))return 0;
 if(/ENDTURN|ENDSTEP|CLEANUP/.test(phase))return 4;
 return -1;
}
