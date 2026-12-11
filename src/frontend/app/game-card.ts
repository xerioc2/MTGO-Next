import {ChangeDetectionStrategy,Component,effect,input,output,signal,OnDestroy} from '@angular/core';
import {Card} from './models';
import {CardArtwork} from './card-artwork';
import {ManaSymbols} from './mana-symbols';

@Component({
 selector:'mtgo-game-card',standalone:true,imports:[CardArtwork,ManaSymbols],changeDetection:ChangeDetectionStrategy.OnPush,styleUrl:'./game-card.css',host:{'[class.compact-card]':'compact()','[class.permanent-card]':"card().zone==='battlefield'"},
 template:`<div class="card-slot"><article class="game-card" [class.tapped]="card().zone==='battlefield'&&card().tapped" [class.relationship-highlight]="related()" [class.offered]="selectable()" [class.selected-target]="selected()" [class.attacking]="attacking()" [class.blocking]="blocking()" [class.unavailable]="!selectable()" [class.stat-change]="changed()" [class.land-card]="card().types?.includes('LAND')" [attr.data-color]="card().visible?(card().colors?.length===1?card().colors![0]:card().colors?.length?'M':'C'):'hidden'" [attr.data-object-id]="card().id" [attr.data-tapped]="card().tapped" [draggable]="dragEnabled()&&!disabled()" (dragstart)="dragStarted.emit($event)" (dragend)="dragEnded.emit()"
  (mouseenter)="preview.emit(card().id)" (mouseleave)="preview.emit(null)" (focusin)="preview.emit(card().id)" (focusout)="preview.emit(null)">
  <button class="inspect-trigger" [disabled]="!card().visible" [attr.aria-label]="'Inspect '+displayName()" [attr.aria-describedby]="card().zone==='battlefield'?tapDescriptionId:null" [attr.aria-pressed]="pinned()" (click)="pin.emit(card().id)">
    <div class="card-title"><b>{{displayName()}}</b><small class="mana-cost"><mtgo-mana [cost]="card().visible?card().manaCost:''" /></small></div>
    <div class="card-visual"><div class="original-illustration" aria-hidden="true"><svg viewBox="0 0 120 150"><defs><linearGradient id="original-card-glow" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".7"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><circle cx="61" cy="45" r="24" fill="none" stroke="currentColor" opacity=".45"/><path d="M0 128 30 72 53 104 82 53 120 125V150H0Z" fill="currentColor" opacity=".35"/><path d="M0 141 42 110 68 131 99 91 120 112V150H0Z" fill="currentColor" opacity=".3"/><path d="M60 13V78M28 46H93" stroke="currentColor" opacity=".28"/><path d="m60 30 16 16-16 16-16-16Z" fill="none" stroke="currentColor"/></svg><strong class="type-emblem">{{kindIcon()}}</strong><span>{{card().visible&&card().token?'TOKEN':card().visible?'MTGO NEXT':'HIDDEN'}}</span></div>
      <mtgo-card-artwork [printingId]="card().printingId" [face]="card().transformed?1:0" [visible]="card().visible" [label]="displayName()" />
    </div>
    <small class="card-type">{{card().visible?(card().typeLine??card().zone):'Hidden permanent'}}</small>
    @if(card().visible&&card().power!=null){<strong class="power">{{card().power}} / {{card().toughness}}</strong>}
    <div class="card-tags">@if(card().zone==='battlefield'&&card().tapped){<small class="tap-badge">↷ Tapped</small>}
    @if(card().visible&&card().damage){<small class="damage-badge">{{card().damage}} damage</small>}
    @if(card().visible&&card().loyalty){<strong class="loyalty-badge">Loyalty {{card().loyalty}}</strong>}@if(card().visible&&card().defense){<strong class="defense-badge">Defense {{card().defense}}</strong>}
    @if(attacking()){<small class="combat-badge">Attacking</small>}@if(blocking()){<small class="combat-badge">Blocking</small>}
    @if(card().visible&&card().attachedTo){<small>Attached</small>}
    @if(card().visible&&card().transformed){<small>Transformed</small>}@if(card().visible&&card().flipped){<small>Flipped</small>}@if(card().phasedOut){<small>Phased out</small>}
    @for(counter of counterEntries();track counter[0]){<small class="counter-badge">{{counter[1]}} {{counter[0]}}</small>}</div>
  </button>
  @if(selected()){<small class="selection-badge">Selected by engine</small>}
 </article>@if(card().zone==='battlefield'){<span class="tap-description" [id]="tapDescriptionId">{{card().tapped?'Tapped':'Untapped'}} permanent</span>}</div>
 @if(selectable()){<button class="card-select" [disabled]="disabled()" [attr.data-card-action]="card().id" (click)="choose.emit(card().id)">Select {{displayName()}}</button>}`
})
export class GameCard implements OnDestroy {
 private static nextDescription=0;readonly tapDescriptionId='card-tap-description-'+(++GameCard.nextDescription);
 readonly card=input.required<Card>();readonly selectable=input(false);readonly selected=input(false);readonly pinned=input(false);
 readonly related=input(false);readonly attacking=input(false);readonly blocking=input(false);readonly disabled=input(false);
 readonly preview=output<string|null>();readonly pin=output<string>();readonly choose=output<string>();
 readonly compact=input(false);readonly dragEnabled=input(false);readonly dragStarted=output<DragEvent>();readonly dragEnded=output<void>();
 readonly changed=signal(false);private previous='';private timer?:ReturnType<typeof setTimeout>;
 constructor(){effect(()=>{const c=this.card(),next=JSON.stringify([c.power,c.toughness,c.damage,c.loyalty,c.defense,c.counters]);if(this.previous&&next!==this.previous&&c.visible){this.changed.set(true);clearTimeout(this.timer);this.timer=setTimeout(()=>this.changed.set(false),240);}this.previous=next;});}
 ngOnDestroy(){clearTimeout(this.timer);}
 displayName(){return this.card().visible?(this.card().name??'Card'):'Face-down card';}
 kindIcon(){const c=this.card();return !c.visible?'◇':c.types?.includes('CREATURE')?'♞':c.types?.includes('LAND')?'△':c.types?.includes('ARTIFACT')?'⚙':c.types?.includes('INSTANT')?'ϟ':c.types?.includes('PLANESWALKER')?'♜':'✧';}
 counterEntries(){return this.card().visible?Object.entries(this.card().counters??{}):[];}
}
