export interface Card {
  id: string;
  name: string | null;
  owner: string;
  controller: string;
  zone: string;
  visible: boolean;
  tapped: boolean;
  power?: string | null;
  toughness?: string | null;
  damage?: number;
  attachedTo?: string | null;
  counters?: Record<string,number> | null;
  manaCost?: string | null;
  typeLine?: string | null;
  rules?: string[] | null;
  types?: string[] | null;
  printingId?:string|null;
  colors?:string[]|null;
  loyalty?:string|null;
  defense?:string|null;
  token?:boolean;
  transformed?:boolean;
  flipped?:boolean;
  phasedOut?:boolean;
  nativeParentId?:string|null;
  attachments?:string[]|null;
  zoneId?:string|null;
}
export interface Action {
  id: string;
  label: string;
  kind: string;
  choices: { id: string; label: string }[];
  minChoices: number;
  maxChoices: number;
}
export interface Snapshot {
  engine?: EngineContext | null;
  gameId: string;
  sequence: number;
  scenario: string;
  turn: number;
  phase: string;
  activePlayer: string;
  priorityPlayer: string | null;
  connection: string;
  players: { id: string; name: string; life: number; clockSeconds: number;seat?:number;active?:boolean;hasPriority?:boolean;eliminated?:boolean;human?:boolean;designations?:string[] }[];
  seatOrder?:string[];
  cards: Card[];
  zones: { owner: string; name: string; count: number;id?:string|null;label?:string|null;topCardId?:string|null;orderKnown?:boolean }[];
  stack: StackItem[];
  combat?: { attackers: string[]; blockers: string[]; defender: string; blocked: boolean }[] | null;
  actions: Action[];
  log: string[];
  history?:GameHistoryEntry[]|null;
  historyOmitted?:number;
}
export interface StackItem {id:string;label:string;controller?:string;kind:string;targets?:string[];source?:Card|null;rules?:string[]|null;}
export interface GameHistoryEntry {sequence:number;gameId:string;text:string;kind:string;turn?:number|null;phase?:string|null;playerId?:string|null;occurredAt?:string|null;objectIds?:string[]|null;}
export interface EngineContext {
  triggerOrdering?:{resetPending:boolean;preferences:{label:string;position:string}[]};
  requests?:EngineRequest[];
  notice?: string | null;
  match?: MatchInfo | null;
  protocolVersion: number;
  sessionId: string;
  playerId: string;
  decision: { id: string; category: string; status: string; revision: number; minSelections: number; maxSelections: number; optional: boolean; choices: {id:string;label:string}[]; selectableObjects: string[]; selectedObjects?: string[]; candidates?:Card[]; groups?:{id:string;label:string;cards:Card[]}[]; amounts?: {label:string;min:number;max:number}[]; totalMin?:number; totalMax?:number;nativeMethod?:string;detail?:string;choicePage?:{total:number;offset:number;pageSize:number;query:string} } | null;
  submission: { commandId: string; decisionId: string; status: string; engineAcceptance: string; observedRevision?: number | null } | null;
}
export interface EngineRequest {id:string;revision:number;kind:string;title:string;message:string;status:string;choices:{id:string;label:string}[];}
export interface MatchInfo {
 enabled:boolean;sessionId:string;revision:number;status:string;formats:string[];opponents:string[];tableId:string|null;
 gameNumber:number;gameIds:string[];result:string|null;lastGameResult:string|null;deckId:string|null;deckRevision:number;error:string|null;
 scores:{playerId:string;name:string;wins:number}[];games:{gameId:string;result:string}[];
 sideboard:{id:string;name:string;set:string;number:string;main:number;side:number}[];startCommandId?:string|null;controlPending?:boolean;
 recovery?:{stage:string;fromSessionId:string|null;hadUncertainSubmission:boolean;error:string|null}|null;
 viewerPlayerId?:string|null;sideboardDecisionId?:string|null;
 canRecover?:boolean;
 format?:string;
 playerCount?:number;gameType?:string;eventId?:string;
}
export interface LibraryDeck { id:string;name:string;format:string;description:string;favorite:boolean;entries:{cardId:string;quantity:number;sideboard:boolean;role?:string|null}[];revision:number;updatedAt:string; }
export interface DeckLibrary {decks:LibraryDeck[];activeId:string|null;}
export interface DeckDetails {deck:LibraryDeck;cards:{cardId:string;name:string;setCode:string;collectorNumber:string;quantity:number;sideboard:boolean;role?:string|null}[];}
export function decisionContext(state: Snapshot) {
  const e = state.engine;
  if (!e || e.protocolVersion !== 1 || !e.decision || e.decision.status !== 'open' || e.decision.revision !== state.sequence || e.playerId !== state.players[0]?.id) throw Error('No current authorized engine decision. Synchronize.');
  return { protocolVersion: e.protocolVersion, sessionId: e.sessionId, playerId: e.playerId, decisionId: e.decision.id };
}
export interface CollectionCard {
  id: string;
  name: string;
  type: string;
  color: string;
  quantity: number;
}
export interface Deck {
  name: string;
  entries: { cardId: string; quantity: number; sideboard: boolean }[];
}
export function acceptSnapshot(
  current: Snapshot | null,
  next: Snapshot,
): boolean {
  return (
    !current ||
    (!!next.engine && next.engine.sessionId !== current.engine?.sessionId) ||
    current.gameId !== next.gameId ||
    next.sequence > current.sequence
  );
}
