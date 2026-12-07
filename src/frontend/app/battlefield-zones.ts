import {ChangeDetectionStrategy,Component,computed,effect,input,output,signal} from '@angular/core';
import {Card,Snapshot} from './models';import {OfferDrag,offeredDrag,freshDrag,presentationGroups} from './card-interactions';import {GameCard} from './game-card';import {attachmentRoot,zoneNames} from './battlefield-presentation';
export interface BattlefieldSide {player:Snapshot['players'][number];command:Card[];groups:{name:string;cards:Card[]}[];}
export interface ZoneSelection {owner:string;zone:string;zoneId?:string|null;objectId?:string;}
@Component({selector:'mtgo-battlefield-zones',standalone:true,imports:[GameCard],changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./battlefield-zones.html',styleUrl:'./battlefield-zones.css'})
export class BattlefieldZones {
 readonly state=input.required<Snapshot>();readonly sides=input.required<BattlefieldSide[]>();readonly hand=input.required<Card[]>();readonly pinned=input<string|null>(null);readonly collapsed=input<Record<string,boolean>>({});readonly disabled=input(false);
 readonly offered=input<string[]>([]);readonly selected=input<string[]>([]);readonly commander=input(false);readonly related=input<string[]>([]);readonly pulses=input<string[]>([]);readonly requested=input<ZoneSelection|null>(null);readonly links=input(false);
 readonly grouping=input(false);readonly dragToken=signal<OfferDrag|null>(null);readonly eliminatedOpponents=computed(()=>this.state().players.filter(p=>p.id!==this.state().players[0].id&&p.eliminated).length);readonly handBacks=Array.from({length:7},(_,i)=>i);readonly preview=output<string|null>();readonly pin=output<string>();readonly choose=output<string>();readonly collapse=output<string>();readonly toggleLinks=output<void>();readonly selection=signal<ZoneSelection|null>(null);private trigger:HTMLElement|null=null;
 readonly zoneList=['library','graveyard','exile','hand','battlefield','command'];readonly icons:Record<string,string>={library:'▤',graveyard:'▧',exile:'◇',hand:'▱',battlefield:'▦',command:'♜'};
 readonly opponents=computed(()=>Math.max(1,this.sides().filter(s=>s.player.id!==this.state().players[0].id&&!s.player.eliminated).length));
 readonly order=computed(()=>{const s=this.state(),ids=s.seatOrder??s.players.map(p=>p.id);return ids.map(id=>s.players.find(p=>p.id===id)!).filter(Boolean);});
 readonly rows=computed(()=>{const s=this.state(),me=s.players[0],others=s.players.slice(1),active=others.some(p=>!p.eliminated);return [...(active?['minmax(0,1fr)']:[]),...others.filter(p=>p.eliminated).map(()=>'min-content'),me.eliminated?'min-content':'minmax(0,1.50fr)'].join(' ');});
 readonly roots=computed(()=>new Map(this.state().cards.filter(c=>c.zone==='battlefield').map(c=>[c.id,attachmentRoot(c,this.state())])));
 readonly groups=computed(()=>this.sides().map(side=>({id:side.player.id,groups:side.groups.map(group=>({...group,cards:this.grouping()?presentationGroups(group.cards.filter(c=>this.roots().get(c.id)===c.id)).flat():group.cards.filter(c=>this.roots().get(c.id)===c.id)}))})));
 readonly zoneCards=computed(()=>{const q=this.selection();if(!q)return [];return this.state().cards.filter(c=>{
  if(q.zone==='library')return c.zone==='revealed'&&c.zoneId==='library:'+q.owner;
  if(q.zone==='revealed')return c.zone==='revealed'&&(!q.zoneId||c.zoneId===q.zoneId);
  return c.zone===q.zone&&(!q.owner||(q.zone==='battlefield'?c.controller:c.owner)===q.owner)&&(!q.zoneId||c.zoneId===q.zoneId);
 });});
 readonly exileGroups=computed(()=>{const q=this.selection();if(q?.zone!=='exile')return [];const ids=new Set(this.state().cards.filter(c=>c.zone==='exile'&&(!q.owner||c.owner===q.owner)).map(c=>c.zoneId));return this.state().zones.filter(z=>z.name==='exile'&&z.id&&ids.has(z.id));});
 dragOffer(id:string){return offeredDrag(this.state(),id);}
 beginDrag(id:string,event:DragEvent){const offer=this.disabled()?null:this.dragOffer(id);if(!offer||!event.dataTransfer){event.preventDefault();return;}this.dragToken.set(offer);event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('application/x-mtgo-offer',JSON.stringify(offer));}
 cancelDrag(){this.dragToken.set(null);}
 overDrop(event:DragEvent){if(!this.disabled()&&freshDrag(this.state(),this.dragToken())){event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='copy';}}
 drop(event:DragEvent){event.preventDefault();event.stopPropagation();const offer=this.dragToken(),valid=!this.disabled()&&freshDrag(this.state(),offer)&&event.dataTransfer?.getData('application/x-mtgo-offer')===JSON.stringify(offer);this.cancelDrag();if(valid&&offer)this.choose.emit(offer.objectId);}
 groupCount(id:string){if(!this.grouping())return 0;const host=this.state().cards.find(c=>c.id===id),cards=this.state().cards.filter(c=>c.zone==='battlefield'&&c.controller===host?.controller&&this.roots().get(c.id)===c.id);return presentationGroups(cards).find(g=>g[0]?.id===id&&g.length>1)?.length??0;}
 private lineage='';constructor(){effect(()=>{const offer=this.dragToken();if(offer&&!freshDrag(this.state(),offer))this.cancelDrag();});effect(()=>{const s=this.state(),key=s.gameId+'/'+s.engine?.sessionId;if(this.lineage&&key!==this.lineage)this.selection.set(null);this.lineage=key;});effect(()=>{const q=this.requested();if(q)this.selection.set(q);});}
 setGroup(value:string){this.selection.update(q=>q?{...q,zoneId:value||null}:null);}
 groupsFor(id:string){return this.groups().find(g=>g.id===id)?.groups??[];}
 attachments(id:string){return this.state().cards.filter(c=>c.zone==='battlefield'&&c.id!==id&&this.roots().get(c.id)===id);}
 directName(id:string){const c=this.state().cards.find(c=>c.id===id);return c?(c.visible?c.name:'Face-down permanent'):this.state().players.find(p=>p.id===id)?.name??'Native object';}
 zoneName(zone:string){return zoneNames[zone]??zone;}
 count(player:string,zone:string){const provided=this.state().zones.find(z=>z.owner===player&&z.name===zone&&!z.id);return provided?.count??(zone==='battlefield'?this.state().cards.filter(c=>c.zone===zone&&c.controller===player).length:0);}
 canChoose(id:string){return this.offered().includes(id);}
 pulse(owner:string,zone:string){return this.pulses().includes(owner+'/'+zone);}
 clock(seconds:number){return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
 attacking(id:string){return this.state().combat?.some(g=>g.attackers.includes(id))??false;}blocking(id:string){return this.state().combat?.some(g=>g.blockers.includes(id))??false;}
 defending(id:string){return this.state().combat?.some(g=>g.defender===id||this.state().cards.find(c=>c.id===g.defender)?.controller===id)??false;}
 commanderInfo(id:string){return this.state().cards.filter(c=>c.visible&&c.controller===id).flatMap(c=>c.rules?.filter(r=>/^Commander\b/.test(r))??[]);}
 open(owner:string,zone:string,event?:Event){this.trigger=event?.currentTarget as HTMLElement??null;this.selection.set({owner,zone});setTimeout(()=>document.querySelector<HTMLButtonElement>('.zone-viewer .close-zone')?.focus(),0);}
 close(){this.selection.set(null);if(this.trigger?.isConnected)this.trigger.focus();}
 viewerTitle(){const q=this.selection();return q?this.zoneName(q.zone)+' · '+(q.owner?this.state().players.find(p=>p.id===q.owner)?.name??'Native player':'Shared / native groups'):'';}
 groupLabel(card:Card){return this.state().zones.find(z=>z.id&&z.id===card.zoneId)?.label??'';}
}
