import {Card,Snapshot} from './models';
import {attachmentRoot} from './battlefield-presentation';
import {presentationGroups} from './card-interactions';

export type TableLayout='natural-grouped'|'natural'|'types'|'competitive';
export type TableRegion='forward'|'rear';
export interface TableCluster {name:string;region:TableRegion;compact:boolean;cards:Card[];}
export interface TableRegionView {name:TableRegion;groups:TableCluster[];}
// Current native characteristics classify placement only. In particular a land
// creature belongs to combat; printed names/rules never establish mana abilities.
export function permanentCluster(card:Card):Omit<TableCluster,'cards'> {
 const types=card.visible?card.types??[]:[];
 if(types.includes('CREATURE'))return {name:'Creatures',region:'forward',compact:false};
 if(types.includes('PLANESWALKER'))return {name:'Planeswalkers',region:'forward',compact:false};
 if(types.includes('BATTLE'))return {name:'Battles',region:'forward',compact:false};
 if(types.includes('LAND'))return {name:'Lands',region:'rear',compact:true};
 if(types.includes('ARTIFACT'))return {name:'Artifacts',region:'forward',compact:true};
 if(types.includes('ENCHANTMENT'))return {name:'Enchantments',region:'forward',compact:true};
 return {name:'Other permanents',region:'forward',compact:true};
}
const typeOrder=['Creatures','Planeswalkers','Battles','Artifacts','Enchantments','Other permanents','Lands'];
/** Per-game first-seen ordering, unaffected by tapped flags, priority or offers. */
export class StableTableau {
 private lineage='';private ranks=new Map<string,number>();private next=0;
 project(state:Snapshot,layout:TableLayout,grouping:boolean):Map<string,TableCluster[]> {
  const key=state.gameId+'/'+state.engine?.sessionId;if(key!==this.lineage){this.lineage=key;this.ranks.clear();this.next=0;}
  const battlefield=state.cards.filter(c=>c.zone==='battlefield');
  for(const card of battlefield)if(!this.ranks.has(card.id))this.ranks.set(card.id,this.next++);
  if(this.ranks.size>6000){const live=new Set(battlefield.map(c=>c.id));for(const id of this.ranks.keys())if(!live.has(id))this.ranks.delete(id);}
  const result=new Map<string,TableCluster[]>();
  for(const player of state.players){
   const roots=battlefield.filter(c=>c.controller===player.id&&attachmentRoot(c,state)===c.id).sort((a,b)=>this.ranks.get(a.id)!-this.ranks.get(b.id)!);
   const clusters=new Map<string,TableCluster>();
   for(const card of roots){const descriptor=permanentCluster(card),cluster=clusters.get(descriptor.name)??{...descriptor,cards:[]};cluster.cards.push(card);clusters.set(cluster.name,cluster);}
   for(const cluster of clusters.values())if(grouping&&layout!=='natural'){
    // Only resources/tokens naturally group. A compact/type view may group all
    // equivalent appearances; every offered instance still has its own control.
    const enabled=layout==='competitive'||layout==='types'||cluster.region==='rear';
    if(enabled)cluster.cards=presentationGroups(cluster.cards).flat();
    else {const tokens=cluster.cards.filter(c=>c.token);if(tokens.length>1){const ordered=presentationGroups(tokens).flat();let i=0;cluster.cards=cluster.cards.map(c=>c.token?ordered[i++]:c);}}
   }
   result.set(player.id,[...clusters.values()].sort((a,b)=>typeOrder.indexOf(a.name)-typeOrder.indexOf(b.name)));
  }
  return result;
 }
}
