import {Component,input,output} from '@angular/core';
import {GameCard} from './game-card';
import {Card} from './models';

@Component({selector:'mtgo-decision-groups',standalone:true,imports:[GameCard],template:`
  <div class="decision-groups" aria-label="Choose a card group">
  @for(group of groups();track group.id){<section class="decision-group">
    <h3>{{group.label}} <small>{{group.cards.length}} cards</small></h3>
    <div class="decision-group-cards">@for(card of group.cards;track card.id){
      <mtgo-game-card [card]="card" [selectable]="false" [disabled]="disabled()" (preview)="preview.emit($event)" (pin)="pin.emit($event)" />
    }@empty{<p>Empty pile</p>}</div>
    <button class="primary" [attr.data-action-id]="group.id" [disabled]="disabled()" (click)="choose.emit(group.id)">Choose {{group.label.toLowerCase()}}</button>
  </section>}</div>`,styles:`.decision-groups{display:grid;gap:16px}.decision-group{padding:12px;border:1px solid var(--line);border-radius:8px}.decision-group h3{margin:0 0 12px}.decision-group-cards{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.decision-group small{color:var(--muted);font-size:11px}.decision-group mtgo-game-card{--card-scale:.85}`})
export class DecisionGroups {
 readonly groups=input<{id:string;label:string;cards:Card[]}[]>([]);
 readonly disabled=input(false);
 readonly choose=output<string>();readonly preview=output<string|null>();readonly pin=output<string>();
}
