import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./app";
import { Snapshot,MatchInfo } from "./models";

const snapshot: Snapshot = {
  gameId: "test",
  sequence: 1,
  scenario: "Opening hand",
  turn: 1,
  phase: "Main",
  activePlayer: "you",
  priorityPlayer: "you",
  connection: "connected",
  players: [
    { id: "you", name: "You", life: 20, clockSeconds: 1500 },
    { id: "opponent", name: "Opponent", life: 20, clockSeconds: 1500 },
  ],
  cards: [
    {
      id: "private",
      name: null,
      owner: "opponent",
      controller: "opponent",
      zone: "hand",
      visible: false,
      tapped: false,
    },
  ],
  zones: [{ owner: "opponent", name: "hand", count: 7 }],
  stack: [],
  log: [],
  actions: [
    {
      id: "pass",
      label: "Advance fixture",
      kind: "fixture",
      choices: [],
      minChoices: 0,
      maxChoices: 0,
    },
  ],
};
class MockEvents {
  static instances: MockEvents[] = [];
  constructor(){MockEvents.instances.push(this);}
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  readonly listeners=new Map<string,()=>void>();
  addEventListener(name:string,callback:()=>void){this.listeners.set(name,callback);}
  emit(name:string){this.listeners.get(name)?.();}
  close = vi.fn();
}

