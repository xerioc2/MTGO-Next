import {readFileSync,writeFileSync,mkdirSync,existsSync,openSync,closeSync,fstatSync,readSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {execFileSync} from 'node:child_process';
import {analyzeDelivery} from './native/analyze-delivery.mjs';
const tail=path=>{if(!existsSync(path))return [];const fd=openSync(path,'r');try{const size=fstatSync(fd).size,n=Math.min(size,2*1024*1024),buffer=Buffer.alloc(n);readSync(fd,buffer,0,n,size-n);const lines=buffer.toString('utf8').split(/\r?\n/);if(size>n)lines.shift();return lines.filter(Boolean).flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}});}finally{closeSync(fd);}};

/** Read-only evidence collector; it never clicks, pays, passes, recovers or retries a command. */
export async function captureStall({root,traceRoot,page,latest,reason}){
 const directory=resolve(root,'stall-'+Date.now());if(!directory.startsWith(resolve('.local')+sep))throw Error('Stall evidence must remain local');mkdirSync(directory,{recursive:true});
 let apiStatus=null;try{apiStatus=(await fetch('http://127.0.0.1:5274/api/xmage/state',{signal:AbortSignal.timeout(3000)})).status;}catch{}
 const engine=latest?.engine,decision=engine?.decision;
 const streams=Object.fromEntries(['bridge','api','engine','bridge_runtime','native_server','native_client'].map(role=>[role,tail(join(traceRoot,role+'.ndjson')).slice(-4096)]));
 let frontend={rows:[],omitted:0},presentation=null;
 try{frontend=await page.evaluate(()=>window.__mtgoDecisionTrace?.()??{rows:[],omitted:0});presentation=await page.locator('.match-meta').evaluate(el=>({sessionId:el.dataset.sessionId,gameId:el.dataset.gameId,sequence:Number(el.textContent?.match(/Snapshot #(\d+)/)?.[1]),enabledButtons:document.querySelectorAll('button[data-action-id]:not(:disabled)').length}));}catch{}
 frontend.rows=[...tail(join(root,'frontend-trace.ndjson')),...frontend.rows].slice(-2048);
 try{execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File','scripts/Capture-M27Stall.ps1','-OutputDirectory',directory],{stdio:'pipe',timeout:15000,windowsHide:true});}catch{}
 let nativeHumanWaits=0,nativeManaWaits=0;try{const native=JSON.parse(readFileSync(join(directory,'native-threads.json'),'utf8'));for(const process of native.processes??[])if(process.role==='engine'){nativeHumanWaits+=process.waitingHumanResponse??0;nativeManaWaits+=process.waitingMana??0;}}catch{}
 const relevant=streams.bridge.filter(e=>e.sessionId===engine?.sessionId&&e.gameId===latest?.gameId),lastSend=relevant.findLast(e=>e.stage==='native.send_started'&&e.commandId===engine?.submission?.commandId),after=lastSend?relevant.filter(e=>Date.parse(e.at)>=Date.parse(lastSend.at)):relevant;
 const previous=relevant.findLast(e=>e.stage==='bridge.decision_normalized'&&e.decisionId===engine?.submission?.decisionId);
 const prompt=after.findLast(e=>e.stage==='bridge.decision_normalized'&&e.decisionId!==engine?.submission?.decisionId),callback=after.findLast(e=>e.stage==='native.callback_entered'&&e.nativeCallbackId>(previous?.nativeCallbackId??-1)&&['game_play_mana','game_select','game_target','game_choose_ability','game_choose_choice','game_get_amount','game_get_multi_amount','game_ask'].includes(e.status));
 let classification='unresolved_before_bridge_boundary';
 if(apiStatus!==200)classification='application_or_bridge_unavailable';
 else if(after.some(e=>e.stage==='test.prompt_dropped'))classification='controlled_drop_before_normalization';
 else if(after.some(e=>e.stage==='test.prompt_held')&&!prompt)classification='controlled_delay_before_normalization';
 else if(prompt&&!streams.api.some(e=>e.decisionId===prompt.decisionId))classification='bridge_to_api_delivery_gap';
 else if(prompt&&!frontend.rows.some(e=>e.decisionId===prompt.decisionId&&e.stage==='frontend.sse_received'))classification='api_to_browser_delivery_gap';
 else if(prompt&&!frontend.rows.some(e=>e.decisionId===prompt.decisionId&&e.stage==='frontend.ui_presented'))classification='frontend_presentation_gap';
 else if(callback&&!prompt)classification='callback_received_without_fresh_normalization';
 else if(lastSend&&!callback&&!prompt&&decision?.status==='unknown'&&nativeHumanWaits>0)classification='native_human_wait_without_fresh_viewer_callback';
 else if(decision?.status==='open'&&presentation?.enabledButtons)classification='engine_waiting_for_explicit_player_input';
 const stats=['server','client'].map(role=>{try{return JSON.parse(readFileSync(join(traceRoot,'native_'+role+'.ndjson.stats.json'),'utf8'));}catch{return null;}});
 const nativeDelivery=analyzeDelivery({server:streams.native_server,client:streams.native_client,bridge:streams.bridge,api:streams.api,frontend:frontend.rows,latest,stats});
 if(apiStatus===200&&latest?.connection==='connected'&&!classification.startsWith('controlled_')&&nativeDelivery.classification!=='native_evidence_incomplete')classification=nativeDelivery.classification;
 writeFileSync(join(directory,'native-delivery.json'),JSON.stringify(nativeDelivery,null,2));writeFileSync(join(directory,'native-stats.json'),JSON.stringify(stats,null,2));
 const record={at:new Date().toISOString(),reason,classification,apiStatus,sessionId:engine?.sessionId,gameId:latest?.gameId,playerId:engine?.playerId,decisionId:decision?.id,revision:latest?.sequence,decisionStatus:decision?.status,submission:engine?.submission,actions:latest?.actions?.length,presentation,nativeHumanWaits,nativeManaWaits,enginePromptCreationTimestampAvailable:nativeDelivery.creationObserved,nativeQueryId:nativeDelivery.queryId,nativeQueryCreatedAt:nativeDelivery.timeline.find(r=>r.stage==='engine.query_created')?.at??null,engineAcknowledgment:'unconfirmed; native RPC return is not a rules acknowledgment',automaticCommands:0};
 writeFileSync(join(directory,'classification.json'),JSON.stringify(record,null,2));for(const [role,rows]of Object.entries(streams))writeFileSync(join(directory,role+'-tail.json'),JSON.stringify(rows,null,2));writeFileSync(join(directory,'frontend.json'),JSON.stringify(frontend,null,2));
 await page.screenshot({path:join(directory,'failure.png'),fullPage:true}).catch(()=>{});
 return {directory,classification};
}
