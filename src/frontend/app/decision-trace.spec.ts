import {afterEach,describe,expect,it} from 'vitest';
import {ClientDecisionTrace} from './decision-trace';
import {Snapshot} from './models';
let trace:ClientDecisionTrace|undefined;
afterEach(()=>{trace?.close();localStorage.removeItem('mtgo-decision-trace');});
const state={gameId:'game',sequence:12,engine:{sessionId:'public-session',playerId:'viewer',decision:{id:'decision'}},cards:[{name:'PRIVATE_CARD_SENTINEL'}],scenario:'PRIVATE_PROMPT_SENTINEL'} as unknown as Snapshot;
describe('optional decision journal',()=>{
 it('is disabled unless the diagnostic setting is explicit',()=>{localStorage.removeItem('mtgo-decision-trace');trace=new ClientDecisionTrace();trace.record('frontend.snapshot_applied',state,'current');expect(window.__mtgoDecisionTrace).toBeUndefined();});
 it('bounds retention and records metadata without cards, prompt text or choices',()=>{localStorage.setItem('mtgo-decision-trace','1');trace=new ClientDecisionTrace();for(let i=0;i<3000;i++)trace.record('frontend.snapshot_applied',{...state,sequence:i},'current');const result=window.__mtgoDecisionTrace!();expect(result.rows).toHaveLength(2048);expect(result.omitted).toBe(952);expect(result.rows.at(-1)?.revision).toBe(2999);expect(JSON.stringify(result)).not.toContain('PRIVATE_');expect(window.__mtgoDecisionTrace!().rows).toHaveLength(0);});
});
