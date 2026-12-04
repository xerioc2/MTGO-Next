import { Snapshot } from './models';

export interface DecisionTraceRow { at:string; monotonicMs:number; stage:string; sessionId:string|null;gameId:string;playerId:string|null;decisionId:string|null;revision:number;commandId:string|null;status:string; }
declare global { interface Window { __mtgoDecisionTrace?:()=>{rows:DecisionTraceRow[];omitted:number;capacity:number}; } }

/** Diagnostic opt-in only. Records identifiers and status, never card data, prompts or choices. */
export class ClientDecisionTrace {
  readonly enabled=localStorage.getItem('mtgo-decision-trace')==='1';
  private rows:DecisionTraceRow[]=[];private omitted=0;
  private readonly drain=()=>{const result={rows:this.rows,omitted:this.omitted,capacity:2048};this.rows=[];this.omitted=0;return result;};
  constructor(){if(this.enabled)window.__mtgoDecisionTrace=this.drain;}
  record(stage:string,s:Snapshot,status:string,commandId:string|null=null){
    if(!this.enabled||!s.engine)return;
    if(this.rows.length===2048){this.rows.shift();this.omitted++;}
    this.rows.push({at:new Date().toISOString(),monotonicMs:performance.now(),stage,sessionId:s.engine.sessionId,gameId:s.gameId,playerId:s.engine.playerId,decisionId:s.engine.decision?.id??null,revision:s.sequence,commandId,status});
  }
  close(){if(window.__mtgoDecisionTrace===this.drain)delete window.__mtgoDecisionTrace;this.rows=[];}
}
