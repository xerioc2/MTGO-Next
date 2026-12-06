import {TestBed} from '@angular/core/testing';
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {LimitedEventComponent,LimitedEventState,PoolCard} from './limited-event';
const bear:PoolCard={id:'p1',name:'Grizzly Bears',set:'M10',number:'186',manaCost:'{1}{G}',manaValue:2,colors:['G'],types:['creature'],typeLine:'Creature - Bear',rarity:'common',rules:[],quantity:2,main:0,power:'2',toughness:'2'};
const native=():LimitedEventState=>({protocolVersion:1,sessionId:'owned',revision:1,status:'constructing',nativeState:'Constructing',configurations:[{id:'m10-six',name:'Magic 2010',setCode:'M10',boosters:6,minimumDeckSize:40,playerCounts:[2,4],opponents:['computer'],collation:'Native XMage'}],configuration:'m10-six',playerCount:2,roundCount:1,tableId:'table',eventId:'event',playerId:'me',startCommandId:'start',decisionId:'decision',decisionRevision:1,decisionTableId:'table',phase:'construction',timeRemaining:0,pending:false,submission:'none',poolFingerprint:'pool-one',pool:[bear],basics:[{...bear,id:'b1',name:'Forest',manaCost:'',manaValue:0,types:['land'],quantity:0,main:0}],standings:[],games:[],recovery:'none'});
describe('native Limited editor',()=>{
 beforeEach(()=>{localStorage.clear();vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify(native()),{status:200,headers:{'Content-Type':'application/json'}})));});
 afterEach(()=>{TestBed.resetTestingModule();vi.unstubAllGlobals();});
 it('loads and inspects the owned pool without submitting or building the human deck',async()=>{
  const f=TestBed.createComponent(LimitedEventComponent);f.detectChanges();const app=f.componentInstance;await vi.waitFor(()=>expect(app.event()?.pool.length).toBe(1));f.detectChanges();
  expect(app.mainCount()).toBe(0);expect(vi.mocked(fetch).mock.calls.every(c=>!c[1]?.method||c[1].method==='GET')).toBe(true);f.nativeElement.querySelector('[aria-label="Inspect pool card Grizzly Bears"]').click();f.detectChanges();expect(f.nativeElement.querySelector('[aria-label="Sealed card inspection"]').textContent).toContain('2 / 2');expect(vi.mocked(fetch).mock.calls.every(([url,options])=>!options?.method||options.method==='GET'||url==='/api/cards/inspect'&&options.method==='POST'&&JSON.parse(String(options.body)).id==='xmage:m10:186')).toBe(true);f.destroy();
 });
 it('keeps edits within generated quantities and never restores a draft for another pool',()=>{
  const f=TestBed.createComponent(LimitedEventComponent),app=f.componentInstance;app.connected.set(true);app.apply(native());app.quantity(bear,3);expect(app.mainCount()).toBe(0);app.quantity(bear,2);expect(app.mainCount()).toBe(2);app.land(native().basics[0],17);expect(app.mainCount()).toBe(19);
  const next={...native(),eventId:'other-event',poolFingerprint:'other-pool'};app.apply(next);expect(app.mainCount()).toBe(0);expect(app.inspected()).toBeNull();f.destroy();
 });
 it('filters and counts mana from native metadata without implying deck legality',()=>{
  const f=TestBed.createComponent(LimitedEventComponent),app=f.componentInstance;app.connected.set(true);app.apply(native());app.quantity(bear,2);app.query.set('Bear');app.color.set('G');app.type.set('creature');app.mana.set('2');expect(app.filtered().map(c=>c.id)).toEqual(['p1']);expect(app.curve()[2].count).toBe(2);expect(app.colorCounts().find(c=>c.color==='G')?.count).toBe(2);app.color.set('R');expect(app.filtered()).toEqual([]);expect(app.minimum()).toBe(40);expect(vi.mocked(fetch)).not.toHaveBeenCalled();f.destroy();
 });
});
