import {Component,OnInit,OnDestroy,input,signal,computed} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {CardArtwork} from './card-artwork';import {CardInspection} from './card-inspection';import {limitedCard} from './limited-card';
export interface DraftCard {id:string;printingId:string;name:string;set:string;number:string;manaCost:string;manaValue:number;colors:string[];types:string[];typeLine:string;rarity:string;rules:string[];power?:string;toughness?:string;}
export interface NativeDraftState {
 protocolVersion:number;sessionId:string;revision:number;status:string;eventId?:string;tableId?:string;playerId?:string;draftId?:string;configuration:string;pack:number;pick:number;packCount:number;passing?:string;seats:string[];setNames:string[];
 decisionId?:string;decisionRevision:number;reportedSeconds:number;deadlineUtc?:string;pending:boolean;authority:boolean;booster:DraftCard[];picks:DraftCard[];manualPicksObserved:number;engineSelectionsObserved:number;submission:string;commandId?:string;requestedCardId?:string;error?:string;
}
@Component({selector:'mtgo-native-draft',standalone:true,imports:[FormsModule,CardArtwork,CardInspection],templateUrl:'./native-draft.html',styleUrl:'./native-draft.css'})
export class NativeDraftComponent implements OnInit,OnDestroy {
 readonly previewCard=limitedCard;
 readonly eventId=input.required<string>();readonly state=signal<NativeDraftState|null>(null);readonly selected=signal<string|null>(null);readonly inspected=signal<DraftCard|null>(null);readonly error=signal('');readonly busy=signal(false);readonly connected=signal(false);readonly now=signal(Date.now());readonly search=signal('');readonly color=signal('');readonly mana=signal('');
 readonly remaining=computed(()=>{const s=this.state(),deadline=s?.deadlineUtc;return deadline?Math.max(0,Math.min(s!.reportedSeconds,Math.ceil((Date.parse(deadline)-this.now())/1000))):null;});
 readonly canPick=computed(()=>this.connected()&&!this.busy()&&this.state()?.status==='picking'&&!this.state()?.pending&&!!this.state()?.decisionId);
 readonly selectedCard=computed(()=>this.state()?.booster.find(c=>c.id===this.selected())??null);
 readonly picks=computed(()=>[...(this.state()?.picks??[])].filter(c=>(!this.search()||c.name.toLowerCase().includes(this.search().toLowerCase()))&&(!this.color()||(this.color()==='C'?c.colors.length===0:c.colors.includes(this.color())))&&(!this.mana()||(this.mana()==='7+'?c.manaValue>=7:c.manaValue===Number(this.mana())))).sort((a,b)=>(a.colors.join('')||'Z').localeCompare(b.colors.join('')||'Z')||a.manaValue-b.manaValue||a.name.localeCompare(b.name)));
 private poll?:ReturnType<typeof setInterval>;private clock?:ReturnType<typeof setInterval>;private disposed=false;private reading=false;private transportError='';
 ngOnInit(){void this.refresh();this.poll=setInterval(()=>void this.refresh(),350);this.clock=setInterval(()=>this.now.set(Date.now()),250);}
 ngOnDestroy(){this.disposed=true;if(this.poll)clearInterval(this.poll);if(this.clock)clearInterval(this.clock);}
 apply(next:NativeDraftState){if(next.eventId!==this.eventId())return;const old=this.state();if(old?.sessionId===next.sessionId&&next.revision<old.revision)return;if(old?.sessionId!==next.sessionId||old?.decisionId!==next.decisionId){this.selected.set(null);this.inspected.set(null);}this.state.set(next);}
 async refresh(){if(this.reading||this.disposed)return;this.reading=true;try{const response=await fetch('/api/xmage/draft');if(!response.ok)throw Error('The native draft connection is unavailable. Restore the event session if needed.');const state=await response.json() as NativeDraftState;if(!this.disposed){this.apply(state);this.connected.set(true);if(this.error()===this.transportError)this.error.set('');this.transportError='';}}catch(e){if(!this.disposed){this.connected.set(false);this.transportError=(e as Error).message;this.error.set(this.transportError);}}finally{this.reading=false;}}
 select(card:DraftCard){if(!this.canPick()||!this.state()?.booster.some(c=>c.id===card.id))return;this.selected.set(card.id);this.inspected.set(card);}
 async confirm(){const s=this.state(),card=this.selectedCard();if(!s||!card||!this.canPick())return;this.busy.set(true);this.error.set('');try{
  const response=await fetch('/api/xmage/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),protocolVersion:1,sessionId:s.sessionId,expectedRevision:s.decisionRevision,eventId:s.eventId,tableId:s.tableId,playerId:s.playerId,draftId:s.draftId,decisionId:s.decisionId,pack:s.pack,pick:s.pick,cardId:card.id})});
  const receipt=await response.json();if(receipt.state)this.apply(receipt.state);if(!response.ok||!receipt.accepted)throw Error(receipt.error??'The native pack changed. Review the current decision.');this.selected.set(null);
 }catch(e){this.error.set((e as Error).message+' No pick will be retried automatically.');}finally{this.busy.set(false);await this.refresh();}}
}
