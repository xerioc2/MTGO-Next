import {ChangeDetectionStrategy,Component,computed,input} from '@angular/core';

/** Original letter medallions, not reproduced Magic artwork. Native cost text only. */
@Component({selector:'mtgo-mana',standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,template:`
 <span class="mana-cost-symbols" [attr.aria-label]="cost()">@for(symbol of symbols();track $index){<span class="mana-orb" [attr.data-mana]="symbol" aria-hidden="true">{{symbol}}</span>}@if(!symbols().length){<span>{{cost()}}</span>}</span>`,styles:`
 :host{display:inline-block}.mana-cost-symbols{display:inline-flex;align-items:center;gap:2px;flex-wrap:wrap}.mana-orb{display:inline-grid;place-items:center;min-width:var(--mana-size,17px);height:var(--mana-size,17px);padding:0 var(--mana-pad,3px);border-radius:50%;font:700 var(--mana-font,10px)/1 system-ui,sans-serif;color:#16212b;background:#c4c9c6;box-shadow:inset 0 1px 1px #fff9,0 1px 2px #0009;border:1px solid #ffffff45;letter-spacing:0}.mana-orb[data-mana=W]{background:#eadfbd}.mana-orb[data-mana=U]{background:#86bed2}.mana-orb[data-mana=B]{background:#b4a6c7}.mana-orb[data-mana=R]{background:#dc9a80}.mana-orb[data-mana=G]{background:#8fbd9a}.mana-orb[data-mana*="/"]{background:linear-gradient(130deg,#c6d8b6 48%,#a3bfce 49%);font-size:8px;min-width:23px}`})
export class ManaSymbols {
 readonly cost=input<string|null|undefined>('');
 readonly symbols=computed(()=>[...(this.cost()??'').matchAll(/\{([^{}]{1,12})\}/g)].map(m=>m[1]));
}
