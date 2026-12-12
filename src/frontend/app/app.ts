import {
  Component,
  ChangeDetectionStrategy,
  OnDestroy,
  OnInit,
  signal,
  computed,
  AfterViewChecked,
  HostListener,
  inject,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { parseDeck, exportDeck } from "./deck-tools";
import {ClientDecisionTrace} from './decision-trace';
import {
  Snapshot,
  CollectionCard,
  Deck,
  Action,
  Card,
  MatchInfo,LibraryDeck,DeckLibrary,DeckDetails,EngineRequest,
  acceptSnapshot,
  decisionContext,
} from "./models";
import {MultiplayerComponent} from './multiplayer';
import {Tournaments} from './tournaments';
import {Leagues} from './leagues';
import {GameCard} from './game-card';
import {DecisionGroups} from './decision-groups';
import {DecisionOptions} from './decision-options';import {NativeRequests} from './native-requests';
import {EngineLibrary} from './engine-library';
import {LimitedEventComponent} from './limited-event';
import {PriorityControls,PriorityOperation,PriorityStops} from './priority-controls';
import {BattlefieldZones,ZoneSelection} from './battlefield-zones';import {CardPreview} from './card-preview';import {tablePhases,phaseGroup} from './card-interactions';
import {RecentEvent,relatedObjects,zoneNames} from './battlefield-presentation';
import {CardInspection} from './card-inspection';
import {VisualSettings} from './visual-settings';
import {VisualPreferencesStore} from './visual-preferences';
import {LocalMediaStore} from './local-media';
import {BattlefieldFeedback} from './battlefield-feedback';
import {GameplaySound} from './gameplay-sound';
import {ConnectionFault,LocalServiceError,responseFailure,transportFailure,faultLabels} from './connection-health';
import {pairingHelp} from './desktop';
import {VisualStack} from './visual-stack';import {GameTimeline} from './game-timeline';import {TriggerOrderingControls,TriggerOrderRequest} from './trigger-ordering';
import {ManaSymbols} from './mana-symbols';import {actionLabel,isMulligan,decisionHelp,matchNotice} from './decision-presentation';
import {Home} from './home';import {tableImage} from './table-themes';
class RetiredPlayerContext extends Error {}
@Component({
  selector: "mtgo-app",
  standalone: true,
  imports: [FormsModule,Home,ManaSymbols,VisualStack,GameTimeline,TriggerOrderingControls,PriorityControls,CardPreview,GameCard,DecisionGroups,DecisionOptions,NativeRequests,EngineLibrary,LimitedEventComponent,BattlefieldZones,CardInspection,VisualSettings,MultiplayerComponent,Tournaments,Leagues],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./shell.html",
})
export class App implements OnInit, OnDestroy, AfterViewChecked {
  readonly visual=inject(VisualPreferencesStore);readonly media=inject(LocalMediaStore);readonly sound=inject(GameplaySound);readonly feedback=new BattlefieldFeedback();
  playmatImage(){return tableImage(this.visual.value(),this.media.playmatUrl());}
  readonly tableNavigation=signal(false);readonly showCompletedTable=signal(false);readonly resultSetup=signal(false);
  readonly decisionExpanded=signal(false);
  phaseDisplay(){const phase=this.state()?.phase;return !phase||phase==='null'?'Pregame':phase.replaceAll('_',' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());}
  readonly decisionHelp=decisionHelp;
  visibleNotice(){return matchNotice(this.notice(),this.match());}
  contextualHeading(){const s=this.state();return s?.engine?.decision?.category==='priority'&&s.engine.decision.status==='open'?'Your priority':this.decisionPrompt();}
  readonly matchFinished=computed(()=>this.match()?.status==='finished');
  readonly mulliganPrompt=computed(()=>isMulligan(this.state()));readonly actionLabel=(action:Action)=>actionLabel(this.state(),action);
  decisionExclusions(){return [...this.groupedActionIds(),...(this.mulliganPrompt()?['boolean:true']:[]),'sideboard'];}
  async playLocal(){if(this.engine()!=='xmage')await this.selectEngine('xmage');this.navigate('Match');}
  async practice(){await this.selectEngine('mock');this.navigate('Match');}
  nextMatchSetup(){this.resultSetup.set(true);queueMicrotask(()=>document.querySelector<HTMLSelectElement>('[aria-label="Saved deck"]')?.focus());}
  readonly inGame=computed(()=>this.tab()==='Match'&&!!this.state()&&(this.engine()==='mock'||!['idle','failed','finished','terminated'].includes(this.match()?.status??'')));
  readonly offeredIds=computed(()=>this.state()?.engine?.decision?.status==='open'?this.state()!.engine!.decision!.selectableObjects:[]);
  readonly selectedIds=computed(()=>this.state()?.engine?.decision?.selectedObjects??[]);
  async fullscreen(){try{if(window.mtgoDesktop?.toggleFullscreen){await window.mtgoDesktop.toggleFullscreen();return;}if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{this.notice.set('Use View → Toggle Full Screen in the desktop menu.');}}
  private readonly deliveryTrace=new ClientDecisionTrace();
  private presentedTrace='';
  readonly multiplayerIdentity=signal<{name:string;server:string}|null>(null);
  readonly multiplayerMode=signal(false);
  private connectionEpoch=0;private pendingConnectionRead=false;
  async multiplayerConnected(){
    const epoch=++this.connectionEpoch;this.events?.close();this.events=undefined;if(this.matchTimer)clearInterval(this.matchTimer);
    this.feedback.clear();this.sound.stop();this.state.set(null);this.match.set(null);this.connected.set(false);this.matchAvailable.set(false);this.error.set('');this.connectionFault.set(null);this.closeInspection();
    try{const network=await this.request<{lobby:{connected:boolean;identity:unknown}}>('/multiplayer');if(epoch!==this.connectionEpoch||!network.lobby.connected||!network.lobby.identity)return;
      if(this.switchingEngine()||this.busy()||this.initializing()){this.pendingConnectionRead=true;return;}await this.selectEngine('xmage');
    }catch(e){if(epoch===this.connectionEpoch)this.fail(e);}
  }
  async openMultiplayerGame(){await this.selectEngine('xmage');this.navigate('Match');await this.refreshMatch();await this.synchronize();}
  readonly tabs = [
    "Multiplayer",
    "Tournaments",
    "Leagues",
    "Overview",
    "Collection",
    "Deckbuilder",
    "Match",
    "Events",
    "Trading",
    "Settings",
  ];
  readonly tab = signal("Overview");
  readonly libraryOpened=signal(false);
  readonly limitedStartMode=signal<'sealed'|'draft'|'cube'>('sealed');
  readonly limitedOpened=signal(false);
  readonly limitedStatus=signal('idle');
  navigate(tab:string){if(this.multiplayerMode()&&tab==='Events'){this.notice.set('Human Limited events are not enabled in this private multiplayer slice. Existing Sealed, Draft and Cube workflows remain in Local Play.');return;}this.tableNavigation.set(false);this.tab.set(tab);if(tab==='Events')this.limitedOpened.set(true);if(this.engine()==='xmage'&&['Collection','Deckbuilder'].includes(tab))this.libraryOpened.set(true);}
  async enableLimited(){await this.selectEngine('xmage');this.navigate('Events');}
  async openLimitedGame(){this.navigate('Match');await this.refreshMatch();await this.synchronize();}
  async librarySaved(id:string){this.selectedDeck.set(id);await this.loadLibrary();}
  readonly state = signal<Snapshot | null>(null);
  readonly cards = signal<CollectionCard[]>([]);
  readonly deck = signal<Deck>({ name: "Workshop draft", entries: [] });
  readonly search = signal("");
  readonly colorFilter = signal("All");
  readonly typeFilter = signal("All");
  readonly sort = signal("name");
  readonly page = signal(0);
  readonly pageSize = 12;
  readonly deckText = signal("");
  readonly saving = signal(false);
  readonly savedDeck = signal(JSON.stringify(this.deck()));
  readonly dirty = computed(
    () => JSON.stringify(this.deck()) !== this.savedDeck(),
  );
  readonly mainCount = computed(() =>
    this.deck()
      .entries.filter((e) => !e.sideboard)
      .reduce((n, e) => n + e.quantity, 0),
  );
  readonly sideCount = computed(() =>
    this.deck()
      .entries.filter((e) => e.sideboard)
      .reduce((n, e) => n + e.quantity, 0),
  );
  readonly error = signal("");
  readonly notice = signal("");
  readonly connected = signal(false);
  readonly connectionFault=signal<ConnectionFault|null>(null);
  readonly engineCapabilities=signal<{sessionId?:string;priorityPreferences?:boolean;callbackCount:number;callbacks:{method:string;nativeType:string;availability:string;reason:string}[];formats:{name:string;availability:string;reason:string}[];gameTypes:{name:string;minPlayers:number;maxPlayers:number;availability:string}[];tournaments:{name:string;draft:boolean;limited:boolean;availability:string}[]}|null>(null);
  async loadCapabilities(){if(this.engineCapabilities())return;try{this.engineCapabilities.set(await this.request('/xmage/capabilities'));}catch(e){this.fail(e);}}
  readonly prioritySupported=signal(false);readonly priorityUncertain=signal(false);private prioritySupportFor='';
  private async discoverPrioritySupport(session:string){this.prioritySupportFor=session;this.prioritySupported.set(false);this.engineCapabilities.set(null);try{const caps=await this.request<NonNullable<ReturnType<typeof this.engineCapabilities>>>('/xmage/capabilities');if(this.state()?.engine?.sessionId===session&&caps.sessionId===session){this.engineCapabilities.set(caps);this.prioritySupported.set(caps.priorityPreferences===true);}}catch{/* Older/unavailable optional capability never changes the game state. */}}
  async controlPriority(value:{operation:PriorityOperation;stops:PriorityStops|null}){
    const s=this.state(),e=s?.engine;if(!s||!e||!this.prioritySupported()||this.busy()||!this.connected()||this.match()?.status!=='playing')return;
    this.busy.set(true);try{const result=await this.request<{accepted:boolean;error:string|null;snapshot:Snapshot}>('/xmage/priority',{id:crypto.randomUUID(),protocolVersion:e.protocolVersion,sessionId:e.sessionId,gameId:s.gameId,playerId:e.playerId,expectedSequence:s.sequence,...value});this.apply(result.snapshot);if(!result.accepted)this.error.set(result.error??'The native priority context changed. Review the current state.');else{if(value.operation==='cancel')this.priorityUncertain.set(false);this.notice.set('Priority preference queued for XMage. Only native views establish the result.');}}catch(error){this.priorityUncertain.set(true);this.connected.set(false);this.notice.set('Priority preference outcome uncertain. Synchronize and explicitly cancel if needed. No automatic replay. '+(error as Error).message);}finally{this.busy.set(false);}
  }
  async orderTriggers(value:TriggerOrderRequest){
    const s=this.state(),e=s?.engine,d=e?.decision;if(!s||!e||!d||!e.triggerOrdering||this.busy()||!this.connected()||d.status!=='open'||d.id!==value.decisionId||s.sequence!==value.sequence||e.triggerOrdering.resetPending)return;
    this.busy.set(true);try{const result=await this.request<{accepted:boolean;error:string|null;snapshot:Snapshot}>('/xmage/triggers',{id:crypto.randomUUID(),protocolVersion:e.protocolVersion,sessionId:e.sessionId,gameId:s.gameId,playerId:e.playerId,expectedSequence:s.sequence,decisionId:d.id,operation:value.operation,abilityId:value.abilityId});this.apply(result.snapshot);if(!result.accepted)this.error.set(result.error??'The pending triggers changed. Review the fresh native decision.');else this.notice.set('Ordering requested from XMage. Required targets and choices remain yours.');}catch(error){this.connected.set(false);this.notice.set('Trigger ordering outcome uncertain. Synchronize; no automatic replay. '+(error as Error).message);}finally{this.busy.set(false);}
  }
  pickTrigger(id:string){const action=this.state()?.actions.find(a=>a.id===id);if(action)void this.dispatch(action);}
  resetTriggerOrdering(){const s=this.state(),d=s?.engine?.decision;if(s&&d)void this.orderTriggers({operation:'reset',abilityId:null,decisionId:d.id,sequence:s.sequence});}
  readonly linkedHighlights=signal<string[]>([]);private linkedHighlightTimer?:ReturnType<typeof setTimeout>;
  highlightNative(ids:string[]){const s=this.state();if(!s)return;this.linkedHighlights.set(ids.filter(id=>s.players.some(p=>p.id===id)||s.cards.some(c=>c.id===id&&c.visible)));clearTimeout(this.linkedHighlightTimer);this.linkedHighlightTimer=setTimeout(()=>this.linkedHighlights.set([]),1600);const card=s.cards.find(c=>c.visible&&ids.includes(c.id));if(card){this.pinCard(card.id);if(!['battlefield','stack','hand'].includes(card.zone))this.zoneRequest.set({owner:card.owner,zone:card.zone,zoneId:card.zoneId??undefined,objectId:card.id});}this.geometryDirty=true;}
  readonly connectionLabel=computed(()=>{
    const fault=this.connectionFault();if(fault)return faultLabels[fault];
    if(this.engine()==='xmage'){
      if(this.state()?.connection==='disconnected'||['disconnected','recoveryFailed'].includes(this.match()?.status??''))return 'Session disconnected';
      if(['unknown','failed','restoring'].includes(this.match()?.status??'')||['unknown','failed','unsupported'].includes(this.state()?.engine?.decision?.status??''))return 'Synchronization required';
      if(this.matchAvailable()&&!this.state()&&!this.switchingEngine()&&['idle','finished'].includes(this.match()?.status??''))return 'XMage ready';
      return this.connected()?'XMage connected':'Synchronizing XMage';
    }
    return this.connected()?'Mock connected':'Service offline';
  });
  readonly connectionHealthy=computed(()=>!this.switchingEngine()&&this.state()?.connection!=='disconnected'&&['Mock connected','XMage connected','XMage ready'].includes(this.connectionLabel()));
  private streamFailureVersion=0;
  readonly engine = signal<"mock" | "xmage">("mock");
  readonly switchingEngine = signal(false);
  readonly busy = signal(false);
  readonly requestBusy=signal<string|null>(null);readonly uncertainRequests=signal<string[]>([]);
    readonly privacyBusy=signal(false);
    async revokeHandPermissions(allowRequests:boolean|null=null){
      const s=this.state(),e=s?.engine;if(!s||!e||this.privacyBusy()||!this.connected()||this.match()?.status!=='playing')return;
      this.privacyBusy.set(true);try{const result=await this.request<{accepted:boolean;error:string|null;snapshot:Snapshot}>('/xmage/privacy',{id:crypto.randomUUID(),protocolVersion:e.protocolVersion,sessionId:e.sessionId,gameId:s.gameId,playerId:e.playerId,expectedSequence:s.sequence,allowRequests});this.apply(result.snapshot);if(!result.accepted)this.error.set(result.error??'Privacy context changed; review the current game.');}catch(error){this.error.set('Hand permission outcome uncertain. No automatic replay. '+(error as Error).message);}finally{this.privacyBusy.set(false);}
    }
  readonly groupedActionIds=computed(()=>this.state()?.actions.filter(a=>this.groupedAction(a.id)).map(a=>a.id)??[]);
  async browseNative(query:{query:string;offset:number}){
    const s=this.state(),e=s?.engine,d=e?.decision;if(!s||!e||!d?.choicePage||d.status!=='open'||this.busy()||!this.connected())return;
    this.busy.set(true);try{const result=await this.request<{accepted:boolean;error:string|null;snapshot:Snapshot}>('/xmage/choices',{protocolVersion:e.protocolVersion,sessionId:e.sessionId,gameId:s.gameId,playerId:e.playerId,decisionId:d.id,expectedSequence:s.sequence,...query});this.apply(result.snapshot);if(!result.accepted)this.error.set(result.error??'The native choice changed. Review the current options.');}catch(error){this.error.set((error as Error).message);}finally{this.busy.set(false);}
  }
  async replyNativeRequest(value:{request:EngineRequest;choiceId:string}){
    const s=this.state(),e=s?.engine,r=value.request;if(!s||!e||this.requestBusy()||!this.connected()||this.uncertainRequests().includes(r.id)||!e.requests?.some(v=>v.id===r.id&&v.status==='open'&&v.choices.some(c=>c.id===value.choiceId)))return;
    this.requestBusy.set(r.id);try{const result=await this.request<{accepted:boolean;error:string|null;snapshot:Snapshot}>('/xmage/requests',{id:crypto.randomUUID(),protocolVersion:e.protocolVersion,sessionId:e.sessionId,gameId:s.gameId,playerId:e.playerId,requestId:r.id,expectedSequence:s.sequence,choiceId:value.choiceId});this.apply(result.snapshot);if(!result.accepted)this.error.set(result.error??'The native request changed. Review the current request.');}catch(error){this.uncertainRequests.update(ids=>[...ids,r.id].slice(-32));this.error.set('Native request outcome uncertain. No automatic replay. '+(error as Error).message);}finally{this.requestBusy.set(null);}
  }
  readonly holdPriority=signal(false);
  readonly initializing = signal(true);
  readonly match=signal<MatchInfo|null>(null);
  readonly library=signal<LibraryDeck[]>([]);
  readonly selectedDeck=signal('');readonly deckDetails=signal<DeckDetails|null>(null);
  readonly matchOpponent=signal('computer');readonly matchBusy=signal(false);readonly concedeConfirmed=signal(false);
  readonly matchFormat=signal('Modern');
  readonly matchPlayerCount=signal(2);
  readonly collapsedPlayers=signal<Record<string,boolean>>({});
  togglePlayer(id:string){this.collapsedPlayers.update(value=>({...value,[id]:!value[id]}));}
  collapseOpponents(){const me=this.state()?.players[0]?.id;this.collapsedPlayers.update(value=>({...value,...Object.fromEntries((this.state()?.players??[]).filter(p=>p.id!==me).map(p=>[p.id,true]))}));}
  zoneCount(id:string,name:string){return this.state()?.zones.find(zone=>zone.owner===id&&zone.name===name)?.count??0;}
  readonly libraryText=signal('');readonly libraryName=signal('Imported deck');
  readonly sideboardMain=signal<Record<string,number|undefined>>({});
  readonly matchAvailable=signal(false);
  readonly recovering=signal(false);
  private matchTimer?:ReturnType<typeof setInterval>;
  private matchPolling=false;
  private readonly retiredEngineGames=new Set<string>();
  readonly choices = signal<Record<string, string | undefined>>({});
  readonly hoverId=signal<string|null>(null);
  readonly decisionCards=computed(()=>{const s=this.state();return (s?.engine?.decision?.candidates??[]).filter(c=>!s?.cards.some(p=>p.id===c.id));});
  readonly visibleObjects=computed(()=>[...(this.state()?.cards??[]),...this.decisionCards(),...(this.state()?.engine?.decision?.groups??[]).flatMap(g=>g.cards)]);
  groupedAction(id:string){return !!this.state()?.engine?.decision?.groups?.some(g=>g.id===id);}
  chooseGroup(id:string){const action=this.state()?.actions.find(a=>a.id===id);if(action)void this.dispatch(action);}
  readonly pinnedId=signal<string|null>(null);
  readonly tablePhases=tablePhases;readonly phaseIndex=computed(()=>phaseGroup(this.state()?.phase??''));readonly shortcutHelp=signal(false);readonly hoverPreview=computed(()=>!this.pinnedId()?this.visibleObjects().find(c=>c.id===this.hoverId()&&c.visible)??null:null);
  readonly inspected=computed(()=>this.visibleObjects().find(c=>c.id===(this.pinnedId()??this.hoverId())&&c.visible)??null);
  readonly commanderAnnotations=computed(()=>(this.state()?.cards??[]).filter(c=>c.visible&&c.rules?.some(r=>/^Commander\b/.test(r))).map(c=>({id:c.id,name:c.name,rules:c.rules!.filter(r=>/^Commander\b/.test(r))})));
  readonly orderedPlayers=computed(()=>{const s=this.state(),order=s?.seatOrder??s?.players.map(p=>p.id)??[];return [...(s?.players??[])].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));});
  readonly decisionPrompt=computed(()=>this.state()?.scenario.replace(/^GAME_[A-Z_]+:\s*/,'')??'Waiting for game');
  readonly boardPlayers=computed(()=>this.scenePlayers().map(player=>{
    const cards=(this.state()?.cards??[]).filter(c=>c.zone==='battlefield'&&c.controller===player.id);
    return {player,command:(this.state()?.cards??[]).filter(c=>c.zone==='command'&&c.controller===player.id),groups:[
      {name:'Creatures',cards:cards.filter(c=>c.types?.includes('CREATURE'))},
      {name:'Lands',cards:cards.filter(c=>!c.types?.includes('CREATURE')&&c.types?.includes('LAND'))},
      {name:'Other permanents',cards:cards.filter(c=>!c.types?.includes('CREATURE')&&!c.types?.includes('LAND'))},
    ]};
  }));
  readonly relations=signal<{path:string;kind:string}[]>([]);
  private scenePlayers(){const s=this.state();if(!s)return [];const me=s.players[0],order=(s.seatOrder??s.players.map(p=>p.id)).map(id=>s.players.find(p=>p.id===id)!).filter(Boolean),at=order.findIndex(p=>p.id===me.id);const others=[...order.slice(at+1),...order.slice(0,at)];return [...others.filter(p=>!p.eliminated),...others.filter(p=>p.eliminated),me];}
  attachmentNames(id:string){return this.attachments(id).map(c=>c.name??'Card');}
  readonly relationSize=signal({width:1,height:1});
  readonly stackExits=signal<string[]>([]);
  readonly zoneRequest=signal<ZoneSelection|null>(null);readonly attachmentLines=signal(false);
  readonly relatedCards=computed(()=>[...new Set([...relatedObjects(this.state(),this.hoverId()??this.pinnedId()),...this.linkedHighlights()])]);
  toggleAttachmentLines(){this.attachmentLines.update(v=>!v);this.geometryDirty=true;}
  inspectZoneName(card:Card){const label=this.state()?.zones.find(z=>z.id&&z.id===card.zoneId)?.label;return (zoneNames[card.zone]??card.zone)+(label?' · '+label:'');}
  selectRecent(event:RecentEvent){const s=this.state();if(!s)return;if(event.zone)this.zoneRequest.set({owner:event.owner??'',zone:event.zone,zoneId:event.zoneId,objectId:s.cards.some(c=>c.visible&&c.id===event.objectId)?event.objectId:undefined});if(event.objectId&&s.cards.some(c=>c.id===event.objectId&&c.visible))this.pinCard(event.objectId);this.geometryDirty=true;}
  private geometryDirty=true;
  private geometryFrame=0;
  private observedStage:Element|null=null;
  private stageObserver?:ResizeObserver;
  private readonly onScroll=()=>this.queueRelations();
  readonly theme = signal(localStorage.getItem("mtgo-theme") ?? "dark");
  readonly scale = signal(Number(localStorage.getItem("mtgo-scale") ?? "100"));
  readonly filtered = computed(() =>
    this.cards()
      .filter(
        (c) =>
          c.name.toLowerCase().includes(this.search().trim().toLowerCase()) &&
          (this.colorFilter() === "All" || c.color === this.colorFilter()) &&
          (this.typeFilter() === "All" || c.type.includes(this.typeFilter())),
      )
      .sort((a, b) =>
        this.sort() === "quantity"
          ? b.quantity - a.quantity || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name),
      ),
  );
  readonly pages = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / this.pageSize)),
  );
  readonly currentPage = computed(() =>
    Math.min(this.page(), this.pages() - 1),
  );
  readonly pagedCards = computed(() =>
    this.filtered().slice(
      this.currentPage() * this.pageSize,
      (this.currentPage() + 1) * this.pageSize,
    ),
  );
  readonly hand = computed(
    () =>
      this.state()?.cards.filter((c) => c.visible && c.zone === "hand") ?? [],
  );
  readonly battlefield = computed(
    () =>
      this.state()?.cards.filter(
        (c) => c.visible && c.zone === "battlefield",
      ) ?? [],
  );
  readonly total = computed(() =>
    this.deck().entries.reduce((n, e) => n + e.quantity, 0),
  );
  private events?: EventSource;
  private retiredEngineSessions = new Set<string>();
  private abort = new AbortController();
  async ngOnInit() {
    void this.media.restorePlaymat();
    document.addEventListener('scroll',this.onScroll,true);
    this.applyTheme();
    try {
      const pairing = new URLSearchParams(location.hash.slice(1)).get('mtgo-pair');
      if (pairing) {
        history.replaceState(null, '', location.pathname + location.search);
        const response = await fetch('/api/auth/pair', {method:'POST',headers:{'Content-Type':'application/json','X-MTGO-Pairing':pairing},body:'{}'});
        if (!response.ok) throw new LocalServiceError('pairing','Browser pairing failed or expired. '+pairingHelp());
      }
      const [state, cards, deck] = await Promise.all([
        this.request<Snapshot>("/state"),
        this.request<CollectionCard[]>("/collection"),
        this.request<Deck>("/deck"),
      ]);
      this.apply(state);
      this.cards.set(cards);
      this.deck.set(deck);
      this.savedDeck.set(JSON.stringify(deck));
      this.openEvents();
    } catch (e) {
      this.fail(e);
    } finally {
      this.initializing.set(false);
    }
    try{const network=await this.request<{clientMode:boolean;lobby:{connected:boolean}}>('/multiplayer');if(network.clientMode){this.multiplayerMode.set(true);this.events?.close();this.engine.set('xmage');this.state.set(null);this.tab.set('Multiplayer');await this.loadLibrary();if(network.lobby.connected)await this.selectEngine('xmage');return;}}catch(e){if(e instanceof RetiredPlayerContext)return;}
    if(localStorage.getItem('mtgo-game-source')==='xmage'||window.mtgoDesktop?.playerMode) {this.tab.set('Match');await this.selectEngine('xmage');if(!this.match()||['idle','finished','terminated'].includes(this.match()!.status))this.tab.set('Overview');}
  }
  private enginePath(path: string) {
    return (this.engine() === "xmage" ? "/xmage" : "") + path;
  }
  private openEvents() {
    this.events?.close();
    const events = new EventSource("/api" + this.enginePath("/events"));
    this.events = events;
    events.addEventListener('renew',()=>{
      if(this.events!==events||this.abort.signal.aborted||this.engine()!=='xmage')return;
      this.connected.set(false);this.streamFailureVersion++;
      const frame=this.state();if(frame)this.deliveryTrace.record('frontend.stream_renewing',frame,'reauthenticate_before_controls');
      this.openEvents();
    });
    events.onopen = () => {
      if (this.events === events) {
        this.connected.set(this.engine() !== 'xmage');
        if(this.engine()==='mock'&&!this.connectionFault())this.error.set("");
      }
    };
    events.onmessage = (e) => {
      if (this.events !== events) return;
      try {
        const next=JSON.parse(e.data) as Snapshot;this.deliveryTrace.record('frontend.sse_received',next,'received');this.apply(next);
        const current=this.state();
        if(current?.gameId===next.gameId&&current?.sequence===next.sequence&&(this.engine()!=='xmage'||current.engine?.sessionId===next.engine?.sessionId)){
          this.streamFailureVersion++;this.connected.set(next.connection==='connected');
          if(this.connectionFault()==='synchronization'||this.connectionFault()==='backend'||this.connectionFault()==='engine'){this.connectionFault.set(null);this.error.set('');}
        }
      } catch {
        this.connected.set(false);
        this.fail(new LocalServiceError('synchronization','Invalid snapshot received. Synchronize before acting.'));
      }
    };
    events.onerror = () => {
      if (this.events === events) {
        this.connected.set(false);
        this.fail(navigator.onLine?new LocalServiceError('synchronization','State stream interrupted. Controls are paused while the current state reconnects.'):transportFailure());
        const version=++this.streamFailureVersion;
        setTimeout(()=>{if(!this.abort.signal.aborted&&this.events===events&&version===this.streamFailureVersion)void this.checkStreamFailure(events,version);},250);
      }
    };
  }
  private async checkStreamFailure(events:EventSource,version:number){
    try{await this.request('/session');if(this.engine()==='xmage')await this.request('/xmage/match');}
    catch(e){if(this.events===events&&version===this.streamFailureVersion)this.fail(e);}
  }
  async selectEngine(mode: "mock" | "xmage") {
    if (this.initializing() || this.busy() || this.switchingEngine()) return;
    this.switchingEngine.set(true);
    const contextEpoch=this.connectionEpoch;
    try {
      let state:Snapshot|null=null,lobby:MatchInfo|null=null;
      try{state=await this.request<Snapshot>((mode==='xmage'?'/xmage':'')+'/state');}
      catch(error){if(mode!=='xmage'||error instanceof LocalServiceError&&error.status!==404)throw error;lobby=await this.request<MatchInfo>('/xmage/match');if(!lobby.enabled)throw error;}
      if(state?.engine?.match?.enabled)lobby=state.engine.match;
      if(contextEpoch!==this.connectionEpoch)return;
      const previousSession=this.match()?.sessionId;if(previousSession&&lobby?.sessionId&&previousSession!==lobby.sessionId)this.retiredEngineSessions.add(previousSession);
      this.events?.close();this.events=undefined;
      this.engine.set(mode);
      localStorage.setItem('mtgo-game-source',mode);
      this.state.set(null);
      this.match.set(lobby);this.matchAvailable.set(!!lobby?.enabled);if(this.matchTimer)clearInterval(this.matchTimer);
      if(lobby?.recovery?.stage==='restored')this.recovering.set(false);
      if(lobby?.sideboardDecisionId)this.sideboardMain.set(Object.fromEntries(lobby.sideboard.map(r=>[r.id,r.main])));
      if(lobby?.enabled){await this.loadLibrary();if(!lobby.opponents.includes(this.matchOpponent()))this.matchOpponent.set(lobby.opponents[0]);this.matchTimer=setInterval(()=>void this.refreshMatch(),1500);}
      if(state)this.apply(state);
      this.connected.set(false);
      this.error.set("");
      this.connectionFault.set(null);
      // An idle lobby has no GameView. Poll its authenticated lifecycle until a game starts.
      if(mode==='mock'||state||!['idle','finished','failed'].includes(lobby?.status??''))this.openEvents();
    } catch (e) {
      if(contextEpoch!==this.connectionEpoch)return;
      this.connected.set(false);this.matchAvailable.set(false);
      this.fail(e);
    } finally {
      this.switchingEngine.set(false);
    }
  }
  ngOnDestroy() {
    clearTimeout(this.linkedHighlightTimer);
    this.feedback.clear();
    this.sound.dispose();
    this.deliveryTrace.close();
    if(this.matchTimer)clearInterval(this.matchTimer);
    document.removeEventListener('scroll',this.onScroll,true);this.stageObserver?.disconnect();cancelAnimationFrame(this.geometryFrame);
    this.events?.close();
    this.abort.abort();
  }
  apply(next: Snapshot) {
    const current = this.state();
    const session = next.engine?.sessionId;
    if(session&&this.retiredEngineGames.has(session+'/'+next.gameId)){this.deliveryTrace.record('frontend.snapshot_filtered',next,'retired_game');return;}
    if (session && this.retiredEngineSessions.has(session)){this.deliveryTrace.record('frontend.snapshot_filtered',next,'retired_session');return;}
    if (acceptSnapshot(this.state(), next)) {
      if(current?.gameId!==next.gameId||current?.engine?.sessionId!==next.engine?.sessionId){this.closeInspection();this.linkedHighlights.set([]);this.priorityUncertain.set(false);this.stackExits.set([]);this.zoneRequest.set(null);}
      else{
        this.linkedHighlights.update(ids=>ids.filter(id=>next.players.some(p=>p.id===id)||next.cards.some(c=>c.id===id&&c.visible)));
        const removed=(current?.stack??[]).filter(c=>!next.stack.some(n=>n.id===c.id)).map(c=>c.label);
        if(removed.length)this.stackExits.set(removed.slice(0,3));
      }
      if (current?.engine && next.engine && current.engine.sessionId !== session) this.retiredEngineSessions.add(current.engine.sessionId);
      if(current?.engine&&next.engine&&current.engine.sessionId===session&&current.gameId!==next.gameId)this.retiredEngineGames.add(session+'/'+current.gameId);
      if(next.engine?.match){
        if(next.engine.match.format==='Limited'&&next.engine.match.status==='sideboarding'&&(current?.engine?.match?.status!=='sideboarding'||current.engine.sessionId!==session))this.navigate('Events');
        if(!this.match()||next.engine.match.revision>=this.match()!.revision)this.match.set(next.engine.match);
        if(current?.gameId!==next.gameId)this.concedeConfirmed.set(false);
        if(next.engine.decision?.category==='sideboard'&&current?.engine?.decision?.id!==next.engine.decision.id)
          this.sideboardMain.set(Object.fromEntries(next.engine.match.sideboard.map(r=>[r.id,r.main])));
      }
      const presentation=this.feedback.prepare(current,next,this.visual.value());
      this.state.set(next);
      this.sound.play(presentation,this.visual.value());
      this.deliveryTrace.record('frontend.snapshot_applied',next,'current');
      this.geometryDirty=true;
      if (!next.engine || current?.engine?.decision?.id !== next.engine.decision?.id) {this.choices.set({});this.holdPriority.set(false);}
      if (this.engine() === 'xmage') {
        if(session&&this.prioritySupportFor!==session)void this.discoverPrioritySupport(session);
        this.connected.set(next.connection === 'connected');
        if (next.engine?.submission?.status === 'callbackObserved'&&this.notice().startsWith('Response queued.')) this.notice.set('');
      }
    }else this.deliveryTrace.record('frontend.snapshot_filtered',next,'older_or_equal');
  }
  async request<T>(path: string, body?: unknown): Promise<T> {
    const contextEpoch=this.connectionEpoch;
    let response:Response;
    try{response = await fetch("/api" + path, {
      signal: this.abort.signal,
      ...(body === undefined
        ? {}
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    });}catch(e){if(contextEpoch!==this.connectionEpoch)throw new RetiredPlayerContext();if(this.abort.signal.aborted)throw e;throw transportFailure();}
    if(contextEpoch!==this.connectionEpoch)throw new RetiredPlayerContext();
    if (!response.ok) {
      const problem = await response.json().catch(() => null);
      if(contextEpoch!==this.connectionEpoch)throw new RetiredPlayerContext();
      if(response.status===401&&contextEpoch===this.connectionEpoch){this.connected.set(false);this.events?.close();}
      throw responseFailure(response.status,problem);
    }
    let value:T;try{value=await response.json() as T;}catch{if(contextEpoch!==this.connectionEpoch)throw new RetiredPlayerContext();throw new LocalServiceError('synchronization','Invalid local API response. Synchronize before acting.');}
    if(contextEpoch!==this.connectionEpoch)throw new RetiredPlayerContext();return value;
  }
  async dispatch(action: Action) {
    const state = this.state();
    if (!state) return;
    if (this.busy() || !this.connected()) {this.deliveryTrace.record('frontend.input_ignored',state,this.busy()?'busy':'disconnected');return;}
    if (this.engine() === 'xmage' && (state.connection !== 'connected' || state.engine?.decision?.status !== 'open' || !state.actions.some(a => a.id === action.id))) {this.deliveryTrace.record('frontend.input_ignored',state,state.connection !== 'connected'?'state_disconnected':state.engine?.decision?.status !== 'open'?'decision_closed':'action_retired');return;}
    this.busy.set(true);
    this.error.set("");
    try {
      const selected = this.choices()[action.id];
      const hold=this.engine()==='xmage'&&this.holdPriority()&&state.engine?.decision?.category==='priority'&&action.id.startsWith('uuid:');
      const commandId=crypto.randomUUID();this.deliveryTrace.record('frontend.player_submitted',state,'explicit',commandId);
      const result = await this.request<{
        accepted: boolean;
        error: string | null;
        snapshot: Snapshot;
      }>(this.enginePath("/commands"), {
        id: commandId,
        gameId: state.gameId,
        expectedSequence: state.sequence,
        actionId: action.id,
        ...(this.engine()==='xmage'?{holdPriority:hold}:{}),
        choices: action.id==='sideboard'?(state.engine?.match?.sideboard??[]).map(r=>r.id+':'+this.sideboardMain()[r.id]):action.id === 'amount' ? (state.engine?.decision?.amounts??[]).map((_,i)=>this.choices()['amount:'+i]??'') : selected ? [selected] : [],
        ...(this.engine() === 'xmage' ? { engine: decisionContext(state) } : {}),
      });
      this.apply(result.snapshot);
      if(result.accepted&&hold)this.holdPriority.set(false);
      this.deliveryTrace.record('frontend.receipt_received',result.snapshot,result.accepted?'bridge_queued_unconfirmed':'rejected',commandId);
      if (!result.accepted) this.error.set(result.error ?? "Command rejected");
      else if (this.engine() === 'xmage' && this.state()?.engine?.submission?.status !== 'callbackObserved') this.notice.set('Response queued. Waiting for an authoritative engine update; no automatic retry.');
    } catch (e) {
      this.connected.set(false);
      if(this.engine()==='xmage')this.notice.set('Submission outcome uncertain. Synchronize; do not automatically retry.');
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }
  choose(action: string, value: string) {
    this.choices.update((c) => ({ ...c, [action]: value }));
  }
  amountReady() {
    const d=this.state()?.engine?.decision;
    if(!d?.amounts?.length)return false;
    const values=d.amounts.map((range,i)=>{
      const raw=String(this.choices()['amount:'+i]??'');
      const n=Number(raw);
      return /^-?(0|[1-9][0-9]{0,9})$/.test(raw)&&Number.isSafeInteger(n)&&n>=range.min&&n<=range.max?n:NaN;
    });
    const sum=values.reduce((a,b)=>a+b,0);
    return values.every(Number.isFinite)&&sum>=(d.totalMin??0)&&sum<=(d.totalMax??0);
  }
  offeredObject(id:string){return this.engine()==='xmage'&&this.state()?.engine?.decision?.status==='open'&&!!this.state()?.engine?.decision?.selectableObjects.includes(id);}
  selectedObject(id:string){return !!this.state()?.engine?.decision?.selectedObjects?.includes(id);}
  objectName(id:string){return this.visibleObjects().find(c=>c.id===id)?.name??this.state()?.stack.find(c=>c.id===id)?.label??this.playerName(id);}
  selectObject(id:string){const a=this.state()?.actions.find(a=>a.id==='uuid:'+id);if(a&&this.offeredObject(id))void this.dispatch(a);}
  canRemoveSelection(id:string){return this.state()?.actions.some(a=>a.id==='remove:'+id)??false;}
  removeSelection(id:string){const a=this.state()?.actions.find(a=>a.id==='remove:'+id);if(a)void this.dispatch(a);}
  hoverCard(id:string|null){this.hoverId.set(id);this.geometryDirty=true;}
  pinCard(id:string){if(!this.visibleObjects().some(c=>c.id===id&&c.visible))return;this.pinnedId.set(this.pinnedId()===id?null:id);this.geometryDirty=true;}
  @HostListener('document:keydown',['$event']) tableKey(event:KeyboardEvent){
    this.sound.unlock(event,this.visual.value());
    if(!this.inGame()||!this.visual.value().shortcuts||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
    const target=event.target instanceof Element?event.target:null;if(target?.closest('input,textarea,select,[contenteditable=true]'))return;const key=event.key.toLowerCase(),s=this.state();if(!s)return;
    if(key==='?'){event.preventDefault();this.shortcutHelp.update(v=>!v);return;}
    if(key==='g'||key==='e'){event.preventDefault();this.zoneRequest.set({owner:s.players[0].id,zone:key==='g'?'graveyard':'exile'});return;}
    if(this.engine()!=='xmage'||this.busy()||!this.connected()||s.engine?.decision?.category!=='priority'||s.engine.decision.status!=='open')return;
    if(key==='h'){event.preventDefault();this.holdPriority.update(v=>!v);return;}
    if(key===' '&&!target?.closest('button,summary,a')){const pass=s.actions.find(a=>a.id==='boolean:false');if(pass){event.preventDefault();void this.dispatch(pass);}}
  }
  @HostListener('document:keydown.escape') closeInspection(){this.shortcutHelp.set(false);this.pinnedId.set(null);this.hoverId.set(null);this.geometryDirty=true;}
  @HostListener('window:resize') resizeBoard(){this.queueRelations();}
  @HostListener('document:pointerdown',['$event']) soundGesture(event:PointerEvent){this.sound.unlock(event,this.visual.value());}
  @HostListener('document:visibilitychange') visibilityChanged(){if(document.hidden){this.feedback.cancelEffects();this.sound.stop();}}
  toggleSound(event:Event){this.visual.update({sound:!this.visual.value().sound});if(this.visual.value().sound)this.sound.unlock(event,this.visual.value());else this.sound.stop();}
  @HostListener('document:click') presentationClick(){this.geometryDirty=true;}
  ngAfterViewChecked(){
    this.feedback.flush(this.visual.value());if(!this.sound.enabled(this.visual.value()))this.sound.stop();
    if(this.pendingConnectionRead&&!this.switchingEngine()&&!this.busy()&&!this.initializing()){this.pendingConnectionRead=false;queueMicrotask(()=>{if(!this.abort.signal.aborted)void this.selectEngine('xmage');});}
    if(this.deliveryTrace.enabled){const s=this.state(),el=document.querySelector<HTMLElement>('.match-meta');if(s?.engine&&el?.dataset.sessionId===s.engine.sessionId&&el?.dataset.gameId===s.gameId&&el.textContent?.includes('Snapshot #'+s.sequence)){const key=s.engine.sessionId+'/'+s.sequence;if(key!==this.presentedTrace){this.presentedTrace=key;this.deliveryTrace.record('frontend.ui_presented',s,'dom_committed');}}}
    const stage=document.querySelector('.battlefield-stage');
    if(stage!==this.observedStage){
      this.stageObserver?.disconnect();this.observedStage=stage;
      if(stage&&typeof ResizeObserver!=='undefined'){this.stageObserver=new ResizeObserver(()=>this.queueRelations());this.stageObserver.observe(stage);}
      this.geometryDirty=true;
    }
    if(this.geometryDirty){this.geometryDirty=false;this.queueRelations();}
  }
  isAttacking(id:string){return this.state()?.combat?.some(g=>g.attackers.includes(id))??false;}
  isBlocking(id:string){return this.state()?.combat?.some(g=>g.blockers.includes(id))??false;}
  attachments(id:string){return this.state()?.cards.filter(c=>c.visible&&c.attachedTo===id)??[];}
  counterEntries(card:Card){return Object.entries(card.counters??{});}
  inspectable(id:string){return this.state()?.cards.some(card=>card.id===id&&card.visible)??false;}
  private queueRelations(){
    if(this.geometryFrame)return;
    this.geometryFrame=requestAnimationFrame(()=>{this.geometryFrame=0;this.measureRelations();});
  }
  private measureRelations(){
    const stage=this.observedStage;if(!stage){this.relations.set([]);return;}
    const bounds=stage.getBoundingClientRect(),nodes=new Map<string,Element>();
    stage.querySelectorAll('[data-object-id]').forEach(el=>nodes.set(el.getAttribute('data-object-id')!,el));
    const paths:{path:string;kind:string}[]=[];
    const connect=(from:Element|undefined|null,to:Element|undefined|null,kind:string)=>{
      if(!from||!to||paths.length>=40)return;
      const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();if(!a.width||!b.width)return;
      const x1=Math.round(a.left+a.width/2-bounds.left),y1=Math.round(a.top+a.height/2-bounds.top),x2=Math.round(b.left+b.width/2-bounds.left),y2=Math.round(b.top+b.height/2-bounds.top);
      if([x1,x2].some(x=>x<0||x>bounds.width)||[y1,y2].some(y=>y<0||y>bounds.height))return;
      paths.push({path:`M ${x1} ${y1} Q ${(x1+x2)/2+24} ${(y1+y2)/2} ${x2} ${y2}`,kind});
    };
    for(const g of this.state()?.combat??[])for(const attacker of g.attackers){
      if(g.blockers.length)for(const blocker of g.blockers)connect(nodes.get(attacker),nodes.get(blocker),'combat');
      else connect(nodes.get(attacker),nodes.get(g.defender),'combat');
    }
    for(const item of this.state()?.stack??[])for(const target of item.targets??[])connect(nodes.get(item.id),nodes.get(target),'target');
    for(const target of this.state()?.engine?.decision?.selectedObjects??[])connect(stage.querySelector('[data-line-origin]'),nodes.get(target),'selected');
    const decision=this.state()?.engine?.decision;if(decision?.category==='target'&&decision.status==='open'&&this.connected()&&this.hoverId()&&this.offeredIds().includes(this.hoverId()!))connect(stage.querySelector('[data-line-origin]'),nodes.get(this.hoverId()!),'aim');
    for(const card of this.state()?.cards??[])if(card.visible&&card.zone==='battlefield'&&card.attachedTo&&(this.attachmentLines()||this.relatedCards().includes(card.id)))connect(nodes.get(card.id),nodes.get(card.attachedTo),'attachment');
    if(JSON.stringify(paths)!==JSON.stringify(this.relations()))this.relations.set(paths);
    const size={width:Math.max(1,Math.round(bounds.width)),height:Math.max(1,Math.round(bounds.height))};if(JSON.stringify(size)!==JSON.stringify(this.relationSize()))this.relationSize.set(size);
  }
  async synchronize() {
    if(this.connectionFault()==='account'){this.navigate('Multiplayer');this.notice.set('Sign in to the private server with the same account. Local desktop pairing remains separate.');return;}
    if(window.mtgoDesktop&&['authentication','pairing'].includes(this.connectionFault()??'')){await window.mtgoDesktop.repairSession();return;}
    if(this.engine()==='xmage'&&!this.state()){await this.selectEngine('xmage');return;}
    try {
      const fresh=await this.request<Snapshot>(this.enginePath("/state"));
      this.apply(fresh);
      this.connected.set(this.engine()!=='xmage'||fresh.connection==='connected');
      this.connectionFault.set(null);this.error.set('');this.openEvents();
      this.notice.set("Full snapshot synchronized.");
    } catch (e) {
      this.fail(e);
    }
  }
  async loadLibrary(){
    const library=await this.request<DeckLibrary>('/decks');this.library.set(library.decks);
    if(!library.decks.some(d=>d.id===this.selectedDeck()))this.selectedDeck.set(library.activeId??library.decks[0]?.id??'');
    if(this.selectedDeck())await this.selectSavedDeck(this.selectedDeck());
  }
  async selectSavedDeck(id:string){this.selectedDeck.set(id);const details=await this.request<DeckDetails>('/decks/'+id);this.deckDetails.set(details);if(this.match()?.formats.includes(details.deck.format))this.matchFormat.set(details.deck.format);}
  async refreshMatch(){
    if(this.engine()!=='xmage'||!this.match()?.enabled||this.matchPolling)return;this.matchPolling=true;
    const contextEpoch=this.connectionEpoch;
    try{const info=await this.request<MatchInfo>('/xmage/match'),previous=this.match();if(contextEpoch!==this.connectionEpoch)return;if(info.sessionId!==previous?.sessionId){
      this.connected.set(false);this.matchAvailable.set(false);
      if(info.recovery&&info.recovery.fromSessionId===previous?.sessionId&&(info.tableId===previous?.tableId||(info.format==='Limited'&&info.eventId&&info.eventId===previous?.eventId))){
        if(info.recovery.stage==='restored'){await this.selectEngine('xmage');this.notice.set(info.recovery.hadUncertainSubmission?'Session restored. An earlier submission had an uncertain outcome; only the current engine decision is available.':'Session restored. Current engine state and decisions are ready.');}
        else this.notice.set(info.recovery.error??'Restoring the original match. Earlier controls are disabled.');
      }else this.notice.set('Engine bridge changed. Select XMage again to bind the new session.');return;
    }if(info.revision>=previous!.revision){if(info.sideboardDecisionId&&info.sideboardDecisionId!==previous?.sideboardDecisionId)this.sideboardMain.set(Object.fromEntries(info.sideboard.map(r=>[r.id,r.main])));this.match.set(info);}this.matchAvailable.set(!['disconnected','unknown','restoring','recoveryFailed'].includes(info.status));
      if(!this.events&&['starting','playing','sideboarding'].includes(info.status))this.openEvents();}
    catch(e){if(contextEpoch===this.connectionEpoch){this.connected.set(false);this.matchAvailable.set(false);this.fail(e);}}finally{this.matchPolling=false;}
  }
  async recoverSession(){
    const s=this.state(),m=this.match(),e=s?.engine;if(!s||!e?.decision||!m?.canRecover||this.matchBusy()||this.recovering())return;
    this.matchBusy.set(true);this.error.set('');
    try{const result=await this.request<{accepted:boolean;error:string|null}>('/xmage/recover',{id:crypto.randomUUID(),protocolVersion:1,sessionId:e.sessionId,gameId:s.gameId,playerId:e.playerId,decisionId:e.decision.id,expectedSequence:s.sequence});
      if(!result.accepted){this.error.set(result.error??'Recovery unavailable; synchronize first.');await this.refreshMatch();return;}
      this.recovering.set(true);this.connected.set(false);this.matchAvailable.set(false);this.notice.set('Recovering the session. An unfinished cast may be cancelled by the engine. No earlier action will be replayed.');
    }catch(e){this.connected.set(false);this.notice.set('Recovery request outcome uncertain. Refresh match status; do not retry automatically.');this.fail(e);}finally{this.matchBusy.set(false);}
  }
  async controlMatch(operation:'start'|'concede'|'terminate'){
    const m=this.match(),deck=this.library().find(d=>d.id===this.selectedDeck());if(!m||this.matchBusy()||(operation==='start'&&!deck))return;
    if(operation!=='start'&&!this.concedeConfirmed())return;
    this.matchBusy.set(true);this.error.set('');
    const id=crypto.randomUUID(),previous=this.state();
    try{
      const response=await this.request<{accepted:boolean;error:string|null;status:MatchInfo|null}>('/xmage/match',{
        id,protocolVersion:1,sessionId:m.sessionId,expectedRevision:m.revision,operation,playerCount:this.matchFormat()==='Commander'?this.matchPlayerCount():2,
        deckId:operation==='start'?deck!.id:null,deckRevision:operation==='start'?deck!.revision:null,opponent:this.matchOpponent(),format:this.matchFormat(),
        tableId:operation==='start'?null:m.tableId,gameId:operation==='start'?null:this.state()?.gameId??null,playerId:operation==='start'?null:this.state()?.engine?.playerId??null
      });
      if(!response.accepted){this.error.set(response.error??'Match command rejected');await this.refreshMatch();return;}
      if(response.status&&response.status.revision>=(this.match()?.revision??-1))this.match.set(response.status);
      this.concedeConfirmed.set(false);if(operation==='start'){
        if(previous?.engine)this.retiredEngineGames.add(previous.engine.sessionId+'/'+previous.gameId);
        // A native callback may arrive before the queued HTTP acknowledgment. Keep that new game.
        if(this.state()?.engine?.match?.startCommandId!==id){this.state.set(null);this.closeInspection();}
      }
      this.notice.set('Match request queued. Waiting for XMage; no automatic replay.');
      if(operation==='start'&&!this.events)this.openEvents();
    }catch(e){this.connected.set(false);this.notice.set('Match request outcome uncertain. Refresh status; do not retry automatically.');this.fail(e);}
    finally{this.matchBusy.set(false);}
  }
  sideboardValue(id:string,value:number){this.sideboardMain.update(v=>({...v,[id]:value}));}
  sideboardTotals(){const rows=this.match()?.sideboard??[];const main=rows.reduce((n,r)=>n+(this.sideboardMain()[r.id]??r.main),0);return {main,side:rows.reduce((n,r)=>n+r.main+r.side,0)-main};}
  async confirmMatchSideboard(){
    const m=this.match();if(!m?.sideboardDecisionId||!m.viewerPlayerId||!m.tableId||this.matchBusy()||!this.sideboardReady())return;this.matchBusy.set(true);
    try{const result=await this.request<{accepted:boolean;error:string|null;status:MatchInfo|null}>('/xmage/sideboard',{id:crypto.randomUUID(),protocolVersion:1,sessionId:m.sessionId,tableId:m.tableId,playerId:m.viewerPlayerId,decisionId:m.sideboardDecisionId,expectedRevision:m.revision,choices:m.sideboard.map(r=>r.id+':'+this.sideboardMain()[r.id])});
      if(result.status&&result.status.sessionId===this.match()?.sessionId&&result.status.revision>=(this.match()?.revision??0))this.match.set(result.status);if(!result.accepted)this.error.set(result.error??'Sideboard rejected');else this.notice.set('Sideboard submitted. Waiting for the engine; no automatic retry.');}
    catch(e){this.matchAvailable.set(false);this.notice.set('Sideboard submission outcome uncertain. Refresh status before acting.');this.fail(e);}finally{this.matchBusy.set(false);}
  }
  sideboardReady(){return this.match()?.sideboard.every(r=>{const n=this.sideboardMain()[r.id];return n!==undefined&&Number.isInteger(n)&&n>=0&&n<=r.main+r.side;})??false;}
  async importLibraryDeck(){
    if(this.matchBusy())return;this.matchBusy.set(true);
    try{const deck=await this.request<LibraryDeck>('/decks/import',{name:this.libraryName(),text:this.libraryText(),format:this.matchFormat()});this.selectedDeck.set(deck.id);await this.loadLibrary();this.notice.set('Saved a new library deck. Existing decks were preserved.');}
    catch(e){this.fail(e);}finally{this.matchBusy.set(false);}
  }
  async saveDraftToLibrary(){
    if(this.matchBusy())return;this.matchBusy.set(true);
    try{const deck=await this.request<LibraryDeck>('/decks/from-draft',this.deck());this.selectedDeck.set(deck.id);await this.loadLibrary();this.notice.set('Saved a library copy. Original editor draft was preserved.');}
    catch(e){this.fail(e);}finally{this.matchBusy.set(false);}
  }
  add(card: CollectionCard) {
    const deck = this.deck();
    const owned = deck.entries
      .filter((e) => e.cardId === card.id)
      .reduce((s, e) => s + e.quantity, 0);
    if (owned >= card.quantity) {
      this.error.set("All owned copies are already in this draft.");
      return;
    }
    const existing = deck.entries.find(
      (e) => e.cardId === card.id && !e.sideboard,
    );
    this.deck.set({
      ...deck,
      entries: existing
        ? deck.entries.map((e) =>
            e === existing ? { ...e, quantity: e.quantity + 1 } : e,
          )
        : [...deck.entries, { cardId: card.id, quantity: 1, sideboard: false }],
    });
  }
  remove(index: number) {
    this.deck.update((d) => ({
      ...d,
      entries: d.entries.flatMap((e, i) =>
        i !== index
          ? [e]
          : e.quantity > 1
            ? [{ ...e, quantity: e.quantity - 1 }]
            : [],
      ),
    }));
  }
  sideboard(index: number) {
    this.deck.update((d) => ({
      ...d,
      entries: d.entries.reduce<Deck["entries"]>((entries, e, i) => {
        const moved = i === index ? { ...e, sideboard: !e.sideboard } : e;
        const existing = entries.find(
          (v) => v.cardId === moved.cardId && v.sideboard === moved.sideboard,
        );
        if (existing) existing.quantity += moved.quantity;
        else entries.push({ ...moved });
        return entries;
      }, []),
    }));
  }
  renameDeck(name: string) {
    this.deck.update((d) => ({ ...d, name }));
  }
  importText() {
    try {
      const deck = parseDeck(this.deckText(), this.cards(), this.deck().name);
      this.deck.set(deck);
      this.error.set("");
      this.notice.set("Deck imported into the editor. Save to keep it.");
    } catch (e) {
      this.fail(e);
    }
  }
  exportText() {
    try {
      this.deckText.set(exportDeck(this.deck(), this.cards()));
      this.notice.set("Deck text is ready below.");
    } catch (e) {
      this.fail(e);
    }
  }
  downloadDeck() {
    try {
      const url = URL.createObjectURL(
        new Blob([exportDeck(this.deck(), this.cards())], {
          type: "text/plain",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = this.deck().name.replace(/[^a-z0-9_-]/gi, "_") + ".txt";
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      this.fail(e);
    }
  }
  async save() {
    if (this.saving()) return;
    this.saving.set(true);
    const draft = this.deck();
    try {
      const saved = await this.request<Deck>("/deck", draft);
      this.savedDeck.set(JSON.stringify(saved));
      this.error.set("");
      this.notice.set("Deck saved locally. Available after service restart.");
    } catch (e) {
      this.fail(e);
    } finally {
      this.saving.set(false);
    }
  }
  cardName(id: string) {
    return this.cards().find((c) => c.id === id)?.name ?? id;
  }
  playerName(id:string|null){
    if(id==='null')return 'not assigned';
    if(id===this.state()?.players[0]?.id)return 'You';
    return this.state()?.players.find(p=>p.id===id)?.name??id??'none';
  }
  changeTheme() {
    this.theme.update((t) => (t === "dark" ? "light" : "dark"));
    localStorage.setItem("mtgo-theme", this.theme());
    this.applyTheme();
  }
  applyTheme() {
    document.documentElement.dataset["theme"] = this.theme();
  }
  setScale(value: string) {
    this.scale.set(Number(value));
    this.visual.update({boardSize:Number(value)});
    localStorage.setItem("mtgo-scale", value);
  }
  fail(e: unknown) {
    if(e instanceof RetiredPlayerContext)return;
    if (!this.abort.signal.aborted){
      if(e instanceof LocalServiceError){this.connectionFault.set(e.fault);this.connected.set(false);this.matchAvailable.set(false);}
      this.error.set(
        e instanceof Error ? e.message : "Unexpected application error",
      );
    }
  }
  clock(seconds: number) {
    return (
      Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
    );
  }
}
