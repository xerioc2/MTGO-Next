import {TestBed} from '@angular/core/testing';import {afterEach,describe,expect,it,vi} from 'vitest';import {MultiplayerComponent,MultiplayerLobby} from './multiplayer';import {LibraryDeck} from './models';
const decks=[{id:'red',revision:3,name:'Red',format:'Modern',entries:[]},{id:'blue',revision:7,name:'Blue',format:'Modern',entries:[]}] as unknown as LibraryDeck[];
const lobby={protocolVersion:1,identity:{protocolVersion:1,playerId:'me',displayName:'Me',expiresUtc:'2099-01-01'},connected:true,formats:['Modern'],table:null} as MultiplayerLobby;
afterEach(()=>{TestBed.resetTestingModule();vi.unstubAllGlobals();});
function fixture(){const f=TestBed.createComponent(MultiplayerComponent);f.componentRef.setInput('clientMode',true);f.componentInstance.decks.set(decks);f.componentInstance.lobby.set(lobby);return f;}
describe('independent human lobby',()=>{
 it('shows a lost native generation while offering fresh pairing without the old identity',async()=>{
  const lost={...lobby,identity:null,connected:false,error:'The previous match was lost; snapshots cannot restore it.'};vi.stubGlobal('fetch',vi.fn(async(url:string)=>new Response(JSON.stringify(url==='/api/decks'?{decks:[]}:{clientMode:true,lobby:lost}),{status:200})));
  const f=fixture();f.detectChanges();await vi.waitFor(()=>expect(f.componentInstance.lobby()?.error).toBe(lost.error));f.detectChanges();expect(f.nativeElement.querySelector('[role="alert"]').textContent).toContain('previous match was lost');expect(f.nativeElement.querySelector('[aria-label="Player access code"]')).not.toBeNull();expect(f.nativeElement.querySelector('[data-network-player]')).toBeNull();
 });
 it('submits the selected saved identity and revision without mirroring another deck',async()=>{
  const posted:any[]=[];vi.stubGlobal('fetch',vi.fn(async(_url:string,init?:RequestInit)=>{if(init?.method==='POST')posted.push(JSON.parse(init.body as string));return new Response(JSON.stringify({accepted:true,lobby}),{status:200});}));
  const f=fixture(),c=f.componentInstance;c.deckId='red';expect(c.selected()?.id).toBe('red');c.deckId='blue';expect(c.selected()?.id).toBe('blue');await c.create();expect(posted).toHaveLength(1);expect(posted[0]).toMatchObject({protocolVersion:1,deckId:'blue',deckRevision:7,format:'Modern',playerCount:2});expect(posted[0]).not.toHaveProperty('entries');
 });
 it('does not start or mark another player ready while reading a table',async()=>{
  const requests:any[]=[];vi.stubGlobal('fetch',vi.fn(async(_url:string,init?:RequestInit)=>{requests.push(init);return new Response(JSON.stringify({clientMode:true,lobby}),{status:200});}));const f=fixture();await f.componentInstance.refresh();expect(requests.every(r=>r?.method==='GET')).toBe(true);expect(f.componentInstance.everyoneReady()).toBe(false);
 });
 it('binds explicit readiness to the current public table revision',async()=>{
  let posted:any;vi.stubGlobal('fetch',vi.fn(async(_url:string,init?:RequestInit)=>{posted=JSON.parse(init?.body as string);return new Response(JSON.stringify({accepted:true,lobby}),{status:200});}));const f=fixture();f.componentInstance.lobby.set({...lobby,table:{protocolVersion:1,id:'table',revision:8,ownerId:'me',format:'Modern',playerCount:2,status:'lobby',players:[],invite:null,inviteExpiresUtc:null,result:null,error:null}});await f.componentInstance.control('ready');expect(posted).toMatchObject({tableId:'table',expectedRevision:8,operation:'ready',protocolVersion:1});
 });
 it('never repeats a failed mutation automatically',async()=>{const fetch=vi.fn(async()=>{throw Error('connection interrupted');});vi.stubGlobal('fetch',fetch);const f=fixture();f.componentInstance.deckId='red';await f.componentInstance.create();expect(fetch).toHaveBeenCalledTimes(1);expect(f.componentInstance.message()).toContain('uncertain');expect(f.componentInstance.busy()).toBe(false);});
});
