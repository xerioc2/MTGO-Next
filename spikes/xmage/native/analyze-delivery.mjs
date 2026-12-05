// Pure metadata analysis. No network, engine decisions or command execution.
const dialogs=new Set(['GAME_SELECT','GAME_PLAY_MANA','GAME_ASK','GAME_TARGET','GAME_CHOOSE_ABILITY','GAME_CHOOSE_CHOICE','GAME_GET_AMOUNT','GAME_GET_MULTI_AMOUNT']);
export function analyzeDelivery({server=[],client=[],bridge=[],api=[],frontend=[],latest,stats=[]}){
  const game=latest?.gameId,player=latest?.engine?.playerId;
  const prepared=server.findLast(r=>r.stage==='engine.query_prepared'&&r.gameId===game&&r.playerId===player);
  const result={classification:'native_evidence_incomplete',automaticCommands:0,gameId:game,playerId:player,queryId:prepared?.queryId??null,creationObserved:false,timeline:[],diagnosticIntegrity:stats.length===2&&stats.every(s=>s?.enabled&&s.errors===0&&s.omitted===0)};
  if(!prepared)return result;
  const query=server.filter(r=>r.queryId===prepared.queryId),opened=query.findLast(r=>r.stage==='engine.wait_open'),woke=query.findLast(r=>r.stage==='engine.wait_woke');
  result.creationObserved=query.some(r=>r.stage==='engine.query_created');
  result.waitOpen=!!opened&&(!woke||BigInt(opened.monotonicNs)>BigInt(woke.monotonicNs));
  const assigned=query.findLast(r=>r.stage==='native.callback_id_assigned'&&dialogs.has(r.method));
  const constructed=query.findLast(r=>r.stage==='native.callback_constructed'&&dialogs.has(r.method));
  const callback=assigned??constructed;result.callbackId=assigned?.callbackId??null;result.method=callback?.method??null;result.sessionRef=assigned?.sessionRef??null;
  const same=r=>r.sessionRef===assigned?.sessionRef&&r.callbackId===assigned?.callbackId&&r.method===assigned?.method;
  const transport=assigned?[...server.filter(r=>same(r)&&r.stage.startsWith('native.')),...client.filter(same)]:[];
  const normalized=assigned?bridge.findLast(r=>r.stage==='bridge.decision_normalized'&&r.gameId===game&&r.nativeCallbackId===assigned.callbackId):null;
  const downstream=normalized?[...bridge.filter(r=>r.decisionId===normalized.decisionId),...api.filter(r=>r.decisionId===normalized.decisionId),...frontend.filter(r=>r.decisionId===normalized.decisionId)]:[];
  result.timeline=[...query,...transport,...downstream].filter((r,i,a)=>a.indexOf(r)===i).toSorted((a,b)=>Date.parse(a.at)-Date.parse(b.at)).map(({at,monotonicNs,monotonicTicks,stage,status,method,callbackId,sessionRef,queryId,revision,decisionId,commandId,batchId})=>({at,monotonicNs,monotonicTicks,stage,status,method,callbackId,sessionRef,queryId,revision,decisionId,commandId,batchId}));
  const has=stage=>transport.some(r=>r.stage===stage),queryHas=stage=>query.some(r=>r.stage===stage);
  if(!result.diagnosticIntegrity)return result;
  if(!result.waitOpen){result.classification='engine_response_continued';return result;}
  if(!result.creationObserved)result.classification='engine_wait_open_without_query_event';
  else if(!queryHas('server.query_dispatched'))result.classification='query_created_without_server_dispatch';
  else if(!constructed)result.classification='server_dispatch_without_callback_construction';
  else if(!assigned)result.classification='callback_constructed_without_session_queue_assignment';
  else if(has('native.queue_dropped'))result.classification='native_queue_drop_observed';
  else if(has('native.session_invalidated')||has('native.callback_discarded'))result.classification='native_session_send_failure';
  else if(!has('native.queue_inserted'))result.classification='callback_assigned_without_queue_insertion';
  else if(!has('native.queue_removed'))result.classification='callback_waiting_in_native_queue';
  else if(!has('native.remoting_handoff'))result.classification=has('native.lock_contended')?'callback_retained_after_lock_contention':'queue_removed_without_remoting_handoff';
  else if(!has('native.sdk_received'))result.classification='remoting_handoff_without_sdk_reception';
  else if(has('native.sdk_batch_abandoned'))result.classification='sdk_drained_batch_abandoned_after_client_exception';
  else if(!has('native.sdk_dispatch'))result.classification='sdk_reception_without_client_dispatch';
  else if(!has('bridge.callback_arrived'))result.classification='sdk_dispatch_without_bridge_entry';
  else if(!normalized)result.classification='bridge_entry_without_decision_normalization';
  else if(!api.some(r=>r.decisionId===normalized.decisionId))result.classification='bridge_to_api_delivery_gap';
  else if(!frontend.some(r=>r.stage==='frontend.sse_received'&&r.decisionId===normalized.decisionId))result.classification='api_to_browser_delivery_gap';
  else if(!frontend.some(r=>r.stage==='frontend.ui_presented'&&r.decisionId===normalized.decisionId))result.classification='frontend_presentation_gap';
  else result.classification='engine_waiting_for_explicit_player_input';
  return result;
}
