import {TestBed} from '@angular/core/testing';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {Tournaments} from './tournaments';import {TournamentSpectator} from './tournament-spectator';import {CompetitionView,bracketRounds,SpectatorView} from './competitions-models';
function event():CompetitionView{return {id:'event',revision:1,name:'Private Modern',description:'',format:'Modern',structure:'elimination',status:'playing',maximumPlayers:4,rounds:2,winsNeeded:1,automaticRounds:false,roundDelaySeconds:0,currentRound:1,nextRoundAt:null,organizer:false,participant:true,invitation:null,invitationExpiresUtc:null,winner:null,notice:null,entries:[],pairings:[{id:'pair',round:1,slot:1,first:'a',firstName:'Alice',second:'b',secondName:'Bob',status:'playing',winner:null,firstWins:null,secondWins:null,bye:false,tableId:'owned',yourMatch:true,result:null,error:null}],standings:[],audit:[],spectator:true,broadcaster:false,broadcastDelaySeconds:5};}
describe('private community tournament UI',()=>{
 it('offers server-listed formats and eight seats, and sends the explicit selected format',async()=>{
  const f=TestBed.createComponent(Tournaments);await f.whenStable();const c=f.componentInstance;c.formats.set(['Standard','Pioneer','Modern','Legacy','Vintage','Pauper']);c.createOpen.set(true);f.componentRef.setInput('clientMode',true);f.detectChanges();expect(f.nativeElement.querySelector('[aria-label="Tournament format"]').options.length).toBe(6);expect(f.nativeElement.querySelector('[aria-label="Maximum players"]').options.length).toBe(7);
  c.format='Pauper';c.maximumPlayers=8;const fetch=vi.mocked(globalThis.fetch);fetch.mockClear();fetch.mockResolvedValue({ok:true,json:async()=>({accepted:true,event:event()})} as Response);await c.create();expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toMatchObject({format:'Pauper',maximumPlayers:8,winsNeeded:2});
 });
 it('filters saved decks by event format and explains a mismatched selection without posting',async()=>{
  const f=TestBed.createComponent(Tournaments);await f.whenStable();const c=f.componentInstance;c.event.set({...event(),format:'Pauper'});c.decks.set([{id:'old',format:'Modern'},{id:'mine',format:'Pauper',revision:3}] as never);c.deckId='old';const fetch=vi.mocked(globalThis.fetch);fetch.mockClear();await c.submitDeck();expect(fetch).not.toHaveBeenCalled();expect(c.error()).toContain('event format');expect(c.eligibleDecks().map(d=>d.id)).toEqual(['mine']);expect(c.decks()).toHaveLength(2);
 });
 it('summarizes eight check-ins, active matches and review without promoting live scores',async()=>{
  const f=TestBed.createComponent(Tournaments);await f.whenStable();const c=f.componentInstance,e=event();e.maximumPlayers=8;e.rounds=3;e.organizer=true;e.entries=Array.from({length:8},(_,i)=>({accountId:String(i),name:'Player '+i,seed:i+1,checkedIn:i<7,dropped:false,you:i===0,deckSubmitted:true,ownDeckId:null,ownDeckRevision:null,ownDeckError:null}));e.pairings=[...e.pairings,{...e.pairings[0],id:'review',status:'review',firstWins:2,secondWins:1}];c.event.set(e);f.componentRef.setInput('clientMode',true);f.detectChanges();expect(c.overview()).toMatchObject({registered:8,checkedIn:7,playing:1,review:1,complete:0,ready:false});expect(f.nativeElement.querySelector('[aria-label="Tournament overview"]').textContent).toContain('8 / 8');expect(f.nativeElement.querySelectorAll('.bracket-round')).toHaveLength(3);
 });
 it('opens the exact public pairing in the isolated capture window without a gameplay request',async()=>{
  const f=TestBed.createComponent(Tournaments);await f.whenStable();const c=f.componentInstance;c.event.set(event());const open=vi.fn();window.mtgoDesktop={playerMode:true,version:'test',repairSession:vi.fn(),openBroadcastWindow:open};const fetch=vi.mocked(globalThis.fetch);fetch.mockClear();try{await c.openBroadcast('pair');expect(open).toHaveBeenCalledWith('event','pair');expect(fetch).not.toHaveBeenCalled();}finally{delete window.mtgoDesktop;}
 });
 beforeEach(()=>{sessionStorage.clear();vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({decks:[],events:[]})})));});
 afterEach(()=>{TestBed.resetTestingModule();vi.unstubAllGlobals();vi.restoreAllMocks();sessionStorage.clear();});
 it('shows a pending final without inventing advancement and hides organizer actions from an entrant',async()=>{
  const f=TestBed.createComponent(Tournaments);f.componentRef.setInput('clientMode',true);await f.whenStable();f.componentInstance.event.set(event());f.detectChanges();const text=f.nativeElement.textContent;
  expect(text).toContain('Alice');expect(text).toContain('Awaiting verified advancement');expect(text).toContain('Play assigned match');expect(text).not.toContain('Organizer desk');expect(text).not.toContain('Cancel event without');expect(bracketRounds(event())[1].pairs).toHaveLength(0);
 });
 it('binds open-match to the current event revision and pair, with no winner claim or game decision',async()=>{
  const f=TestBed.createComponent(Tournaments);await f.whenStable();const e=event();f.componentInstance.event.set(e);const fetch=vi.mocked(globalThis.fetch);fetch.mockClear();fetch.mockResolvedValue({ok:true,json:async()=>({accepted:true,event:e})} as Response);
  const emit=vi.spyOn(f.componentInstance.play,'emit');await f.componentInstance.playMatch(e.pairings[0]);expect(emit).toHaveBeenCalledOnce();const [url,init]=fetch.mock.calls[0];expect(url).toBe('/api/competitions/control');expect(JSON.parse(init!.body as string)).toMatchObject({competitionId:'event',expectedRevision:1,subjectId:'pair',operation:'open-match'});expect(JSON.parse(init!.body as string)).not.toHaveProperty('winner');
 });
 it('submits only an explicitly selected saved-deck revision from the player UI',async()=>{
  const f=TestBed.createComponent(Tournaments);await f.whenStable();f.componentInstance.event.set(event());f.componentInstance.decks.set([{id:'deck',revision:7,name:'Saved',format:'Modern'} as never]);f.componentInstance.deckId='deck';const fetch=vi.mocked(globalThis.fetch);fetch.mockClear();fetch.mockResolvedValue({ok:true,json:async()=>({accepted:true,event:event()})} as Response);await f.componentInstance.submitDeck();const body=JSON.parse(fetch.mock.calls[0][1]!.body as string);expect(body.deckId).toBe('deck');expect(body.deckRevision).toBe(7);expect(body).not.toHaveProperty('entries');
 });
 it('keeps public hover magnification inert and reserves the inspector for an explicit pin',async()=>{
  const f=TestBed.createComponent(TournamentSpectator);f.componentRef.setInput('eventId','event');f.componentRef.setInput('pairId','pair');await f.whenStable();const component=f.componentInstance;
  component.view.set({eventName:'Public fixture',matchName:'Alice vs Bob',frame:{snapshot:{players:[],cards:[{id:'c',name:'Island',visible:true}],zones:[],stack:[],actions:[],log:[]},scores:[]}} as unknown as SpectatorView);component.preview.set('c');f.detectChanges();
  expect(f.nativeElement.querySelector('mtgo-card-inspection')).toBeNull();expect(f.nativeElement.querySelector('mtgo-card-preview[inert]')).not.toBeNull();component.inspect.set('c');f.detectChanges();expect(f.nativeElement.querySelector('mtgo-card-inspection')).not.toBeNull();expect(f.nativeElement.querySelector('mtgo-card-preview')).toBeNull();
 });
 it('erases a public frame and inspection when spectator authorization ends, without posting a command',async()=>{
  const f=TestBed.createComponent(TournamentSpectator);f.componentRef.setInput('eventId','event');f.componentRef.setInput('pairId','pair');await f.whenStable();const component=f.componentInstance;
  component.view.set({eventName:'Private Modern',matchName:'Alice vs Bob',frame:{snapshot:{players:[],cards:[{id:'c',name:'Island',visible:true}],zones:[],stack:[],actions:[],log:[]},scores:[]}} as unknown as SpectatorView);component.inspect.set('c');
  const fetch=vi.mocked(globalThis.fetch);fetch.mockClear();fetch.mockResolvedValue({ok:false} as Response);await component.refresh();expect(component.view()).toBeNull();expect(component.inspect()).toBeNull();expect(component.preview()).toBeNull();expect(fetch.mock.calls.every(([,init])=>!init?.method||init.method==='GET')).toBe(true);
 });
});
