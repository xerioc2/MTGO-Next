import {TestBed} from '@angular/core/testing';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {EngineLibrary,EngineCatalogCard} from './engine-library';
import {DecisionGroups} from './decision-groups';
import {LibraryDeck} from './models';
import {libraryFilters,loadLibraryFilters} from './library-preferences';

const deck=(id='deck',revision=1):LibraryDeck=>({id,name:id,format:'Pauper',description:'',favorite:false,entries:[],revision,updatedAt:'2026-12-04T00:00:00Z'});
const card:EngineCatalogCard={id:'xmage:vis:239',name:'Fireblast',manaCost:'{4}{R}{R}',manaValue:6,colors:['R'],typeLine:'Instant',oracleText:'You may sacrifice two Mountains rather than pay this spell’s mana cost.',setCode:'vis',collectorNumber:'239',rarity:'COMMON',source:'xmage',owned:0,faces:[]};
const ok=(data:unknown)=>({ok:true,json:async()=>data});
describe('engine library player workflows',()=>{
 beforeEach(()=>localStorage.clear());
 afterEach(()=>{TestBed.resetTestingModule();vi.unstubAllGlobals();});
 it('bounds persisted browsing preferences without changing decks or artwork preferences',()=>{
  localStorage.setItem('mtgo-library-browse-v1',JSON.stringify({query:'Fireblast',sort:'mana',descending:true,view:'list',minMana:'3',pageSize:144}));localStorage.setItem('mtgo-library-draft:deck','preserved');
  expect(loadLibraryFilters()).toMatchObject({query:'Fireblast',sort:'mana',descending:true,view:'list',pageSize:144});expect(libraryFilters({sort:'DROP',minMana:'NaN',pageSize:10000})).toMatchObject({sort:'name',minMana:'',pageSize:36});expect(localStorage.getItem('mtgo-library-draft:deck')).toBe('preserved');
 });
 it('debounces live search and sends bounded sorting, printing and mana filters',async()=>{
  const f=await setup(url=>ok(url==='/api/decks'?{decks:[],activeId:null}:{items:[card],total:1}));f.detectChanges();await f.whenStable();vi.mocked(fetch).mockClear();vi.useFakeTimers();try{const c=f.componentInstance;c.query.set('Fireblast');c.sort.set('mana');c.descending.set(true);c.minMana.set('2');c.maxMana.set('6');c.pageSize.set(144);c.allPrintings.set(true);c.scheduleSearch();c.scheduleSearch();expect(fetch).not.toHaveBeenCalled();await vi.advanceTimersByTimeAsync(200);expect(fetch).toHaveBeenCalledTimes(1);expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toMatchObject({sort:'mana',descending:true,minMana:2,maxMana:6,limit:144,uniqueNames:false});f.destroy();}finally{vi.useRealTimers();}
 });
 it('accepts an offered exact-printing drop and ignores foreign or retired drag data',async()=>{
  const f=await setup(()=>ok({})),c=f.componentInstance;c.draft.set(deck());c.cards.set([card]);const event=(id:string)=>({preventDefault:()=>{},dataTransfer:{getData:()=>id}} as unknown as DragEvent);
  c.drop(event('unoffered'),'main');expect(c.draft()?.entries).toEqual([]);c.drop(event(card.id),'sideboard');expect(c.draft()?.entries).toEqual([{cardId:card.id,quantity:1,sideboard:true}]);c.cards.set([]);c.drop(event(card.id),'main');expect(c.draft()?.entries).toHaveLength(1);
 });
 async function setup(handler:(url:string,body:any)=>unknown|Promise<unknown>){
  vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>handler(url,init?.body?JSON.parse(String(init.body)):undefined)));
  await TestBed.configureTestingModule({imports:[EngineLibrary]}).compileComponents();
  return TestBed.createComponent(EngineLibrary);
 }
 it('restores same-revision edits including newly added native cards',async()=>{
  const saved=deck(),draft={...saved,name:'Unsaved edits',entries:[{cardId:card.id,quantity:4,sideboard:false}]};
  localStorage.setItem('mtgo-library-draft:deck',JSON.stringify(draft));
  const f=await setup(url=>ok(url==='/api/cards/inspect'?card:{deck:saved,cards:[]}));
  await f.componentInstance.select('deck');
  expect(f.componentInstance.draft()).toEqual(draft);expect(f.componentInstance.dirty()).toBe(true);expect(f.componentInstance.rowName(card.id)).toBe('Fireblast');
 });
 it('does not apply a stale browser draft over a newer saved revision',async()=>{
  localStorage.setItem('mtgo-library-draft:deck',JSON.stringify({...deck(),name:'Old draft'}));
  const f=await setup(()=>ok({deck:deck('deck',2),cards:[]}));await f.componentInstance.select('deck');
  expect(f.componentInstance.draft()?.revision).toBe(2);expect(f.componentInstance.dirty()).toBe(false);
 });
 it('keeps edits and the recoverable draft when optimistic save is rejected',async()=>{
  const f=await setup(url=>url==='/api/decks/deck'?{ok:false,json:async()=>({error:'Deck revision conflict; reload the saved deck.'})}:ok({}));
  f.componentInstance.draft.set(deck());f.componentInstance.change('name','My edited deck');await f.componentInstance.save();
  expect(f.componentInstance.error()).toContain('revision conflict');expect(f.componentInstance.draft()?.name).toBe('My edited deck');expect(localStorage.getItem('mtgo-library-draft:deck')).toContain('My edited deck');
  expect(vi.mocked(fetch).mock.calls).toHaveLength(1);
 });
 it('ignores an old selection response after the player selects another saved deck',async()=>{
  let finish!:(value:unknown)=>void;const pending=new Promise(resolve=>finish=resolve);
  const f=await setup(url=>url.endsWith('/first')?pending:ok({deck:deck('second'),cards:[]}));
  const first=f.componentInstance.select('first');await f.componentInstance.select('second');finish(ok({deck:deck('first'),cards:[]}));await first;
  expect(f.componentInstance.selected()).toBe('second');expect(f.componentInstance.draft()?.id).toBe('second');
 });
 it('ignores an obsolete search result and requests exact printing selection',async()=>{
  let finish!:(value:unknown)=>void;const pending=new Promise(resolve=>finish=resolve);
  const f=await setup((_url,body)=>body.search==='old'?pending:ok({items:[card],total:8}));
  f.componentInstance.query.set('old');const old=f.componentInstance.search();f.componentInstance.query.set('Fireblast');f.componentInstance.allPrintings.set(true);await f.componentInstance.search();finish(ok({items:[],total:0}));await old;
  expect(f.componentInstance.cards()).toEqual([card]);expect(f.componentInstance.total()).toBe(8);
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body))).toMatchObject({source:'xmage',uniqueNames:false,limit:36});
 });
 it('edits mainboard and sideboard copies independently without mutating the saved deck',async()=>{
  const f=await setup(()=>ok({})),saved=deck();f.componentInstance.draft.set(saved);f.componentInstance.original.set(JSON.stringify(saved));
  f.componentInstance.add(card);f.componentInstance.add(card,true);f.componentInstance.quantity(card.id,false,4);f.componentInstance.quantity(card.id,true,2);
  expect(f.componentInstance.totals()).toEqual({main:4,side:2});expect(saved.entries).toEqual([]);f.componentInstance.quantity(card.id,false,0);expect(f.componentInstance.totals()).toEqual({main:0,side:2});
 });
 it('explains rejected card imports without replacing or deleting existing decks',async()=>{
  const f=await setup(()=>({ok:false,json:async()=>({error:'Unknown card: Unimplemented Card is not in the pinned XMage catalog.'})}));
  f.componentInstance.draft.set(deck());f.componentInstance.importText.set('4 Unimplemented Card');await f.componentInstance.importDeck();
  expect(f.componentInstance.error()).toContain('pinned XMage catalog');expect(f.componentInstance.draft()?.id).toBe('deck');expect(vi.mocked(fetch).mock.calls).toHaveLength(1);
 });
 it('reviews all import issues without saving, and retires a review when text changes',async()=>{
  const review={canImport:false,main:0,sideboard:0,special:0,issues:[{line:1,code:'printing_unavailable',severity:'error',message:'Line 1: printing unavailable; choose a collector number.'}]};
  const f=await setup(()=>ok(review)),c=f.componentInstance;c.importText.set('1 Fireblast (VIS) 999');await c.reviewImport();expect(c.currentReview()?.canImport).toBe(false);await c.importDeck();expect(fetch).toHaveBeenCalledTimes(1);expect(c.library()).toEqual([]);c.importText.set('1 Fireblast');expect(c.currentReview()).toBeNull();
 });
 it('checks only saved revisions, invalidates edited results and never submits a game action',async()=>{
  const d=deck(),result={deckId:d.id,deckRevision:1,validation:{format:'Pauper',valid:false,error:'Native sideboard rejection',engineVersion:'1.4.63-V2',sessionId:'owned',checkedAt:'now'}};
  const f=await setup(()=>ok(result)),c=f.componentInstance;c.draft.set(d);c.original.set(JSON.stringify(d));await c.validateDeck();expect(c.currentCheck()?.validation.error).toContain('sideboard');expect(vi.mocked(fetch).mock.calls[0][0]).toBe('/api/decks/validate');c.quantity('absent',false,2);c.change('name','edited');expect(c.currentCheck()).toBeNull();await c.validateDeck();expect(fetch).toHaveBeenCalledTimes(1);
 });
 it('discards delayed legality results after selecting a different deck',async()=>{
  let resolve!:(value:unknown)=>void;const f=await setup(()=>new Promise(r=>resolve=r)),c=f.componentInstance,d=deck();c.draft.set(d);c.original.set(JSON.stringify(d));const pending=c.validateDeck();c.draft.set(deck('other'));c.original.set(JSON.stringify(deck('other')));resolve(ok({deckId:d.id,deckRevision:1,validation:{format:'Pauper',valid:true}}));await pending;expect(c.check()).toBeNull();
 });
 it('preserves multiple explicit commander roles independently from mainboard and companion entries',async()=>{
  const f=await setup(()=>ok({}));f.componentInstance.draft.set({...deck(),format:'Commander'});
  f.componentInstance.add({...card,id:'rog',name:'Rograkh, Son of Rohgahh'},false,'commander');f.componentInstance.add({...card,id:'ked',name:'Kediss, Emberclaw Familiar'},false,'commander');f.componentInstance.add(card);
  expect(f.componentInstance.leaders().map(e=>e.cardId)).toEqual(['rog','ked']);expect(f.componentInstance.totals()).toEqual({main:1,side:0});f.componentInstance.quantity('rog',false,2,'commander');expect(f.componentInstance.leaders()[0].quantity).toBe(2);
  expect(f.componentInstance.draft()?.entries.find(e=>e.cardId===card.id)?.quantity).toBe(1);
 });
 it('changes a role only through an explicit edit and keeps all card copies',async()=>{
  const f=await setup(()=>ok({}));f.componentInstance.draft.set({...deck(),format:'Commander'});f.componentInstance.add(card);f.componentInstance.quantity(card.id,false,3);f.componentInstance.changeRole(card.id,'main','background');
  expect(f.componentInstance.totals()).toEqual({main:0,side:0});expect(f.componentInstance.draft()?.entries).toEqual([{cardId:card.id,quantity:3,sideboard:false,role:'background'}]);expect(localStorage.getItem('mtgo-library-draft:deck')).toContain('background');
 });
});
describe('native card group decisions',()=>{
 afterEach(()=>TestBed.resetTestingModule());
 it('submits the selected pile ID through a manual control, including an empty pile',async()=>{
  await TestBed.configureTestingModule({imports:[DecisionGroups]}).compileComponents();const f=TestBed.createComponent(DecisionGroups);
  f.componentRef.setInput('groups',[{id:'pile:1',label:'Pile 1',cards:[]},{id:'pile:2',label:'Pile 2',cards:[]}]);const choose=vi.fn();f.componentInstance.choose.subscribe(choose);f.detectChanges();
  expect(choose).not.toHaveBeenCalled();f.nativeElement.querySelector('[data-action-id="pile:2"]').click();expect(choose).toHaveBeenCalledWith('pile:2');
  f.componentRef.setInput('disabled',true);f.detectChanges();f.nativeElement.querySelector('[data-action-id="pile:1"]').click();expect(choose).toHaveBeenCalledTimes(1);
 });
});
