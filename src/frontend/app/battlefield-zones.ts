import {ChangeDetectionStrategy,Component,computed,input,output} from '@angular/core';
import {Card,Snapshot} from './models';import {GameCard} from './game-card';
export interface BattlefieldSide {player:Snapshot['players'][number];command:Card[];groups:{name:string;cards:Card[]}[];}
@Component({selector:'mtgo-battlefield-zones',standalone:true,imports:[GameCard],changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./battlefield-zones.html',styleUrl:'./battlefield-zones.css'})
export class BattlefieldZones {
 readonly state=input.required<Snapshot>();readonly sides=input.required<BattlefieldSide[]>();readonly hand=input.required<Card[]>();readonly pinned=input<string|null>(null);readonly collapsed=input<Record<string,boolean>>({});readonly disabled=input(false);
 readonly offered=input<string[]>([]);readonly selected=input<string[]>([]);readonly commander=input(false);
 readonly preview=output<string|null>();readonly pin=output<string>();readonly choose=output<string>();readonly collapse=output<string>();
 readonly opponents=computed(()=>Math.max(1,this.sides().filter(s=>s.player.id!==this.state().players[0].id&&!s.player.eliminated).length));
 readonly order=computed(()=>{const s=this.state(),ids=s.seatOrder??s.players.map(p=>p.id);return ids.map(id=>s.players.find(p=>p.id===id)!).filter(Boolean);});
 count(player:string,zone:string){return this.state().zones.find(z=>z.owner===player&&z.name===zone)?.count??0;}
 canChoose(id:string){return this.offered().includes(id);}
 clock(seconds:number){return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
 attacking(id:string){return this.state().combat?.some(g=>g.attackers.includes(id))??false;}blocking(id:string){return this.state().combat?.some(g=>g.blockers.includes(id))??false;}
 defending(id:string){return this.state().combat?.some(g=>g.defender===id||this.state().cards.find(c=>c.id===g.defender)?.controller===id)??false;}
 name(id:string){return this.state().cards.find(c=>c.id===id)?.name??this.state().players.find(p=>p.id===id)?.name??'Object';}
 commanderInfo(id:string){return this.state().cards.filter(c=>c.visible&&c.controller===id).flatMap(c=>c.rules?.filter(r=>/^Commander\b/.test(r))??[]);}
}
