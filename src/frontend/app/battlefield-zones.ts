import {AfterViewInit,AfterViewChecked,OnDestroy,ElementRef,inject,ChangeDetectionStrategy,Component,computed,effect,input,output,signal} from '@angular/core';
import {Card,Snapshot} from './models';import {OfferDrag,offeredDrag,freshDrag,presentationGroups} from './card-interactions';import {GameCard} from './game-card';import {attachmentRoot,zoneNames} from './battlefield-presentation';
import {PhysicalZones} from './physical-zones';
import {StableTableau,TableLayout,TableRegion,TableRegionView} from './battlefield-layout';
export interface BattlefieldSide {player:Snapshot['players'][number];command:Card[];groups:{name:string;cards:Card[]}[];}
export interface ZoneSelection {owner:string;zone:string;zoneId?:string|null;objectId?:string;}
@Component({selector:'mtgo-battlefield-zones',standalone:true,imports:[GameCard,PhysicalZones],changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./battlefield-zones.html',styleUrls:['./battlefield-table.css','./natural-table.css']})
export class BattlefieldZones implements AfterViewInit,AfterViewChecked,OnDestroy {
 readonly state=input.required<Snapshot>();readonly sides=input.required<BattlefieldSide[]>();readonly hand=input.required<Card[]>();readonly pinned=input<string|null>(null);readonly collapsed=input<Record<string,boolean>>({});readonly disabled=input(false);
 readonly offered=input<string[]>([]);readonly selected=input<string[]>([]);readonly commander=input(false);readonly related=input<string[]>([]);readonly pulses=input<string[]>([]);readonly requested=input<ZoneSelection|null>(null);readonly links=input(false);
 readonly grouping=input(false);readonly dragToken=signal<OfferDrag|null>(null);readonly eliminatedOpponents=computed(()=>this.state().players.filter(p=>p.id!==this.state().players[0].id&&p.eliminated).length);readonly handBacks=Array.from({length:7},(_,i)=>i);readonly preview=output<string|null>();readonly pin=output<string>();readonly choose=output<string>();readonly collapse=output<string>();readonly toggleLinks=output<void>();readonly selection=signal<ZoneSelection|null>(null);private trigger:HTMLElement|null=null;
 readonly baseScale=input(1.1);readonly handScale=input(1.2);readonly viewport=signal({width:1700,height:900});readonly seatSizes=signal<Record<string,{width:number;height:number}>>({});readonly expandedGallery=signal(false);private readonly element=inject(ElementRef<HTMLElement>);private observer?:ResizeObserver;private readonly observed=new Set<Element>();
 readonly layout=input<TableLayout>('natural-grouped');readonly landOverlap=input(true);readonly fullActionLabels=input(false);readonly avatar=input('compass');readonly focusedSeat=signal<string|null>(null);private readonly tableau=new StableTableau();
 handOverlap(){const n=this.hand().length,v=this.viewport(),scale=v.width<=1450 ? .8 : Math.min(this.handScale(),1.08),available=v.width-(v.width<=1450?320:360)-50;return n<2?0:Math.max(-70,Math.min(0,(available-n*104*scale-6*(n-1))/(n-1)));}
 ngAfterViewInit(){if(typeof ResizeObserver!=='undefined'){this.observer=new ResizeObserver(entries=>{for(const entry of entries){const r=entry.contentRect;if(r.width<=0||r.height<=0)continue;if(entry.target===this.element.nativeElement)this.viewport.set({width:r.width,height:r.height});else{const id=(entry.target as HTMLElement).closest<HTMLElement>('[data-seat-id]')?.dataset['seatId'];if(id){const border=(entry.target as HTMLElement).getBoundingClientRect(),width=Math.max(1,border.width-24),height=Math.max(1,border.height-16);const old=this.seatSizes()[id];if(!old||Math.abs(old.width-width)>1||Math.abs(old.height-height)>1)this.seatSizes.update(s=>({...s,[id]:{width,height}}));}}}});this.observer.observe(this.element.nativeElement);this.ngAfterViewChecked();}}
 ngAfterViewChecked(){if(!this.observer)return;for(const node of this.observed)if(!node.isConnected){this.observer.unobserve(node);this.observed.delete(node);}for(const node of this.element.nativeElement.querySelectorAll('.permanent-lanes'))if(!this.observed.has(node)){this.observed.add(node);this.observer.observe(node);}}
 ngOnDestroy(){this.observer?.disconnect();}
 position(id:string){if(id===this.state().players[0].id)return 'own';const ids=this.order().map(p=>p.id),start=ids.indexOf(this.state().players[0].id),others=[...ids.slice(start+1),...ids.slice(0,start)];return this.state().players.length>2?['left','far','right'][others.indexOf(id)]??'far':'far';}
 scale(id:string){return this.regionScale(id,'forward');}
 regionScale(id:string,region:TableRegion){
  const area=this.seatSizes()[id]??{width:this.viewport().width*(this.state().players.length>2?.3:.8),height:this.viewport().height*.3};
  const groups=this.groupsFor(id),front=groups.filter(g=>g.region==='forward'),rear=groups.filter(g=>g.region==='rear'),frontCount=front.reduce((n,g)=>n+g.cards.length,0),rearCount=rear.reduce((n,g)=>n+g.cards.length,0);
  const side=['left','right'].includes(this.position(id))&&this.focusedSeat()!==id,n=frontCount+rearCount,compact=this.layout()==='competitive';
  let scale=Math.min(this.baseScale()*(n<4?1.12:n<9?1:n<20?.87:.75),compact?.85:1.25),resource=Math.min(.9,scale*.75);
  const labels=this.layout()==='types'?14:3,buttons=this.fullActionLabels()?24:0;
  const familyWidth=(c:Card)=>this.attachments(c.id).length*(162*.55+4);
  const frontUnits=front.reduce((sum,g)=>sum+g.cards.length*(g.compact?162:196),0),frontExtra=front.reduce((sum,g)=>sum+g.cards.reduce((n,c)=>n+familyWidth(c),0)+7,0);
  const rearUnits=rear.reduce((sum,g)=>sum+g.cards.reduce((n,_,i)=>n+162-(this.overlaps(g.cards,i)?44:0),0),0),rearExtra=rear.reduce((sum,g)=>sum+g.cards.reduce((n,c)=>n+familyWidth(c),0)+7,0);
  for(let i=0;i<45;i++){
   const resourceWidth=rearCount&&frontCount&&side?162*resource+6:0,forwardWidth=Math.max(80,area.width-resourceWidth-10);
   const frontSpan=frontUnits*scale+frontExtra,frontRows=Math.max(1,Math.ceil(frontSpan/forwardWidth));
   const rearSpan=rearUnits*resource+rearExtra;
   const rearRows=side?rearCount:Math.max(1,Math.ceil(rearSpan/Math.max(80,area.width-8)));
   const frontHeight=frontCount?frontRows*(196*scale+buttons+labels):0,rearHeight=rearCount?rearRows*(162*resource+buttons+labels):0;
   const needed=side?Math.max(frontHeight,rearHeight):frontHeight+rearHeight+(frontCount&&rearCount?6:0);
   if(needed<=area.height-8&&Math.max(196*scale,162*resource)<=area.width-8)break;
   if(scale<=.46)break;scale=Math.max(.46,scale*.96);resource=Math.max(.38,Math.min(.9,scale*.75));
  }
  return Math.round((region==='rear'?resource:scale)*100)/100;
 }
 readonly zoneList=['library','graveyard','exile','hand','battlefield','command'];readonly icons:Record<string,string>={library:'▤',graveyard:'▧',exile:'◇',hand:'▱',battlefield:'▦',command:'♜'};
 readonly opponents=computed(()=>Math.max(1,this.sides().filter(s=>s.player.id!==this.state().players[0].id&&!s.player.eliminated).length));
 readonly order=computed(()=>{const s=this.state(),ids=s.seatOrder??s.players.map(p=>p.id);return ids.map(id=>s.players.find(p=>p.id===id)!).filter(Boolean);});
 readonly rows=computed(()=>{const s=this.state(),me=s.players[0],others=s.players.slice(1),active=others.some(p=>!p.eliminated);return [...(active?['minmax(0,1fr)']:[]),...others.filter(p=>p.eliminated).map(()=>'min-content'),me.eliminated?'min-content':'minmax(0,1.50fr)'].join(' ');});
 readonly roots=computed(()=>new Map(this.state().cards.filter(c=>c.zone==='battlefield').map(c=>[c.id,attachmentRoot(c,this.state())])));
 readonly groups=computed(()=>this.tableau.project(this.state(),this.layout(),this.grouping()));
 regionsFor(id:string):TableRegionView[]{const groups=this.groupsFor(id);return (['forward','rear'] as const).map(name=>({name,groups:groups.filter(g=>g.region===name)})).filter(r=>r.groups.length);}
 readonly zoneCards=computed(()=>{const q=this.selection();if(!q)return [];const cards=this.state().cards.filter(c=>{
  if(q.zone==='library')return c.zone==='revealed'&&c.zoneId==='library:'+q.owner;
  if(q.zone==='revealed')return c.zone==='revealed'&&(!q.zoneId||c.zoneId===q.zoneId);
  if(q.zone==='hand'&&q.owner!==this.state().players[0].id)return false;
  return c.zone===q.zone&&(!q.owner||(q.zone==='battlefield'?c.controller:c.owner)===q.owner)&&(!q.zoneId||c.zoneId===q.zoneId);
 });return q.zone==='graveyard'&&this.state().zones.some(z=>z.owner===q.owner&&z.name==='graveyard'&&z.orderKnown)?cards.reverse():cards;});
 readonly exileGroups=computed(()=>{const q=this.selection();if(q?.zone!=='exile')return [];const ids=new Set(this.state().cards.filter(c=>c.zone==='exile'&&(!q.owner||c.owner===q.owner)).map(c=>c.zoneId));return this.state().zones.filter(z=>z.name==='exile'&&z.id&&ids.has(z.id));});
 dragOffer(id:string){return offeredDrag(this.state(),id);}
 beginDrag(id:string,event:DragEvent){const offer=this.disabled()?null:this.dragOffer(id);if(!offer||!event.dataTransfer){event.preventDefault();return;}this.dragToken.set(offer);event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('application/x-mtgo-offer',JSON.stringify(offer));}
 cancelDrag(){this.dragToken.set(null);}
 overDrop(event:DragEvent){if(!this.disabled()&&freshDrag(this.state(),this.dragToken())){event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='copy';}}
 drop(event:DragEvent){event.preventDefault();event.stopPropagation();const offer=this.dragToken(),valid=!this.disabled()&&freshDrag(this.state(),offer)&&event.dataTransfer?.getData('application/x-mtgo-offer')===JSON.stringify(offer);this.cancelDrag();if(valid&&offer)this.choose.emit(offer.objectId);}
 groupCount(id:string){if(!this.grouping()||this.layout()==='natural')return 0;const host=this.state().cards.find(c=>c.id===id);if(!host||this.layout()==='natural-grouped'&&!host.types?.includes('LAND')&&!host.token)return 0;const cards=this.groupsFor(host.controller).flatMap(g=>g.cards);return presentationGroups(cards).find(g=>g[0]?.id===id&&g.length>1)?.length??0;}
 overlaps(cards:Card[],index:number){return this.landOverlap()&&this.grouping()&&this.layout()!=='natural'&&index>0&&presentationGroups([cards[index-1],cards[index]]).length===1;}
 // Clock/view refreshes do not change a pending decision. Capture its native
 // revision; the application still creates a fresh command context on submit.
 actionContext(id:string){const s=this.state(),e=s.engine,d=e?.decision;return e&&d?.status==='open'&&this.canChoose(id)?[s.gameId,e.sessionId,d.id,d.revision,id].join('/'):'';}
 focusSeat(id:string){this.focusedSeat.update(current=>current===id?null:id);}
 avatarSymbol(id:string){return id===this.state().players[0].id?({compass:'◇',leaf:'❧',spark:'ϟ',crown:'♜'}[this.avatar()]??'◇'):'◇';}
 private lineage='';constructor(){effect(()=>{const offer=this.dragToken();if(offer&&!freshDrag(this.state(),offer))this.cancelDrag();});effect(()=>{const s=this.state(),key=s.gameId+'/'+s.engine?.sessionId;if(this.lineage&&key!==this.lineage){this.selection.set(null);this.focusedSeat.set(null);}if(this.focusedSeat()&&!s.players.some(p=>p.id===this.focusedSeat()))this.focusedSeat.set(null);this.lineage=key;});effect(()=>{const q=this.requested();if(q)this.selection.set(q);});}
 setGroup(value:string){this.selection.update(q=>q?{...q,zoneId:value||null}:null);}
 groupsFor(id:string){return this.groups().get(id)??[];}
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
