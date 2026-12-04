import {ChangeDetectionStrategy,Component,input,output} from '@angular/core';
import {Card} from './models';

@Component({
 selector:'mtgo-game-card',standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,
 template:`<article class="game-card" [class.tapped]="card().tapped" [class.offered]="selectable()" [class.selected-target]="selected()" [class.attacking]="attacking()" [class.blocking]="blocking()" [class.unavailable]="!selectable()" [attr.data-object-id]="card().id"
  (mouseenter)="preview.emit(card().id)" (mouseleave)="preview.emit(null)" (focusin)="preview.emit(card().id)" (focusout)="preview.emit(null)">
  <button class="inspect-trigger" [disabled]="!card().visible" [attr.aria-label]="'Inspect '+displayName()" [attr.aria-pressed]="pinned()" (click)="pin.emit(card().id)">
    <small class="mana-cost">{{card().visible?card().manaCost:''}}</small><b>{{displayName()}}</b>
    <span class="placeholder-art" aria-hidden="true">◇</span>
    <small>{{card().visible?(card().typeLine??card().zone):'Hidden permanent'}}</small>
    @if(card().visible&&card().power!=null){<strong class="power">{{card().power}} / {{card().toughness}}</strong>}
    @if(card().tapped){<small class="tap-badge">↷ Tapped</small>}@else{<small>Untapped</small>}
    @if(card().visible&&card().damage){<small class="damage-badge">{{card().damage}} damage</small>}
    @if(attacking()){<small class="combat-badge">Attacking</small>}@if(blocking()){<small class="combat-badge">Blocking</small>}
    @if(card().visible&&card().attachedTo){<small>Attached</small>}
    @for(counter of counterEntries();track counter[0]){<small class="counter-badge">{{counter[1]}} {{counter[0]}}</small>}
  </button>
  @if(selectable()){<button class="card-select" [disabled]="disabled()" [attr.data-card-action]="card().id" (click)="choose.emit(card().id)">Select {{displayName()}}</button>}
  @if(selected()){<small class="selection-badge">Selected by engine</small>}
 </article>`
})
export class GameCard {
 readonly card=input.required<Card>();readonly selectable=input(false);readonly selected=input(false);readonly pinned=input(false);
 readonly attacking=input(false);readonly blocking=input(false);readonly disabled=input(false);
 readonly preview=output<string|null>();readonly pin=output<string>();readonly choose=output<string>();
 displayName(){return this.card().visible?(this.card().name??'Card'):'Face-down card';}
 counterEntries(){return this.card().visible?Object.entries(this.card().counters??{}):[];}
}