describe("application interaction contract", () => {
  beforeEach(() => {
    localStorage.removeItem('mtgo-game-source');
    MockEvents.instances = [];
    vi.stubGlobal("EventSource", MockEvents);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: true,
        json: async () =>
          url.endsWith("/collection")
            ? [
                {
                  id: "grove",
                  name: "Forest",
                  quantity: 2,
                  color: "Green",
                  type: "Land",
                },
              ]
            : url.endsWith("/deck")
              ? { name: "Draft", entries: [] }
              : snapshot,
      })),
    );
  });
  afterEach(() => {
    delete window.mtgoDesktop;
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await vi.waitFor(() =>
      expect(fixture.componentInstance.state()).not.toBeNull(),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }
  it("renders shell and the loaded local collection", async () => {
    const f = await setup();
    expect(f.nativeElement.textContent).toContain(
      "A clearer view of the game.",
    );
    f.componentInstance.tab.set("Collection");
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain("Forest");
  });
  it("keeps hidden identities out of the rendered match", async () => {
    const f = await setup();
    f.componentInstance.tab.set("Match");
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain("7 hidden cards");
    expect(f.nativeElement.querySelectorAll(".game-card").length).toBe(0);
  });
  it("dispatches the supplied action with sequence and choices", async () => {
    const f = await setup();
    f.componentInstance.connected.set(true);
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        accepted: true,
        error: null,
        snapshot: { ...snapshot, sequence: 2 },
      }),
    } as Response);
    await f.componentInstance.dispatch(snapshot.actions[0]);
    const calls = vi.mocked(fetch).mock.calls;
    const call = calls[calls.length - 1];
    expect(call[0]).toBe("/api/commands");
    expect(JSON.parse(String(call[1]?.body))).toMatchObject({
      gameId: "test",
      expectedSequence: 1,
      actionId: "pass",
      choices: [],
    });
    expect(f.componentInstance.state()?.sequence).toBe(2);
  });
  it("displays a rejected command and retains its supplied snapshot", async () => {
    const f = await setup();
    f.componentInstance.connected.set(true);
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ accepted: false, error: "Stale command", snapshot }),
    } as Response);
    await f.componentInstance.dispatch(snapshot.actions[0]);
    f.detectChanges();
    expect(f.nativeElement.querySelector("[role=alert]").textContent).toContain(
      "Stale command",
    );
    expect(f.componentInstance.state()?.sequence).toBe(1);
  });
  it("recovers via full snapshot and rejects a late old frame", async () => {
    const f = await setup();
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...snapshot, sequence: 8 }),
    } as Response);
    await f.componentInstance.synchronize();
    f.componentInstance.apply(snapshot);
    expect(f.componentInstance.state()?.sequence).toBe(8);
  });
  it("limits draft copies to the mock inventory", async () => {
    const f = await setup();
    const app = f.componentInstance;
    app.add(app.cards()[0]);
    app.add(app.cards()[0]);
    app.add(app.cards()[0]);
    expect(app.total()).toBe(2);
    expect(app.error()).toContain("owned copies");
  });
  it("switches to an independent engine game without rejecting its lower sequence", async () => {
    const f = await setup();
    f.componentInstance.apply({ ...snapshot, sequence: 50 });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...snapshot, gameId: "xmage-real", sequence: 1 }),
    } as Response);
    await f.componentInstance.selectEngine("xmage");
    expect(f.componentInstance.engine()).toBe("xmage");
    expect(f.componentInstance.state()?.gameId).toBe("xmage-real");
    expect(f.componentInstance.state()?.sequence).toBe(1);
  });
  it("preserves mock state when the optional bridge is unavailable", async () => {
    const f = await setup();
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ error: "Bridge unavailable" }),
    } as Response);
    await f.componentInstance.selectEngine("xmage");
    expect(f.componentInstance.engine()).toBe("mock");
    expect(f.componentInstance.state()?.gameId).toBe("test");
    expect(f.componentInstance.error()).toBe("Bridge unavailable");
  });
  it("routes engine decisions through the optional adapter endpoint", async () => {
    const f = await setup();
    const app = f.componentInstance;
    app.engine.set("xmage");
    app.connected.set(true);
    app.state.set({ ...snapshot, engine: { protocolVersion: 1, sessionId: 'session', playerId: 'you', decision: { id:'decision',category:'priority',status:'open',revision:1,minSelections:1,maxSelections:1,optional:false,choices:[{id:'pass',label:'Pass'}],selectableObjects:[] }, submission:null } });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        accepted: true,
        error: null,
        snapshot: { ...snapshot, sequence: 2 },
      }),
    } as Response);
    await app.dispatch(snapshot.actions[0]);
    expect(vi.mocked(fetch).mock.calls.at(-1)?.[0]).toBe("/api/xmage/commands");
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body)).engine).toEqual({protocolVersion:1,sessionId:'session',playerId:'you',decisionId:'decision'});
  });
  it("shows engine feedback as text beside the manual decisions", async () => {
    const f=await setup(),app=f.componentInstance;app.engine.set('xmage');app.tab.set('Match');
    app.state.set({...snapshot,engine:{protocolVersion:1,sessionId:'session',playerId:'you',decision:null,submission:null,notice:'Cannot attack alone <img src=x onerror=alert(1)>'}});
    f.detectChanges();const message=f.nativeElement.querySelector('[aria-label="Engine message"]');
    expect(message.textContent).toContain('Cannot attack alone');expect(message.querySelector('img')).toBeNull();
  });
  it("merges a moved sideboard entry with its existing mainboard entry", async () => {
    const f = await setup();
    const app = f.componentInstance;
    app.deck.set({
      name: "Draft",
      entries: [
        { cardId: "grove", quantity: 1, sideboard: false },
        { cardId: "grove", quantity: 1, sideboard: true },
      ],
    });
    app.sideboard(1);
    expect(app.deck().entries).toEqual([
      { cardId: "grove", quantity: 2, sideboard: false },
    ]);
    expect(app.dirty()).toBe(true);
  });
  it("preserves the draft when an import fails", async () => {
    const f = await setup();
    const app = f.componentInstance;
    app.add(app.cards()[0]);
    const before = app.deck();
    app.deckText.set("4 Unknown Card");
    app.importText();
    expect(app.deck()).toEqual(before);
    expect(app.error()).toContain("local catalog");
  });
  it("bounds rendered collection cards and applies combined filters", async () => {
    const f = await setup();
    const app = f.componentInstance;
    app.cards.set(
      Array.from({ length: 1000 }, (_, i) => ({
        id: String(i),
        name: "Card " + String(i).padStart(4, "0"),
        quantity: 4,
        type: i % 2 ? "Creature" : "Instant",
        color: i % 2 ? "Green" : "Red",
      })),
    );
    app.tab.set("Collection");
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll(".collection-card").length).toBe(
      12,
    );
    app.colorFilter.set("Green");
    app.typeFilter.set("Instant");
    expect(app.filtered()).toHaveLength(0);
    app.typeFilter.set("Creature");
    expect(app.filtered()).toHaveLength(500);
    app.page.set(1);
    expect(app.pagedCards()[0].id).toBe("25");
  });
  const engineFrame=(sequence=1,sessionId='one'):Snapshot=>({...snapshot,sequence,engine:{protocolVersion:1,sessionId,playerId:'you',decision:{id:'decision-'+sequence,category:'priority',status:'open',revision:sequence,minSelections:1,maxSelections:1,optional:false,choices:[{id:'pass',label:'Pass'}],selectableObjects:[]},submission:null}});
  it('never restores a retired bridge session from a late response',async()=>{
    const app=(await setup()).componentInstance;
    app.apply(engineFrame(50,'old'));app.apply(engineFrame(1,'new'));app.apply(engineFrame(51,'old'));
    expect(app.state()?.engine?.sessionId).toBe('new');expect(app.state()?.sequence).toBe(1);
  });
  it('validates numeric choices and preserves edits only within the same decision',async()=>{
    const app=(await setup()).componentInstance,frame=engineFrame();
    frame.engine!.decision={...frame.engine!.decision!,category:'amount',amounts:[{label:'A',min:0,max:3},{label:'B',min:1,max:4}],totalMin:4,totalMax:4};
    app.apply(frame);expect(app.amountReady()).toBe(false);
    app.choose('amount:0','3');app.choose('amount:1','1');expect(app.amountReady()).toBe(true);
    app.apply({...frame,sequence:2,engine:{...frame.engine!,decision:{...frame.engine!.decision!,revision:2}}});
    expect(app.amountReady()).toBe(true);
    app.choose('amount:0','2.5');expect(app.amountReady()).toBe(false);
    app.choose('amount:0','03');expect(app.amountReady()).toBe(false);
    app.apply(engineFrame(3));expect(app.choices()).toEqual({});
  });
  it('highlights only objects in the current engine allowlist',async()=>{
    const app=(await setup()).componentInstance,frame=engineFrame();app.engine.set('xmage');
    frame.engine!.decision!.selectableObjects=['legal'];frame.engine!.decision!.selectedObjects=['selected'];app.apply(frame);
    expect(app.offeredObject('legal')).toBe(true);expect(app.offeredObject('invented')).toBe(false);expect(app.selectedObject('selected')).toBe(true);
    app.apply({...frame,sequence:2,engine:{...frame.engine!,decision:{...frame.engine!.decision!,revision:2,status:'submitted'}}});
    expect(app.offeredObject('legal')).toBe(false);
  });
  it('keeps acknowledged state authoritative and refuses another submission of a pending decision',async()=>{
    const app=(await setup()).componentInstance,frame=engineFrame();app.engine.set('xmage');app.apply(frame);app.connected.set(true);
    const pending={...frame,sequence:2,actions:[],engine:{...frame.engine!,decision:{...frame.engine!.decision!,revision:2,status:'submitted',choices:[]},submission:{commandId:'id',decisionId:'decision-1',status:'queued',engineAcceptance:'unconfirmed'}}};
    vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>({accepted:true,snapshot:pending})} as Response);
    await app.dispatch(frame.actions[0]);const requests=vi.mocked(fetch).mock.calls.length;
    expect(app.state()?.cards).toEqual(frame.cards);expect(app.notice()).toContain('queued');
    await app.dispatch(frame.actions[0]);expect(vi.mocked(fetch).mock.calls.length).toBe(requests);
  });
  it('disables a disconnected engine decision',async()=>{
    const app=(await setup()).componentInstance,frame=engineFrame();app.engine.set('xmage');app.apply(frame);
    app.apply({...frame,sequence:2,connection:'disconnected',actions:[],engine:{...frame.engine!,decision:{...frame.engine!.decision!,revision:2,status:'disconnected',choices:[]}}});
    const requests=vi.mocked(fetch).mock.calls.length;await app.dispatch(frame.actions[0]);
    MockEvents.instances.at(-1)?.onopen?.();
    expect(app.connected()).toBe(false);expect(vi.mocked(fetch).mock.calls.length).toBe(requests);
  });
  it('reconnects a view without replaying a command',async()=>{
    const app=(await setup()).componentInstance,frame=engineFrame();
    vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>frame} as Response);await app.selectEngine('xmage');
    const events=MockEvents.instances.at(-1)!,requests=vi.mocked(fetch).mock.calls.length;
    events.onerror?.();expect(app.connected()).toBe(false);events.onopen?.();events.onmessage?.({data:JSON.stringify(frame)});
    expect(app.state()?.engine?.decision?.id).toBe('decision-1');expect(vi.mocked(fetch).mock.calls.length).toBe(requests);
  });
  it('disables actions on expired API authentication without retrying',async()=>{
    const app=(await setup()).componentInstance;app.connected.set(true);
    vi.mocked(fetch).mockResolvedValueOnce({ok:false,status:401,json:async()=>({code:'authentication_expired'})} as Response);const before=vi.mocked(fetch).mock.calls.length;
    await app.dispatch(snapshot.actions[0]);expect(vi.mocked(fetch).mock.calls.length).toBe(before+1);expect(app.connected()).toBe(false);expect(app.error()).toContain('Open-Client.ps1');expect(app.state()?.sequence).toBe(1);
  });
  it('removes a one-time browser grant before sending the pairing request',async()=>{
    history.replaceState(null,'','#mtgo-pair=one-time-test-capability');
    await setup();expect(location.hash).toBe('');
    const call=vi.mocked(fetch).mock.calls.find(c=>c[0]==='/api/auth/pair');expect(call).toBeDefined();expect(call?.[1]?.headers).toMatchObject({'X-MTGO-Pairing':'one-time-test-capability'});
  });
  it('inspects and pins supplied rules as text without submitting a game command',async()=>{
    const f=await setup(),app=f.componentInstance;app.tab.set('Match');
    const card={id:'visible',name:'Fervent Champion',owner:'you',controller:'you',zone:'hand',visible:true,tapped:false,rules:['First strike, haste','<img src=x onerror=alert(1)>'],types:['CREATURE'],manaCost:'{R}',typeLine:'Creature — Human Knight'};
    app.apply({...snapshot,sequence:2,cards:[card]});f.detectChanges();const before=vi.mocked(fetch).mock.calls.length;
    f.nativeElement.querySelector('button[aria-label="Inspect Fervent Champion"]').click();f.detectChanges();
    const inspector=f.nativeElement.querySelector('.card-inspector');expect(inspector.textContent).toContain('First strike, haste');expect(inspector.querySelector('img')).toBeNull();
    expect(app.pinnedId()).toBe('visible');expect(vi.mocked(fetch).mock.calls.length).toBe(before);
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));f.detectChanges();expect(app.inspected()).toBeNull();
  });
  it('keeps hover out of the scrolling control rail and opens details only for an explicit pin',async()=>{
    const f=await setup(),app=f.componentInstance;app.tab.set('Match');
    app.apply({...snapshot,sequence:2,cards:[{id:'visible',name:'Island',owner:'you',controller:'you',zone:'battlefield',visible:true,tapped:false}]});app.hoverCard('visible');f.detectChanges();
    expect(f.nativeElement.querySelector('mtgo-card-preview[inert]')).not.toBeNull();expect(f.nativeElement.querySelector('.rail-interactions>mtgo-card-inspection')).toBeNull();
    app.pinCard('visible');f.detectChanges();expect(f.nativeElement.querySelector('.rail-interactions>mtgo-card-inspection')).not.toBeNull();expect(f.nativeElement.querySelector('mtgo-card-preview')).toBeNull();
  });
  it('never retains inspection when the object becomes hidden or the session changes',async()=>{
    const app=(await setup()).componentInstance;
    const card={id:'card',name:'Known',owner:'you',controller:'you',zone:'battlefield',visible:true,tapped:false};
    app.apply({...snapshot,sequence:2,cards:[card]});app.pinCard('card');expect(app.inspected()?.name).toBe('Known');
    app.apply({...snapshot,sequence:3,cards:[{...card,visible:false,name:null}]});expect(app.inspected()).toBeNull();
    app.apply({...snapshot,gameId:'new-game',sequence:1,cards:[card]});expect(app.pinnedId()).toBeNull();expect(app.inspected()).toBeNull();
  });
  it('groups permanents by supplied types without deriving types from their names',async()=>{
    const app=(await setup()).componentInstance;
    const base={owner:'you',controller:'you',zone:'battlefield',visible:true,tapped:false};
    app.apply({...snapshot,sequence:2,cards:[{...base,id:'a',name:'Mountain',types:['CREATURE','ARTIFACT']},{...base,id:'b',name:'Unknown',types:['LAND']},{...base,id:'c',name:'Forest'}]});
    const own=app.boardPlayers().find(p=>p.player.id==='you')!;expect(own.groups.map(g=>g.cards.map(c=>c.id))).toEqual([['a'],['b'],['c']]);
  });
  it('shows supplied counters and attachment relations in inspection',async()=>{
    const f=await setup(),app=f.componentInstance;app.tab.set('Match');
    const base={owner:'you',controller:'you',zone:'battlefield',visible:true,tapped:false};
    app.apply({...snapshot,sequence:2,cards:[{...base,id:'c',name:'Creature',counters:{'+1/+1':2}},{...base,id:'e',name:'Basilisk Collar',attachedTo:'c'}]});app.pinCard('c');f.detectChanges();
    const text=f.nativeElement.querySelector('.card-inspector').textContent;expect(text).toContain('2 +1/+1 counters');expect(text).toContain('Attachment: Basilisk Collar');
  });
  const alphaMatch=():MatchInfo=>({enabled:true,sessionId:'engine-session',revision:1,status:'playing',formats:['Modern'],opponents:['practice'],tableId:'table',gameNumber:1,gameIds:['test'],result:null,lastGameResult:null,deckId:'deck',deckRevision:1,error:null,scores:[],games:[],sideboard:[{id:'sb0',name:'Mountain',set:'M10',number:'244',main:24,side:7}],startCommandId:'start'});
  it('keeps temporary sideboarding separate from saved library entries',async()=>{
    const app=(await setup()).componentInstance,m=alphaMatch(),f=engineFrame();app.engine.set('xmage');
    app.apply({...f,engine:{...f.engine!,match:{...m,status:'sideboarding'},decision:{...f.engine!.decision!,category:'sideboard'}}});
    expect(app.sideboardMain()['sb0']).toBe(24);app.sideboardValue('sb0',23);expect(app.sideboardReady()).toBe(true);expect(app.match()?.sideboard[0].main).toBe(24);
    app.sideboardValue('sb0',32);expect(app.sideboardReady()).toBe(false);app.sideboardValue('sb0',23.5);expect(app.sideboardReady()).toBe(false);
  });
  it('does not allow a delayed game snapshot to replace the following game',async()=>{
    const app=(await setup()).componentInstance,f=engineFrame();app.apply({...f,engine:{...f.engine!,match:alphaMatch()}});
    app.apply({...f,gameId:'g2',sequence:3,engine:{...f.engine!,match:{...alphaMatch(),revision:2,gameNumber:2,gameIds:['test','g2']}}});
    app.apply({...f,sequence:4,engine:{...f.engine!,match:alphaMatch()}});expect(app.state()?.gameId).toBe('g2');
  });
  it('requires explicit confirmation before sending a concession',async()=>{
    const app=(await setup()).componentInstance;app.match.set(alphaMatch());const before=vi.mocked(fetch).mock.calls.length;
    await app.controlMatch('concede');expect(vi.mocked(fetch).mock.calls.length).toBe(before);
  });
  it('opens an authenticated idle lobby without inventing a battlefield',async()=>{
    const app=(await setup()).componentInstance;
    const priorEvents=MockEvents.instances.length,retired=MockEvents.instances.at(-1)!;
    vi.mocked(fetch).mockResolvedValueOnce({ok:false,status:404,json:async()=>({code:'game_not_started',error:'Waiting'})} as Response)
      .mockResolvedValueOnce({ok:true,json:async()=>({...alphaMatch(),status:'idle',gameNumber:0,gameIds:[]})} as Response)
      .mockResolvedValueOnce({ok:true,json:async()=>({decks:[],activeId:null})} as Response);
    await app.selectEngine('xmage');expect(app.engine()).toBe('xmage');expect(app.state()).toBeNull();expect(app.matchAvailable()).toBe(true);expect(app.connected()).toBe(false);
    expect(MockEvents.instances.length).toBe(priorEvents);retired.onerror?.();expect(app.connectionLabel()).toBe('XMage ready');
  });
  it('disables stale lobby readiness after a library fetch fails and retries only reads on synchronize',async()=>{
    const app=(await setup()).componentInstance,idle={...alphaMatch(),status:'idle',gameNumber:0,gameIds:[]};
    const noGame={ok:false,status:404,json:async()=>({code:'game_not_started'})} as Response;
    vi.mocked(fetch).mockResolvedValueOnce(noGame).mockResolvedValueOnce({ok:true,json:async()=>idle} as Response).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await app.selectEngine('xmage');expect(app.matchAvailable()).toBe(false);expect(app.connected()).toBe(false);expect(app.connectionLabel()).toBe('Backend unavailable');expect(app.error()).toContain('local API');
    const before=vi.mocked(fetch).mock.calls.length;
    vi.mocked(fetch).mockResolvedValueOnce(noGame).mockResolvedValueOnce({ok:true,json:async()=>idle} as Response).mockResolvedValueOnce({ok:true,json:async()=>({decks:[],activeId:null})} as Response);
    await app.synchronize();expect(app.connectionLabel()).toBe('XMage ready');expect(app.error()).toBe('');
    expect(vi.mocked(fetch).mock.calls.slice(before).every(c=>!c[1]?.method)).toBe(true);
  });
  it('distinguishes missing pairing from an expired browser session and preserves disabled controls',async()=>{
    const app=(await setup()).componentInstance;
    for(const [code,label] of [['pairing_required','Browser pairing required'],['authentication_expired','Authentication expired']]){
      vi.mocked(fetch).mockResolvedValueOnce({ok:false,status:401,json:async()=>({code})} as Response);await app.synchronize();
      expect(app.connectionLabel()).toBe(label);expect(app.connected()).toBe(false);expect(app.error()).toContain('Open-Client.ps1');
    }
  });
  it('does not label a disconnected authoritative session as ready',async()=>{
    const app=(await setup()).componentInstance;app.engine.set('xmage');app.matchAvailable.set(true);
    app.apply({...engineFrame(),connection:'disconnected',actions:[]});expect(app.connectionLabel()).toBe('Session disconnected');expect(app.connected()).toBe(false);
  });
  it('routes remote account expiry to sign-in without repairing local desktop pairing',async()=>{
    const app=(await setup()).componentInstance,repairSession=vi.fn(async()=>{});
    Object.defineProperty(window,'mtgoDesktop',{configurable:true,value:{playerMode:true,version:'alpha',repairSession}});
    vi.mocked(fetch).mockResolvedValueOnce({ok:false,status:401,json:async()=>({code:'player_authentication_required'})} as Response);await app.synchronize();expect(app.connectionLabel()).toBe('Private sign-in required');expect(app.connected()).toBe(false);
    const before=vi.mocked(fetch).mock.calls.length;await app.synchronize();expect(app.tab()).toBe('Multiplayer');expect(repairSession).not.toHaveBeenCalled();expect(vi.mocked(fetch).mock.calls).toHaveLength(before);
  });
  it('clears old player presentation and ignores a retired connection authentication failure',async()=>{
    const app=(await setup()).componentInstance;let release!:(response:Response)=>void;
    vi.mocked(fetch).mockImplementationOnce(()=>new Promise(resolve=>release=resolve));const old=app.selectEngine('xmage');
    vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>({lobby:{connected:false,identity:null}})} as Response);await app.multiplayerConnected();expect(app.state()).toBeNull();expect(app.match()).toBeNull();
    app.connected.set(true);release({ok:false,status:401,json:async()=>({code:'player_authentication_required'})} as Response);await old;expect(app.error()).toBe('');expect(app.connected()).toBe(true);
  });
  it('discards a late decoded private snapshot after the player connection changes',async()=>{
    const app=(await setup()).componentInstance;let release!:(value:Snapshot)=>void;
    vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:()=>new Promise(resolve=>release=resolve)} as Response);const old=app.synchronize();await vi.waitFor(()=>expect(release).toBeDefined());
    vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>({lobby:{connected:false,identity:null}})} as Response);await app.multiplayerConnected();const current={...snapshot,gameId:'new-account-game',cards:[]};app.apply(current);app.connected.set(true);
    release({...snapshot,sequence:99,cards:[{...snapshot.cards[0],visible:true,name:'Old private card'}]});await old;expect(app.state()).toBe(current);expect(app.error()).toBe('');expect(app.connected()).toBe(true);
  });
  it('keeps private lobby navigation when sign-in retires a startup library read',async()=>{
    let release!:(value:unknown)=>void;vi.mocked(fetch).mockImplementation(async input=>{const url=String(input);return {ok:true,json:()=>url.endsWith('/multiplayer')?Promise.resolve({clientMode:true,lobby:{connected:false,identity:null}}):url.endsWith('/decks')?new Promise(resolve=>release=resolve):Promise.resolve(url.endsWith('/collection')?[]:url.endsWith('/deck')?{name:'Draft',entries:[]}:snapshot)} as Response;});
    const app=TestBed.runInInjectionContext(()=>new App()),startup=app.ngOnInit();await vi.waitFor(()=>expect(release).toBeDefined());expect(app.multiplayerMode()).toBe(true);
    await app.multiplayerConnected();release({decks:[],activeId:null});await startup;expect(app.tab()).toBe('Multiplayer');expect(vi.mocked(fetch).mock.calls.some(c=>String(c[0]).endsWith('/xmage/state'))).toBe(false);app.ngOnDestroy();
  });
  it('shows a non-green synchronization status for failed or unknown native decisions',async()=>{
    const app=(await setup()).componentInstance;app.engine.set('xmage');const frame=engineFrame();
    for(const [i,status]of ['unknown','failed'].entries()){app.apply({...frame,sequence:i+10,actions:[],engine:{...frame.engine!,decision:{...frame.engine!.decision!,status}}});expect(app.connectionLabel()).toBe('Synchronization required');expect(app.connectionHealthy()).toBe(false);}
    app.apply({...frame,sequence:20});app.connected.set(true);
    for(const status of ['unknown','failed','restoring']){app.match.set({...alphaMatch(),status});expect(app.connectionLabel()).toBe('Synchronization required');expect(app.connectionHealthy()).toBe(false);}
  });
  it('keeps a new native game that arrives before its start acknowledgment',async()=>{
    const app=(await setup()).componentInstance,f=engineFrame();app.engine.set('xmage');app.apply({...f,engine:{...f.engine!,match:alphaMatch()}});
    app.library.set([{id:'deck',name:'Saved',format:'Modern',description:'',favorite:false,entries:[],revision:1,updatedAt:''}]);app.selectedDeck.set('deck');
    let release!:(response:Response)=>void;vi.mocked(fetch).mockImplementationOnce(()=>new Promise(resolve=>release=resolve));const pending=app.controlMatch('start');
    const body=JSON.parse(vi.mocked(fetch).mock.calls.at(-1)![1]!.body as string);const next={...f,gameId:'new-native-game',sequence:3,engine:{...f.engine!,match:{...alphaMatch(),tableId:'new-table',gameIds:['new-native-game'],revision:3,startCommandId:body.id}}};
    app.apply(next);release({ok:true,json:async()=>({accepted:true,status:{...next.engine.match,status:'starting',revision:2}})} as Response);await pending;
    expect(app.state()?.gameId).toBe('new-native-game');expect(app.match()?.status).toBe('playing');app.apply({...next,sequence:4});expect(app.state()?.sequence).toBe(4);
  });
  it('reauthenticates a normal bounded stream immediately without replay or enabling cached controls',async()=>{
    const app=(await setup()).componentInstance,frame=engineFrame();vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>frame} as Response);await app.selectEngine('xmage');
    const old=MockEvents.instances.at(-1)!;old.onmessage?.({data:JSON.stringify(frame)});expect(app.connected()).toBe(true);const requests=vi.mocked(fetch).mock.calls.length;
    old.emit('renew');const next=MockEvents.instances.at(-1)!;expect(next).not.toBe(old);expect(old.close).toHaveBeenCalled();expect(app.connected()).toBe(false);expect(app.state()?.gameId).toBe(frame.gameId);expect(vi.mocked(fetch).mock.calls.length).toBe(requests);
    old.onmessage?.({data:JSON.stringify({...frame,sequence:100})});old.emit('renew');expect(app.state()?.sequence).toBe(frame.sequence);expect(MockEvents.instances.at(-1)).toBe(next);next.onopen?.();expect(app.connected()).toBe(false);
    next.onmessage?.({data:JSON.stringify(frame)});expect(app.connected()).toBe(true);expect(vi.mocked(fetch).mock.calls.length).toBe(requests);
  });
  it('keeps old controls disabled until a fresh equal-sequence SSE view is received',async()=>{
    const app=(await setup()).componentInstance,frame=engineFrame();vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>frame} as Response);await app.selectEngine('xmage');
    const events=MockEvents.instances.at(-1)!;events.onmessage?.({data:JSON.stringify(frame)});expect(app.connected()).toBe(true);events.onerror?.();events.onopen?.();expect(app.connected()).toBe(false);
    events.onmessage?.({data:JSON.stringify(frame)});expect(app.connected()).toBe(true);
  });
  it('automatically reads a verified restored generation without replaying a command',async()=>{
    const app=(await setup()).componentInstance,f=engineFrame(),m={...alphaMatch(),sessionId:engineFrame().engine!.sessionId};app.engine.set('xmage');app.apply({...f,engine:{...f.engine!,match:m}});
    const next={...m,sessionId:'restored-session',revision:2,recovery:{stage:'restored',fromSessionId:m.sessionId,hadUncertainSubmission:true,error:null}};
    vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>next} as Response).mockResolvedValueOnce({ok:true,json:async()=>({...f,sequence:1,engine:{...f.engine!,sessionId:next.sessionId,match:next}})} as Response).mockResolvedValueOnce({ok:true,json:async()=>({decks:[],activeId:null})} as Response);
    const before=vi.mocked(fetch).mock.calls.length;await app.refreshMatch();expect(app.state()?.engine?.sessionId).toBe('restored-session');expect(app.notice()).toContain('uncertain');expect(vi.mocked(fetch).mock.calls.slice(before).every(c=>c[1]?.method!=='POST')).toBe(true);
    app.apply({...f,sequence:100,engine:{...f.engine!,match:m}});expect(app.state()?.engine?.sessionId).toBe('restored-session');
  });
  it('inspects only current engine-offered decision cards without changing zone counts',async()=>{
    const app=(await setup()).componentInstance,f=engineFrame(),candidate={id:'library-choice',name:'Island',owner:'',controller:'',zone:'choice',visible:true,tapped:false,rules:['{T}: Add {U}.']};
    app.apply({...f,engine:{...f.engine!,decision:{...f.engine!.decision!,candidates:[candidate]}}});app.pinCard(candidate.id);expect(app.inspected()?.name).toBe('Island');expect(app.state()?.cards).toEqual(f.cards);
    app.apply({...f,sequence:2,engine:{...f.engine!,decision:{...f.engine!.decision!,revision:2,candidates:[]}}});expect(app.inspected()).toBeNull();
  });
  it('requests explicit session recovery without replaying a gameplay command',async()=>{
    const app=(await setup()).componentInstance,f=engineFrame(),m={...alphaMatch(),sessionId:f.engine!.sessionId,canRecover:true};app.engine.set('xmage');app.apply({...f,engine:{...f.engine!,match:m,decision:{...f.engine!.decision!,status:'unknown'}}});
    vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>({accepted:true,error:null})} as Response);const before=vi.mocked(fetch).mock.calls.length;await app.recoverSession();
    const calls=vi.mocked(fetch).mock.calls.slice(before);expect(calls.length).toBe(1);expect(calls[0][0]).toBe('/api/xmage/recover');expect(JSON.parse(calls[0][1]!.body as string).decisionId).toBe(f.engine!.decision!.id);expect(app.recovering()).toBe(true);expect(app.connected()).toBe(false);await app.recoverSession();expect(vi.mocked(fetch).mock.calls.length).toBe(before+1);
  });
  it('opens the packaged player lobby without submitting any player decisions',async()=>{
    Object.defineProperty(window,'mtgoDesktop',{configurable:true,value:{playerMode:true,version:'alpha',repairSession:vi.fn()}});
    const idle={...alphaMatch(),status:'idle',gameNumber:0,gameIds:[]};
    vi.mocked(fetch).mockImplementation(async input=>{
      const url=String(input);return {ok:!url.endsWith('/xmage/state'),status:url.endsWith('/xmage/state')?404:200,json:async()=>
        url.endsWith('/xmage/state')?{code:'game_not_started'}:url.endsWith('/xmage/match')?idle:url.endsWith('/decks')?{decks:[],activeId:null}:url.endsWith('/collection')?[]:url.endsWith('/deck')?{name:'Draft',entries:[]}:snapshot} as Response;
    });
    await TestBed.configureTestingModule({imports:[App]}).compileComponents();
    const f=TestBed.createComponent(App);f.detectChanges();await f.whenStable();
    await vi.waitFor(()=>expect(f.componentInstance.matchAvailable()).toBe(true));
    expect(f.componentInstance.engine()).toBe('xmage');expect(f.componentInstance.tab()).toBe('Match');expect(f.componentInstance.state()).toBeNull();
    expect(vi.mocked(fetch).mock.calls.every(call=>call[1]?.method!=='POST')).toBe(true);
  });
  it('repairs desktop pairing through its narrow shell interface without replaying gameplay',async()=>{
    const app=(await setup()).componentInstance,repairSession=vi.fn(async()=>{});
    Object.defineProperty(window,'mtgoDesktop',{configurable:true,value:{playerMode:true,version:'alpha',repairSession}});
    vi.mocked(fetch).mockResolvedValueOnce({ok:false,status:401,json:async()=>({code:'authentication_expired'})} as Response);
    await app.synchronize();expect(app.error()).toContain('Reconnect');expect(app.error()).not.toContain('Open-Client.ps1');
    const before=vi.mocked(fetch).mock.calls.length;await app.synchronize();
    expect(repairSession).toHaveBeenCalledOnce();expect(vi.mocked(fetch).mock.calls.length).toBe(before);
  });
  it('allows the format panel to close after its capabilities are loaded',async()=>{
    const f=await setup(),app=f.componentInstance;app.tab.set('Match');app.engine.set('xmage');app.match.set(alphaMatch());
    app.engineCapabilities.set({callbackCount:0,callbacks:[],formats:[],gameTypes:[],tournaments:[]});f.detectChanges();
    const summary=Array.from(f.nativeElement.querySelectorAll('summary') as NodeListOf<HTMLElement>).find(node=>node.textContent==='Formats and supported features')!;
    const click=new MouseEvent('click',{bubbles:true,cancelable:true});summary.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });
  it('renders four independent seats and command zones while keeping player controls manual',async()=>{
    const f=await setup(),app=f.componentInstance;app.tab.set('Match');
    app.state.set({...snapshot,players:[{id:'you',name:'You',life:40,clockSeconds:500},{id:'a',name:'Computer A',life:39,clockSeconds:500},{id:'b',name:'Computer B',life:38,clockSeconds:500},{id:'c',name:'Computer C',life:37,clockSeconds:500}],activePlayer:'b',priorityPlayer:'c',cards:[{id:'cmd',name:'Krenko, Mob Boss',owner:'you',controller:'you',zone:'command',visible:true,tapped:false}],zones:[{owner:'a',name:'hand',count:6},{owner:'b',name:'hand',count:5},{owner:'c',name:'hand',count:4}]});f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.battlefield').length).toBe(4);expect(f.nativeElement.textContent).toContain('Krenko, Mob Boss');expect(f.nativeElement.textContent).toContain('5 hidden cards');expect(f.nativeElement.querySelector('.multiplayer-table')).not.toBeNull();
    const before=vi.mocked(fetch).mock.calls.length;f.nativeElement.querySelector('[aria-label="Collapse Computer B"]').click();f.detectChanges();expect(app.collapsedPlayers()['b']).toBe(true);expect(vi.mocked(fetch).mock.calls.length).toBe(before);
    app.state.update(s=>s?{...s,seatOrder:['c','b','you','a']}:s);f.detectChanges();expect(app.orderedPlayers().map(p=>p.id)).toEqual(['c','b','you','a']);expect(app.state()?.players[0].id).toBe('you');
  });
});
