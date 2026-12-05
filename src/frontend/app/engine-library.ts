import {Component,OnInit,input,output,signal,computed} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {LibraryDeck} from './models';

export interface EngineCatalogCard {id:string;name:string;manaCost:string;manaValue:number;colors:string[];typeLine:string;oracleText:string;setCode:string;collectorNumber:string;rarity:string;source:string;owned:number;faces:{name:string;typeLine:string;oracleText:string}[];}
interface Row {cardId:string;name:string;manaCost?:string;typeLine?:string;oracleText?:string;setCode?:string;collectorNumber?:string;quantity:number;sideboard:boolean;}
@Component({selector:'mtgo-engine-library',standalone:true,imports:[FormsModule],templateUrl:'./engine-library.html',styleUrl:'./engine-library.css'})
export class EngineLibrary implements OnInit {
 readonly mode=input('Collection');readonly saved=output<string>();
 readonly cards=signal<EngineCatalogCard[]>([]);readonly total=signal(0);readonly offset=signal(0);readonly query=signal('');readonly color=signal('');readonly type=signal('');readonly set=signal('');readonly rarity=signal('');readonly inventory=signal(false);
 readonly library=signal<LibraryDeck[]>([]);readonly selected=signal('');readonly draft=signal<LibraryDeck|null>(null);readonly rows=signal<Row[]>([]);readonly original=signal('');readonly inspected=signal<EngineCatalogCard|null>(null);
 readonly formats=['Standard','Pioneer','Modern','Legacy','Vintage','Pauper'];readonly busy=signal(false);readonly searching=signal(false);readonly error=signal('');readonly note=signal('');readonly importText=signal('');readonly importName=signal('Imported deck');readonly importFormat=signal('Modern');readonly exportText=signal('');readonly deleteConfirmed=signal(false);
 readonly dirty=computed(()=>!!this.draft()&&JSON.stringify(this.draft())!==this.original());
 readonly totals=computed(()=>({main:this.draft()?.entries.filter(e=>!e.sideboard).reduce((n,e)=>n+e.quantity,0)??0,side:this.draft()?.entries.filter(e=>e.sideboard).reduce((n,e)=>n+e.quantity,0)??0}));
 readonly allPrintings=signal(false);
 private searchRevision=0;private selectionRevision=0;
 async ngOnInit(){await Promise.all([this.search(),this.reload()]);}
 private async api<T>(route:string,body?:unknown):Promise<T>{const response=await fetch('/api'+route,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error??'The local service is unavailable. Reconnect from the application menu.');return data as T;}
 async search(reset=true){const revision=++this.searchRevision;if(reset)this.offset.set(0);this.searching.set(true);this.error.set('');try{
   const result=await this.api<{items:EngineCatalogCard[];total:number}>('/cards/search',{search:this.query(),color:this.color(),type:this.type(),set:this.set(),rarity:this.rarity(),source:this.inventory()?'':'xmage',ownedOnly:this.inventory(),uniqueNames:!this.allPrintings(),offset:this.offset(),limit:36});
   if(revision===this.searchRevision){this.cards.set(result.items);this.total.set(result.total);}
 }catch(e){if(revision===this.searchRevision)this.error.set((e as Error).message);}finally{if(revision===this.searchRevision)this.searching.set(false);}}
 async next(delta:number){this.offset.update(n=>Math.max(0,n+delta*36));await this.search(false);}
 async reload(id=this.selected()){try{const result=await this.api<{decks:LibraryDeck[];activeId:string|null}>('/decks');this.library.set(result.decks);const selected=result.decks.find(d=>d.id===id)?.id??result.activeId??result.decks[0]?.id;if(selected)await this.select(selected);}catch(e){this.error.set((e as Error).message);}}
 async select(id:string){const revision=++this.selectionRevision;this.error.set('');this.deleteConfirmed.set(false);this.exportText.set('');this.note.set('');try{
   const result=await this.api<{deck:LibraryDeck;cards:Row[]}>('/decks/'+id);if(revision!==this.selectionRevision)return;
   const saved=localStorage.getItem('mtgo-library-draft:'+id);let draft=result.deck;
   if(saved){try{const parsed=JSON.parse(saved) as LibraryDeck;if(parsed.id===id&&parsed.revision===result.deck.revision){draft=parsed;this.note.set('Restored your unsaved deck edits.');}}catch{}}
   const rows=[...result.cards];for(const entry of draft.entries.filter(entry=>!rows.some(r=>r.cardId===entry.cardId))){const card=await this.api<EngineCatalogCard>('/cards/inspect',{id:entry.cardId});if(revision!==this.selectionRevision)return;rows.push({cardId:card.id,name:card.name,manaCost:card.manaCost,typeLine:card.typeLine,oracleText:card.oracleText,setCode:card.setCode,collectorNumber:card.collectorNumber,quantity:entry.quantity,sideboard:entry.sideboard});}
   if(revision!==this.selectionRevision)return;this.selected.set(id);this.original.set(JSON.stringify(result.deck));this.draft.set(draft);this.rows.set(rows);
 }catch(e){if(revision===this.selectionRevision)this.error.set((e as Error).message);}}
 rowName(id:string){return this.rows().find(r=>r.cardId===id)?.name??id;}
 change(field:'name'|'format'|'description',value:string){this.draft.update(d=>d?{...d,[field]:value}:d);this.persist();}
 quantity(id:string,sideboard:boolean,value:number){if(!Number.isInteger(value)||value<0||value>1000)return;this.draft.update(d=>d?{...d,entries:d.entries.flatMap(e=>e.cardId===id&&e.sideboard===sideboard?(value?[{...e,quantity:value}]:[]):[e])}:d);this.persist();}
 add(card:EngineCatalogCard,sideboard=false){if(!this.draft())return;this.rows.update(rows=>rows.some(r=>r.cardId===card.id)?rows:[...rows,{cardId:card.id,name:card.name,manaCost:card.manaCost,typeLine:card.typeLine,oracleText:card.oracleText,setCode:card.setCode,collectorNumber:card.collectorNumber,quantity:1,sideboard}]);
   this.draft.update(d=>{if(!d)return d;const existing=d.entries.find(e=>e.cardId===card.id&&e.sideboard===sideboard);return {...d,entries:existing?d.entries.map(e=>e===existing?{...e,quantity:Math.min(1000,e.quantity+1)}:e):[...d.entries,{cardId:card.id,quantity:1,sideboard}]};});this.persist();}
 private persist(){const d=this.draft();if(d)localStorage.setItem('mtgo-library-draft:'+d.id,JSON.stringify(d));}
 async save(){const deck=this.draft();if(!deck||this.busy())return;this.busy.set(true);this.error.set('');try{const saved=await this.api<LibraryDeck>('/decks/'+deck.id,deck);localStorage.removeItem('mtgo-library-draft:'+deck.id);this.draft.set(saved);this.original.set(JSON.stringify(saved));await this.api('/decks/'+deck.id+'/active',{});this.library.update(list=>list.map(d=>d.id===saved.id?saved:d));this.saved.emit(saved.id);this.note.set('Deck saved. XMage validates legality when you start a match.');}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
 async create(){if(this.busy())return;this.busy.set(true);try{const deck=await this.api<LibraryDeck>('/decks/create',{name:'New '+this.importFormat()+' deck',format:this.importFormat()});await this.reload(deck.id);this.saved.emit(deck.id);}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
 async duplicate(){if(!this.selected()||this.busy())return;this.busy.set(true);try{const deck=await this.api<LibraryDeck>('/decks/'+this.selected()+'/duplicate',{});await this.reload(deck.id);this.saved.emit(deck.id);}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
 async remove(){const deck=this.draft();if(!deck||!this.deleteConfirmed()||this.busy())return;this.busy.set(true);try{await this.api('/decks/'+deck.id+'/delete',{revision:deck.revision});localStorage.removeItem('mtgo-library-draft:'+deck.id);this.selected.set('');this.draft.set(null);await this.reload();this.saved.emit(this.selected());}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
 async importDeck(){if(this.busy())return;this.busy.set(true);this.error.set('');try{const deck=await this.api<LibraryDeck>('/decks/import',{name:this.importName(),format:this.importFormat(),text:this.importText()});await this.reload(deck.id);this.saved.emit(deck.id);this.note.set('Imported as a new saved deck. Existing decks are preserved.');}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
 async exportDeck(){if(!this.selected())return;try{const data=await this.api<{text:string}>('/decks/'+this.selected()+'/export');this.exportText.set(data.text);}catch(e){this.error.set((e as Error).message);}}
 async inspect(card:EngineCatalogCard){this.inspected.set(card);}
 async readFile(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;if(file.size>50000){this.error.set('Deck files must be 50 KB or smaller.');return;}this.importText.set(await file.text());if(!this.importName()||this.importName()==='Imported deck')this.importName.set(file.name.replace(/\.[^.]+$/,''));}
 download(){const text=this.exportText();if(!text)return;const blob=new Blob([text],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=(this.draft()?.name??'deck')+'.txt';anchor.click();URL.revokeObjectURL(url);}
 async inspectRow(id:string){try{this.inspected.set(await this.api<EngineCatalogCard>('/cards/inspect',{id}));}catch(e){this.error.set((e as Error).message);}}
}
