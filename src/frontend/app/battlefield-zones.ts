import {ChangeDetectionStrategy,Component,computed,effect,input,output,signal} from '@angular/core';
import {Card,Snapshot} from './models';import {GameCard} from './game-card';import {attachmentRoot,zoneNames} from './battlefield-presentation';
export interface BattlefieldSide {player:Snapshot['players'][number];command:Card[];groups:{name:string;cards:Card[]}[];}
export interface ZoneSelection {owner:string;zone:string;zoneId?:string|null;objectId?:string;}
@Component({selector:'mtgo-battlefield-zones',standalone:true,imports:[GameCard],changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./battlefield-zones.html',styleUrl:'./battlefield-zones.css'})
export class BattlefieldZones {
 readonly state=input.required<Snapshot>();readonly sides=input.required<BattlefieldSide[]>();readonly hand=input.required<Card[]>();readonly pinned=input<string|null>(null);readonly collapsed=input<Record<string,boolean>>({});readonly disabled=input(false);
 readonly offered=input<string[]>([]);readonly selected=input<string[]>([]);readonly commander=input(false);readonly related=input<string[]>([]);readonly pulses=input<string[]>([]);readonly requested=input<ZoneSelection|null>(null);readonly links=input(false);
 readonly preview=output<string|null>();readonly pin=output<string>();readonly choose=output<string>();readonly collapse=output<string>();readonly toggleLinks=output<void>();readonly selection=signal<ZoneSelection|null>(null);private trigger:HTMLElement|null=null;
 readonly zoneList=['library','graveyard','exile','hand','battlefield','command'];readonly icons:Record<string,string>={library:'▤',graveyard:'▧',exile:'◇',hand:'▱',battlefield:'▦',command:'♜'};
 readonly opponents=computed(()=>Math.max(1,this.sides().filter(s=>s.player.id!==this.state().players[0].id&&!s.player.eliminated).length));
 readonly order=computed(()=>{const s=this.state(),ids=s.seatOrder??s.players.map(p=>p.id);return ids.map(id=>s.players.find(p=>p.id===id)!).filter(Boolean);});
 readonly roots=computed(()=>new Map(this.state().cards.filter(c=>c.zone==='battlefield').map(c=>[c.id,attachmentRoot(c,this.state())])));
 readonly groups=computed(()=>this.sides().map(side=>({id:side.player.id,groups:side.groups.map(group=>({...group,cards:group.cards.filter(c=>this.roots().get(c.id)===c.id)}))})));
 readonly zoneCards=computed(()=>{const q=this.selection();if(!q)return [];return this.state().cards.filter(c=>{
  if(q.zone==='library')return c.zone==='revealed'&&c.zoneId==='library:'+q.owner;
  if(q.zone==='revealed')return c.zone==='revealed'&&(!q.zoneId||c.zoneId===q.zoneId);
  return c.zone===q.zone&&(!q.owner||(q.zone==='battlefield'?c.controller:c.owner)===q.owner)&&(!q.zoneId||c.zoneId===q.zoneId);
 });});
 readonly exileGroups=computed(()=>{const q=this.selection();if(q?.zone!=='exile')return [];const ids=new Set(this.state().cards.filter(c=>c.zone==='exile'&&(!q.owner||c.owner===q.owner)).map(c=>c.zoneId));return this.state().zones.filter(z=>z.name==='exile'&&z.id&&ids.has(z.id));});
 private lineage='';constructor(){effect(()=>{const s=this.state(),key=s.gameId+'/'+s.engine?.sessionId;if(this.lineage&&key!==this.lineage)this.selection.set(null);this.lineage=key;});effect(()=>{const q=this.requested();if(q)this.selection.set(q);});}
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
