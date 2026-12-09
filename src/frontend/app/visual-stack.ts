import {ChangeDetectionStrategy,Component,computed,effect,input,output,signal} from '@angular/core';
import {Card,Snapshot,StackItem} from './models';
import {CardArtwork} from './card-artwork';

export interface StackPile {key:string;start:number;items:StackItem[];}
// Adjacent equivalent visible abilities only. Unknown controllers/sources and hidden objects stay separate.
export function stackPiles(state:Snapshot):StackPile[]{
 const piles:StackPile[]=[];
 for(const [index,item]of state.stack.entries()){
  const card=state.cards.find(c=>c.id===item.id&&c.visible),source=item.source;
  const equivalent=!!item.controller&&!!source?.visible&&!!source.id&&!!card&&item.kind!=='SPELL'&&!!item.rules?.length;
  const key=equivalent?JSON.stringify([item.label,item.controller,item.kind,item.targets??[],item.rules,source,card.manaCost,card.typeLine,card.rules,card.colors,card.printingId]):item.id;
  const last=piles.at(-1);if(equivalent&&last?.key===key)last.items.push(item);else piles.push({key,start:index,items:[item]});
 }
 return piles;
}
@Component({selector:'mtgo-visual-stack',standalone:true,imports:[CardArtwork],changeDetection:ChangeDetectionStrategy.OnPush,styleUrl:'./visual-stack.css',template:`
 <section class="stack-panel" aria-label="Visual stack"><header><div><small>THE STACK</small><h2>{{state().stack.length?state().stack.length+' objects':'All clear'}}</h2></div><span class="order-note">Top resolves next ↓</span></header>
 @if(!state().stack.length){<p class="empty-stack">Spells and abilities appear here.<br />Every response stays in your hands.</p>}
 <div class="stack-scroll" role="list" aria-label="Stack in resolution order">
 @for(pile of piles();track pile.items[0].id){
  <div class="stack-pile" [class.next-pile]="pile.start===0" role="listitem">
  @if(pile.items.length>1){<details class="pile-expander"><summary><span class="pile-emblem">{{pile.items.length}}</span><span><b>{{title(pile.items[0])}}</b><small>{{pile.start===0?'Next to resolve · ':''}}{{pile.items.length}} equivalent abilities · #{{pile.start+1}}–{{pile.start+pile.items.length}}</small><small>{{player(pile.items[0].controller)}} · {{pile.items[0].targets?.length??0}} targets</small></span><span aria-hidden="true">⌄</span></summary>
   <div class="pile-members">@for(item of pile.items;track item.id){
    <details class="stack-object" [attr.data-stack-id]="item.id" [attr.data-object-id]="item.id"><summary (mouseenter)="preview.emit(item.id)" (mouseleave)="preview.emit(null)" (focus)="preview.emit(item.id)" (blur)="preview.emit(null)"><span class="stack-index">{{pile.start+$index+1}}</span><span><b>{{title(item)}}</b><small>{{player(item.controller)}} · {{kindLabel(item.kind)}}</small></span></summary><div class="stack-detail"><p>Source: {{sourceName(item)}}</p>@for(rule of item.rules??[];track $index){<p>{{rule}}</p>}<button (click)="inspect.emit(item.id)">Inspect ability</button>@for(target of item.targets??[];track $index){<button class="target-link" (click)="highlight.emit([target])">→ {{name(target)}}</button>}<small class="identity">Native object {{item.id}}</small></div></details>
   }</div></details>}
  @else{ @for(item of pile.items;track item.id){
   <details class="stack-object" [attr.data-stack-id]="item.id" [attr.data-object-id]="item.id"><summary (mouseenter)="preview.emit(item.id)" (mouseleave)="preview.emit(null)" (focus)="preview.emit(item.id)" (blur)="preview.emit(null)">
    <span class="stack-art" aria-hidden="true"><svg viewBox="0 0 64 88"><defs><linearGradient id="stack-glow" x2="1" y2="1"><stop stop-color="#6c93a1"/><stop offset="1" stop-color="#263744"/></linearGradient></defs><path fill="url(#stack-glow)" d="M0 0h64v88H0z"/><circle cx="32" cy="34" r="18" fill="none" stroke="#d6dfa9" opacity=".6"/><path d="m32 13 8 21-8 22-8-22Zm-30 65 25-22 35 28" fill="none" stroke="#e0e9c9" opacity=".5"/></svg><mtgo-card-artwork [printingId]="art(item)?.printingId" [face]="art(item)?.transformed?1:0" [visible]="!!art(item)?.visible" [label]="title(item)" /></span>
    <span class="stack-heading"><small class="next-label">{{pile.start===0?'NEXT TO RESOLVE':'#'+(pile.start+1)}}</small><b>{{title(item)}}</b><small>{{player(item.controller)}} · {{kindLabel(item.kind)}}</small>@if(item.targets?.length){<small>{{item.targets!.length}} target{{item.targets!.length===1?'':'s'}}</small>}</span><span aria-hidden="true">⌄</span></summary>
    <div class="stack-detail"><p>Source: {{sourceName(item)}}</p>@for(rule of item.rules??card(item.id)?.rules??[];track $index){<p>{{rule}}</p>}
     <button (click)="inspect.emit(item.id)" [disabled]="!card(item.id)?.visible">Pin inspection</button>
     @if(item.source?.visible&&card(item.source!.id)){<button (click)="highlight.emit([item.source!.id])">Highlight source</button>}
     @for(target of item.targets??[];track $index){<button class="target-link" (click)="highlight.emit([target])">→ {{name(target)}}</button>}<small class="identity">Native object {{item.id}}</small></div>
   </details>
  }}
  </div>
 }
 </div>
 @for(label of exits();track $index){<p class="stack-exit">Left stack: {{label}} · see native history for the outcome</p>}
 </section>`})
export class VisualStack {
 readonly state=input.required<Snapshot>();readonly preview=output<string|null>();readonly inspect=output<string>();readonly highlight=output<string[]>();
 readonly piles=computed(()=>stackPiles(this.state()));readonly exits=signal<string[]>([]);private previous:Snapshot|null=null;
 constructor(){effect(()=>{const next=this.state(),old=this.previous;this.previous=next;this.exits.set(old&&old.gameId===next.gameId&&old.engine?.sessionId===next.engine?.sessionId?old.stack.filter(i=>!next.stack.some(n=>n.id===i.id)).slice(0,3).map(i=>i.label):[]);});}
 card(id:string){return this.state().cards.find(c=>c.id===id&&c.visible);}
 art(item:StackItem):Card|undefined{return item.source?.visible?item.source:this.card(item.id);}
 title(item:StackItem){return item.source?.visible?(item.source.name??item.label)+' · '+(item.kind.startsWith('TRIGGERED')?'trigger':'ability'):item.label;}
 sourceName(item:StackItem){return item.source?.visible?item.source.name??'Visible source':item.kind==='SPELL'?item.label:'Not supplied by native view';}
 kindLabel(kind:string){return kind.startsWith('TRIGGERED')?'Triggered ability':kind.startsWith('ACTIVATED')?'Activated ability':kind==='SPELL'?'Spell':kind==='HIDDEN'?'Hidden object':'Native ability';}
 player(id?:string){return this.state().players.find(p=>p.id===id)?.name??'Controller unavailable';}
 name(id:string){return this.state().players.find(p=>p.id===id)?.name??this.card(id)?.name??'Native target (not currently visible)';}
}
