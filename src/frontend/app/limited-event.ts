import {Component,OnInit,OnDestroy,signal,computed,output} from '@angular/core';
import {FormsModule} from '@angular/forms';

export interface PoolCard {id:string;name:string;set:string;number:string;manaCost:string;manaValue:number;colors:string[];types:string[];typeLine:string;rarity:string;rules:string[];quantity:number;main:number;power?:string;toughness?:string;}
export interface SealedConfiguration {id:string;name:string;setCode:string;boosters:number;minimumDeckSize:number;playerCounts:number[];opponents:string[];collation:string;}
export interface LimitedEventState {
 protocolVersion:number;sessionId:string;revision:number;status:string;nativeState:string;configurations:SealedConfiguration[];configuration:string;playerCount:number;roundCount:number;
 tableId?:string;eventId?:string;playerId?:string;startCommandId?:string;decisionId?:string;decisionRevision:number;decisionTableId?:string;phase?:string;timeRemaining:number;pending:boolean;submission:string;poolFingerprint?:string;
 pool:PoolCard[];basics:PoolCard[];standings:{name:string;state:string;points:number;results:string;quit:boolean}[];games:{round:number;matchId:string;gameId:string;tableId:string;players:string;state:string;result:string}[];
 startedAt?:string;endedAt?:string;error?:string;recovery:string;
}
interface Draft {event:string;fingerprint:string;player:string;table:string;phase:string;main:Record<string,number>;extra:Record<string,number>;}
@Component({selector:'mtgo-limited-event',standalone:true,imports:[FormsModule],templateUrl:'./limited-event.html',styleUrl:'./limited-event.css'})
export class LimitedEventComponent implements OnInit,OnDestroy {
 readonly play=output<void>();readonly status=output<string>();readonly event=signal<LimitedEventState|null>(null);
 readonly configuration=signal('m10-six');readonly players=signal(2);readonly query=signal('');readonly color=signal('');readonly type=signal('');readonly rarity=signal('');readonly mana=signal('');readonly sort=signal('mana');
 readonly main=signal<Record<string,number>>({});readonly extra=signal<Record<string,number>>({});readonly inspected=signal<PoolCard|null>(null);readonly busy=signal(false);readonly connected=signal(false);readonly dirty=signal(false);readonly error=signal('');readonly note=signal('');readonly closeConfirmed=signal(false);
 private timer?:ReturnType<typeof setTimeout>;private disposed=false;private reading=false;private scope='';private awaitingGame=false;private transportError='';
 readonly active=computed(()=>!!this.event()&&!['idle','finished','failed','terminated'].includes(this.event()!.status));
 readonly editable=computed(()=>this.connected()&&!this.busy()&&!this.event()?.pending&&!!this.event()?.decisionId&&['construction','sideboard'].includes(this.event()?.phase??''));
 readonly selectedConfiguration=computed(()=>this.event()?.configurations.find(c=>c.id===this.configuration()));
 readonly minimum=computed(()=>this.event()?.configurations.find(c=>c.id===this.event()?.configuration)?.minimumDeckSize??40);
 readonly total=computed(()=>this.event()?.pool.reduce((n,c)=>n+c.quantity,0)??0);
 readonly mainCount=computed(()=>(this.event()?.pool.reduce((n,c)=>n+(this.main()[c.id]??0),0)??0)+(this.event()?.basics.reduce((n,c)=>n+(this.extra()[c.id]??0),0)??0));
 readonly sideCount=computed(()=>this.total()-(this.event()?.pool.reduce((n,c)=>n+(this.main()[c.id]??0),0)??0));
 readonly filtered=computed(()=>{let cards=(this.event()?.pool??[]).filter(c=>(!this.query()||(c.name+' '+c.typeLine+' '+c.rules.join(' ')).toLowerCase().includes(this.query().toLowerCase()))&&(!this.color()||(this.color()==='C'?!c.colors.length:c.colors.includes(this.color())))&&(!this.type()||c.types.includes(this.type()))&&(!this.rarity()||c.rarity===this.rarity())&&(!this.mana()||(this.mana()==='7+'?c.manaValue>=7:c.manaValue===Number(this.mana()))));return [...cards].sort((a,b)=>this.sort()==='name'?a.name.localeCompare(b.name):this.sort()==='rarity'?a.rarity.localeCompare(b.rarity)||a.name.localeCompare(b.name):a.manaValue-b.manaValue||a.name.localeCompare(b.name));});
 readonly mainCards=computed(()=>(this.event()?.pool??[]).filter(c=>(this.main()[c.id]??0)>0));
 readonly curve=computed(()=>Array.from({length:8},(_,value)=>({label:value===7?'7+':String(value),count:this.event()?.pool.filter(c=>!c.types.includes('land')&&Math.min(c.manaValue,7)===value).reduce((n,c)=>n+(this.main()[c.id]??0),0)??0})));
 readonly colorCounts=computed(()=>['W','U','B','R','G','C'].map(color=>({color,count:this.event()?.pool.filter(c=>color==='C'?!c.colors.length:c.colors.includes(color)).reduce((n,c)=>n+(this.main()[c.id]??0),0)??0})));
 async ngOnInit(){await this.refresh();this.schedule();}
 ngOnDestroy(){this.disposed=true;clearTimeout(this.timer);}
 private schedule(){if(!this.disposed)this.timer=setTimeout(async()=>{await this.refresh();this.schedule();},1000);}
 private async api<T>(body?:unknown):Promise<T>{const r=await fetch('/api/xmage/limited',body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.error??'The local event service is unavailable. Reconnect from the application menu.');return data as T;}
 async refresh(){if(this.reading||this.disposed)return;this.reading=true;try{const state=await this.api<LimitedEventState>();if(this.disposed)return;this.apply(state);if(this.error()===this.transportError)this.error.set('');this.transportError='';this.connected.set(true);}catch(e){if(!this.disposed){this.connected.set(false);this.transportError=(e as Error).message;this.error.set(this.transportError);}}finally{this.reading=false;}}
 private draftKey(){return 'mtgo-limited-draft:'+this.scope;}
 apply(state:LimitedEventState){
  this.event.set(state);this.status.emit(state.status);
  const scope=state.eventId&&state.poolFingerprint?[state.eventId,state.playerId,state.poolFingerprint,state.decisionTableId,state.phase].join(':'):'';
  if(scope!==this.scope||!this.dirty()){
   const changed=scope!==this.scope;if(changed)this.inspected.set(null);this.scope=scope;this.main.set(Object.fromEntries(state.pool.map(c=>[c.id,c.main])));this.extra.set(Object.fromEntries(state.basics.map(c=>[c.id,c.main])));this.dirty.set(false);
   if(changed&&scope&&state.decisionId){try{const saved=JSON.parse(localStorage.getItem(this.draftKey())??'null') as Draft|null;
    if(saved&&saved.event===state.eventId&&saved.fingerprint===state.poolFingerprint&&saved.player===state.playerId&&saved.table===state.decisionTableId&&saved.phase===state.phase){
     const main=Object.fromEntries(state.pool.map(c=>[c.id,Number.isInteger(saved.main[c.id])&&saved.main[c.id]>=0&&saved.main[c.id]<=c.quantity?saved.main[c.id]:c.main]));const extra=Object.fromEntries(state.basics.map(c=>[c.id,Number.isInteger(saved.extra[c.id])&&saved.extra[c.id]>=0&&saved.extra[c.id]<=250?saved.extra[c.id]:c.main]));this.main.set(main);this.extra.set(extra);this.dirty.set(true);this.note.set('Restored your event deck edits. Review them before submitting.');
    }
   }catch{}}
  }
  if(!state.configurations.some(c=>c.id===this.configuration()))this.configuration.set(state.configurations[0]?.id??'');
  if(state.submission==='rejected')this.awaitingGame=false;
  if(this.awaitingGame&&state.status==='playing'){this.awaitingGame=false;this.play.emit();}
 }
 quantity(card:PoolCard,value:number){if(!this.editable()||!Number.isInteger(value)||value<0||value>card.quantity)return;this.main.update(m=>({...m,[card.id]:value}));this.persist();}
 land(card:PoolCard,value:number){if(!this.editable()||!Number.isInteger(value)||value<0||value>250)return;this.extra.update(m=>({...m,[card.id]:value}));this.persist();}
 private persist(){this.dirty.set(true);const s=this.event();if(!s?.decisionId||!this.scope)return;const draft:Draft={event:s.eventId!,fingerprint:s.poolFingerprint!,player:s.playerId!,table:s.decisionTableId!,phase:s.phase!,main:this.main(),extra:this.extra()};localStorage.setItem(this.draftKey(),JSON.stringify(draft));}
 async command(operation:'start'|'save'|'submit'|'close'|'recover'){
  if(this.busy()||!this.connected())return;const s=this.event();if(!s)return;if(operation==='close'&&!this.closeConfirmed())return;
  this.busy.set(true);this.error.set('');this.note.set('');
  const cards=operation==='save'||operation==='submit'?[...s.pool.map(c=>({id:c.id,main:this.main()[c.id]??0})),...s.basics.map(c=>({id:c.id,main:this.extra()[c.id]??0}))]:[];
  try{const result=await this.api<{accepted:boolean;error?:string;state?:LimitedEventState}>({id:crypto.randomUUID(),protocolVersion:1,sessionId:s.sessionId,expectedRevision:operation==='save'||operation==='submit'?s.decisionRevision:s.revision,operation,eventId:operation==='start'?null:s.eventId??null,playerId:operation==='start'?null:s.playerId??null,decisionId:operation==='start'?null:s.decisionId??null,decisionTableId:operation==='start'?null:s.decisionTableId??null,configuration:operation==='start'?this.configuration():null,playerCount:this.players(),cards});
   if(result.state)this.apply(result.state);if(!result.accepted)throw Error(result.error??'The event decision changed. Synchronize and review the current pool.');
   this.dirty.set(false);if(operation==='save')this.note.set('Event deck progress saved. The native event must remain running.');if(operation==='submit'){this.awaitingGame=true;this.note.set('Sent to XMage for validation. Waiting for its authoritative response.');}if(operation==='close')this.closeConfirmed.set(false);
  }catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);await this.refresh();}
 }
}
