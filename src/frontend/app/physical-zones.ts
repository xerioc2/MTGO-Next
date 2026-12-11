import {ChangeDetectionStrategy,Component,computed,input,output} from '@angular/core';
import {Card,Snapshot} from './models';import {CardArtwork} from './card-artwork';import {ManaSymbols} from './mana-symbols';

export function authorizedPilePreview(state:Snapshot,owner:string,zone:string):Card|null {
 if(zone==='library')return null; // Library stays face down, including when a separate reveal is authorized.
 if(zone==='graveyard'){
  const metadata=state.zones.find(z=>z.owner===owner&&z.name===zone&&!z.id);
  return metadata?.orderKnown&&metadata.topCardId?state.cards.find(c=>c.id===metadata.topCardId&&c.owner===owner&&c.zone===zone&&c.visible)??null:null;
 }
 // Exile has no asserted order. Explicitly label this a visible card, never a top card.
 return state.cards.find(c=>c.zone===zone&&c.owner===owner&&c.visible)??null;
}
@Component({selector:'mtgo-physical-zones',standalone:true,imports:[CardArtwork,ManaSymbols],changeDetection:ChangeDetectionStrategy.OnPush,styleUrl:'./physical-zones.css',template:`
 <nav class="physical-zones" [attr.aria-label]="playerName()+' card piles'">
 @for(zone of zones;track zone){<div class="pile-place" [class.has-native-action]="available(zone)>0" [class.pile-empty]="count(zone)===0" [class.zone-pulse]="pulses().includes(owner()+'/'+zone)">
  <button class="physical-pile" [attr.data-zone-owner]="owner()" [attr.data-zone]="zone" [attr.aria-label]="'Open '+playerName()+' '+title(zone)" [attr.aria-expanded]="opened()===zone" [attr.aria-description]="description(zone)" [attr.data-pile-preview-id]="face(zone)?.id??null" (mouseenter)="preview.emit(face(zone)?.id??null)" (mouseleave)="preview.emit(null)" (focusin)="preview.emit(face(zone)?.id??null)" (focusout)="preview.emit(null)" (click)="open.emit({zone,event:$event})">
   <span class="pile-face" [class.library-back]="zone==='library'" [attr.data-color]="face(zone)?.colors?.[0]??'C'">
    @if(face(zone);as card){<b class="pile-card-name">{{card.name}}</b><span class="pile-art" aria-hidden="true"><span>{{symbol(card)}}</span><mtgo-card-artwork [printingId]="card.printingId" [face]="card.transformed?1:0" [visible]="card.visible" [label]="card.name??'Card'" /></span><small>{{zone==='graveyard'?'Top card':'Visible card'}}</small>}
    @else if(zone==='library'){<span class="back-sigil" aria-hidden="true">N</span><span class="back-rule" aria-hidden="true"></span>}
    @else{<span class="empty-pile-mark" aria-hidden="true">{{zone==='exile'?'◇':'↧'}}</span><small>{{count(zone)?'View cards':'Empty'}}</small>}
   </span><span class="pile-count">{{count(zone)}}</span>
  </button><span class="pile-label">{{title(zone)}}</span>@if(available(zone)){<small class="pile-actions">{{available(zone)}} available</small>}
 </div>}
 </nav>
 @if(commandEnabled()||command().length){<section class="physical-command" [attr.aria-label]="playerName()+' command zone'">
  <button class="command-zone-open" [attr.data-zone-owner]="owner()" data-zone="command" [attr.aria-label]="'Open '+playerName()+' Command'" (click)="open.emit({zone:'command',event:$event})">Command <b>{{count('command')}}</b></button>
  <div class="command-card-row">@for(card of command();track card.id){<div class="commander-chip" [attr.data-object-id]="card.id"><button class="commander-face" (mouseenter)="preview.emit(card.id)" (mouseleave)="preview.emit(null)" (click)="pin.emit(card.id)" [attr.aria-label]="'Inspect commander '+(card.visible?card.name:'face-down card')" [attr.data-color]="card.visible?card.colors?.[0]:'hidden'"><b>{{card.visible?card.name:'Face-down card'}}</b><span aria-hidden="true">♜</span><mtgo-mana [cost]="card.visible?card.manaCost:''" /></button>@if(offered().includes(card.id)){<button class="commander-cast" [disabled]="disabled()" [attr.data-command-action-id]="'uuid:'+card.id" (click)="choose.emit(card.id)" [attr.aria-label]="'Play or activate commander '+card.name">Play / activate</button>}</div>}</div>
 </section>}
`})
export class PhysicalZones {
 readonly state=input.required<Snapshot>();readonly owner=input.required<string>();readonly playerName=input.required<string>();readonly command=input<Card[]>([]);readonly commandEnabled=input(false);readonly offered=input<string[]>([]);readonly disabled=input(false);readonly pulses=input<string[]>([]);readonly opened=input<string|null>(null);
 readonly open=output<{zone:string;event:Event}>();readonly preview=output<string|null>();readonly pin=output<string>();readonly choose=output<string>();
 readonly zones=['exile','library','graveyard'];
 readonly faces=computed(()=>Object.fromEntries(this.zones.map(z=>[z,authorizedPilePreview(this.state(),this.owner(),z)])));
 face(zone:string){return this.faces()[zone]??null;}
 count(zone:string){return this.state().zones.find(z=>z.owner===this.owner()&&z.name===zone&&!z.id)?.count??0;}
 available(zone:string){return this.state().cards.filter(c=>c.zone===zone&&c.owner===this.owner()&&this.offered().includes(c.id)).length;}
 title(zone:string){return zone[0].toUpperCase()+zone.slice(1);}
 description(zone:string){const card=this.face(zone);return this.count(zone)+' cards. '+(zone==='library'?'Face-down library; contents and order hidden.':card?(zone==='graveyard'?'Native top card: ':'Authorized visible card: ')+card.name:zone==='graveyard'&&this.count(zone)?'Top card not supplied; inspect authorized cards.':'No authorized preview.')+(this.available(zone)?' Native interactions available.':'');}
 symbol(card:Card){return card.types?.includes('CREATURE')?'♞':card.types?.includes('LAND')?'△':card.types?.includes('INSTANT')?'ϟ':card.types?.includes('ARTIFACT')?'⚙':'◇';}
}
