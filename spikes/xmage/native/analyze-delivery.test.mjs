import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeDelivery} from './analyze-delivery.mjs';
const latest={gameId:'game',engine:{playerId:'viewer'}},stats=[{enabled:true,errors:0,omitted:0},{enabled:true,errors:0,omitted:0}];
const stages=['engine.query_prepared','engine.query_created','server.query_dispatched','native.callback_constructed','native.callback_id_assigned','native.queue_inserted','native.queue_removed','native.remoting_handoff','native.sdk_received','native.sdk_dispatch','bridge.callback_arrived'];
const row=stage=>({at:'2026-12-04T23:00:00Z',monotonicNs:100,gameId:'game',playerId:'viewer',queryId:'query',sessionRef:'safe-reference',method:'GAME_PLAY_MANA',callbackId:42,stage});
function input(until=stages.length){const all=stages.slice(0,until).map(row);return {latest,stats,server:[...all.filter(r=>!r.stage.startsWith('native.sdk')&&!r.stage.startsWith('bridge.')),row('engine.wait_open')],client:all.filter(r=>r.stage.startsWith('native.sdk')||r.stage.startsWith('bridge.'))};}
test('localizes observed engine, queue, remoting, SDK and bridge gaps without executing a command',()=>{
  const expectations=['engine_wait_open_without_query_event','query_created_without_server_dispatch','server_dispatch_without_callback_construction','callback_constructed_without_session_queue_assignment','callback_assigned_without_queue_insertion','callback_waiting_in_native_queue','queue_removed_without_remoting_handoff','remoting_handoff_without_sdk_reception','sdk_reception_without_client_dispatch','sdk_dispatch_without_bridge_entry','bridge_entry_without_decision_normalization'];
  for(let i=1;i<=stages.length;i++){const result=analyzeDelivery(input(i));assert.equal(result.classification,expectations[i-1]);assert.equal(result.automaticCommands,0);}
});
test('identifies important drop, session invalidation, lock retention and abandoned SDK batch',()=>{
  for(const [stage,expected]of [['native.queue_dropped','native_queue_drop_observed'],['native.session_invalidated','native_session_send_failure'],['native.sdk_batch_abandoned','sdk_drained_batch_abandoned_after_client_exception']]){const sample=input();sample.client.push(row(stage));assert.equal(analyzeDelivery(sample).classification,expected);}
  const contended=input(7);contended.server.push(row('native.lock_contended'));assert.equal(analyzeDelivery(contended).classification,'callback_retained_after_lock_contention');
});
test('refuses conclusions with diagnostic omissions, no actual human query or foreign player evidence',()=>{
  const sample=input();sample.stats=[{enabled:true,errors:0,omitted:1},stats[1]];assert.equal(analyzeDelivery(sample).classification,'native_evidence_incomplete');
  sample.stats=stats;sample.latest={gameId:'game',engine:{playerId:'opponent'}};assert.equal(analyzeDelivery(sample).classification,'native_evidence_incomplete');
});
test('separates authoritative continuation from a pending player wait',()=>{
  const sample=input();sample.server.push({...row('engine.wait_woke'),monotonicNs:101});assert.equal(analyzeDelivery(sample).classification,'engine_response_continued');
});
