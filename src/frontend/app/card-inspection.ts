import {ChangeDetectionStrategy,Component,computed,effect,input,output,signal,untracked} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Card} from './models';import {CardArtwork} from './card-artwork';
interface PrintedFace {name:string;manaCost?:string;typeLine:string;oracleText:string;}
@Component({selector:'mtgo-card-inspection',standalone:true,imports:[CardArtwork,FormsModule],changeDetection:ChangeDetectionStrategy.OnPush,template:`
 <section class="card-inspector" [attr.aria-label]="inspectionLabel()">
  <div class="inspection-heading"><small>{{pinned()?'PINNED CARD':'CARD PREVIEW'}}</small><button (click)="close.emit()" [attr.aria-label]="closeLabel()">×</button></div>
  @if(card().visible){<h2>{{card().name}}</h2><p>{{card().manaCost}} · {{card().typeLine??card().zone}}</p>
   @if(faces().length>1){<label>Printed face<select aria-label="Inspect printed card face" [ngModel]="face()" (ngModelChange)="face.set(+$event)">@for(value of faces();track $index){<option [ngValue]="$index">{{value.name}}</option>}</select></label><small>Inspection only. This does not transform or play the card.</small>}
   <div class="inspection-art"><mtgo-card-artwork [printingId]="card().printingId" [visible]="card().visible" [face]="face()" size="normal" [label]="card().name??'Card'" [credit]="true" /></div>
   <div class="current-characteristics">@if(card().power!=null){<strong>{{card().power}} / {{card().toughness}}</strong><span>{{card().damage??0}} marked damage</span>}@if(card().loyalty){<span>Loyalty {{card().loyalty}}</span>}@if(card().defense){<span>Defense {{card().defense}}</span>}@if(card().token){<span>Token</span>}
   @for(counter of counters();track counter[0]){<span>{{counter[1]}} {{counter[0]}} counters</span>}</div>
   @if(face()!==nativeFace()&&faces()[face()];as printed){<h3>Printed face · {{printed.name}}</h3><p>{{printed.manaCost}} · {{printed.typeLine}}</p><p class="rules-text">{{printed.oracleText}}</p><h3>Current engine view</h3>}
   @for(rule of card().rules??[];track $index){<p class="rules-text">{{rule}}</p>}@if(!card().rules?.length){<p>No rules text supplied by this provider.</p>}
   @if(card().attachedTo){<p>Attached to {{attachedTo()||card().attachedTo}}</p>}@for(name of attachments();track $index){<p>Attachment: {{name}}</p>}
   <dl class="inspection-facts"><div><dt>Zone</dt><dd>{{zoneLabel()||card().zone}}</dd></div><div><dt>Owner</dt><dd>{{ownerName()||'Not supplied by engine'}}</dd></div><div><dt>Controller</dt><dd>{{controllerName()||'Not supplied by engine'}}</dd></div><div><dt>State</dt><dd>{{card().tapped?'Tapped':'Untapped'}}{{card().phasedOut?' · Phased out':''}}{{card().transformed?' · Transformed':''}}{{card().flipped?' · Flipped':''}}</dd></div></dl>
   @if(card().printingId){<p class="printing-identity">Printing: {{card().printingId}}</p>}
   @if(!pinned()){<button (click)="pin.emit(card().id)">Pin {{card().name}}</button>}
  }@else{<h2>Face-down card</h2><p>Hidden information is not available for inspection.</p>}
 </section>`,styles:`:host{display:block;min-height:0}.card-inspector{margin:0;background:#162226;border:1px solid #78938b;border-radius:8px;max-height:52dvh;overflow:auto;padding:12px;color:#e8eee7}.inspection-heading{display:flex;justify-content:space-between;align-items:center}.inspection-heading small{font-size:9px;letter-spacing:1.5px;color:#a6b9aa}button,select{background:#243238;color:inherit;border:1px solid #455453;border-radius:4px;padding:5px 8px;cursor:pointer}h2{font:22px Georgia,serif;margin:10px 0}h3{font-size:12px}p{font-size:12px;line-height:1.55;margin:8px 0}.rules-text{white-space:pre-wrap}.current-characteristics{display:flex;gap:7px;flex-wrap:wrap;align-items:center}.current-characteristics span{font-size:11px;padding:3px;background:#26383a;border-radius:4px}.printing-identity{font-size:10px;color:#a4b6b5;overflow-wrap:anywhere}.inspection-art{max-width:250px;margin:auto}.inspection-art mtgo-card-artwork:not(.has-image){display:none}.inspection-art:has(.has-image){padding-bottom:30px}label{display:flex;flex-direction:column;gap:6px;font-size:11px}small{font-size:10px;color:#b1bcb7}`})
export class CardInspection {
 readonly card=input.required<Card>();readonly pinned=input(false);readonly inspectionLabel=input('Card inspection');readonly closeLabel=input('Close card inspection');readonly ownerName=input('');readonly controllerName=input('');readonly zoneLabel=input('');readonly attachedTo=input('');readonly attachments=input<string[]>([]);
 readonly close=output<void>();readonly pin=output<string>();readonly face=signal(0);readonly faces=signal<PrintedFace[]>([]);private printing='';private readonly identity=computed(()=>{const c=this.card();return c.visible?(c.printingId??'')+'|'+(c.transformed?1:0):'';});
 nativeFace(){return this.card().transformed?1:0;}counters(){return this.card().visible?Object.entries(this.card().counters??{}):[];}
 constructor(){effect(cleanup=>{this.identity();const c=untracked(()=>this.card()),id=c.visible?c.printingId??'':'';this.face.set(c.transformed?1:0);if(id===this.printing&&untracked(()=>this.faces().length))return;this.printing=id;this.faces.set([]);if(!id)return;const abort=new AbortController();cleanup(()=>abort.abort());
  void fetch('/api/cards/inspect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id}),signal:abort.signal}).then(async response=>{if(!response.ok)return;const value=await response.json();if(!abort.signal.aborted&&this.printing===id&&Array.isArray(value.faces))this.faces.set(value.faces.slice(0,2));}).catch(()=>{});
 });}
}
