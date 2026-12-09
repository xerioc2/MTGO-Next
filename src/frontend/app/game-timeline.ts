import {ChangeDetectionStrategy,Component,computed,input,output,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {GameHistoryEntry,Snapshot} from './models';
export function historyKind(row:GameHistoryEntry):string{
 if(row.kind!=='game')return row.kind;
 // Labels describe explicit native prose. They never create causal events from snapshot changes.
 const text=row.text.toLowerCase();
 if(/\bcasts\b/.test(text))return 'spell';if(/\btriggers?\b/.test(text))return 'trigger';
 if(/\bactivates\b/.test(text))return 'ability';if(/\bdamage\b/.test(text))return 'damage';
 if(/\battacks?\b|\bblocks?\b/.test(text))return 'combat';if(/\bdraws?\b|\bdiscards?\b|\bexiles?\b|\benters\b|\bgraveyard\b/.test(text))return 'zone';return 'game';
}
export function permittedHistory(state:Snapshot):GameHistoryEntry[]{
 return state.history??state.log.map((text,index)=>({sequence:index+1,gameId:state.gameId,text,kind:text.startsWith('GAME ')?'game':'system'}));
}
export interface TimelineGroup {key:string;context:string;entries:GameHistoryEntry[];kind:string;}
export function historyGroups(rows:GameHistoryEntry[]):TimelineGroup[]{
 const groups:TimelineGroup[]=[];
 for(const row of rows){const kind=historyKind(row),context=JSON.stringify([row.gameId,row.turn,row.phase,row.playerId]),key=JSON.stringify([context,kind,row.text]),last=groups.at(-1);if(last?.key===key)last.entries.push(row);else groups.push({key,context,entries:[row],kind});}
 return groups;
}
@Component({selector:'mtgo-game-timeline',standalone:true,imports:[FormsModule],changeDetection:ChangeDetectionStrategy.OnPush,styleUrl:'./game-timeline.css',template:`
 <section class="game-log" aria-label="Game history"><header><button class="history-toggle" (click)="expanded.set(!expanded())" [attr.aria-expanded]="expanded()"><span aria-hidden="true">{{expanded()?'⌄':'›'}}</span> Game history <small>{{rows().length}}</small></button><button class="history-copy" (click)="copy()" aria-label="Copy permitted game history">Copy</button><button class="history-copy" (click)="download()" aria-label="Export permitted game history">Export</button></header>
 @if(expanded()){<div class="history-tools"><input type="search" aria-label="Search game history" placeholder="Search native history…" [ngModel]="search()" (ngModelChange)="search.set($event)" /><select aria-label="Filter game history" [ngModel]="filter()" (ngModelChange)="filter.set($event)">@for(kind of kinds;track kind){<option [value]="kind">{{kind==='all'?'All events':kind}}</option>}</select></div><p class="history-note">Native event order. Turn and phase identify the received view; prose labels are presentation only.</p>}
 @if(state().historyOmitted){<p class="history-warning">{{state().historyOmitted}} earlier entries omitted by the bounded native history.</p>}
 <div class="timeline-scroll" [class.expanded]="expanded()" tabindex="0" aria-label="Chronological game events">
 @for(group of groups();track group.entries[0].sequence+'-'+group.entries[0].gameId){
  @if($index===0||groups()[$index-1].context!==group.context){<div class="history-context">{{context(group.entries[0])}}</div>}
  <article class="timeline-event" [attr.data-history-kind]="group.kind">
   <span class="event-symbol" aria-hidden="true">{{symbols[group.kind]||'·'}}</span><div class="event-content">
   @if(group.entries.length>1){<details><summary><b class="repeat-count">×{{group.entries.length}}</b> {{group.entries[0].text}}</summary>@for(row of group.entries;track row.sequence){<button class="event-line" (click)="select(row)"><small>#{{row.sequence}} {{time(row)}}</small><span>{{row.text}}</span></button>}</details>}
   @else{<button class="event-line" (click)="select(group.entries[0])" [attr.aria-label]="'History '+group.entries[0].sequence+': '+group.entries[0].text"><small>#{{group.entries[0].sequence}} · {{group.kind}} {{time(group.entries[0])}}</small><span>{{group.entries[0].text}}</span></button>}
   </div></article>
 }@empty{<p class="history-note">{{search()||filter()!=='all'?'No matching native events.':'Waiting for native game history.'}}</p>}
 </div><p class="copy-status" role="status">{{status()}}</p>
 </section>`})
export class GameTimeline {
 readonly state=input.required<Snapshot>();readonly highlight=output<string[]>();readonly expanded=signal(false);readonly search=signal('');readonly filter=signal('all');readonly status=signal('');
 readonly kinds=['all','spell','ability','trigger','damage','combat','zone','game','system'];readonly symbols:Record<string,string>={spell:'✧',ability:'◇',trigger:'↳',damage:'✹',combat:'⚔',zone:'⇢',game:'·',system:'○'};
 readonly rows=computed(()=>permittedHistory(this.state()));
 readonly groups=computed(()=>{const query=this.search().trim().toLowerCase(),filter=this.filter(),rows=this.rows().filter(r=>(!query||r.text.toLowerCase().includes(query))&&(filter==='all'||historyKind(r)===filter));const grouped=historyGroups(rows);return this.expanded()?grouped:grouped.slice(-5);});
 context(row:GameHistoryEntry){const player=this.state().players.find(p=>p.id===row.playerId)?.name;return [row.gameId===this.state().gameId?'Current game':'Previous game',row.turn!=null?'Turn '+row.turn:null,row.phase,player].filter(Boolean).join(' · ');}
 time(row:GameHistoryEntry){return row.occurredAt&&Number.isFinite(Date.parse(row.occurredAt))?new Date(row.occurredAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'';}
 select(row:GameHistoryEntry){const s=this.state();this.highlight.emit((row.objectIds??[]).filter(id=>s.cards.some(c=>c.id===id&&c.visible)||s.players.some(p=>p.id===id)));}
 private text(){return this.rows().map(r=>`#${r.sequence} ${r.occurredAt??''} ${this.context(r)} · ${r.text}`).join('\n');}
 async copy(){try{await navigator.clipboard.writeText(this.text());this.status.set('Permitted history copied.');}catch{this.status.set('Clipboard unavailable. Export the permitted history instead.');}}
 download(){const url=URL.createObjectURL(new Blob([this.text()],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='MTGO-Next-game-history.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);this.status.set('Permitted history exported locally.');}
}
