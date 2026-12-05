// Repeated real-engine matches through the built Angular UI. Test strategy never manufactures an action.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,appendFileSync,readFileSync,existsSync,statSync,renameSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {captureStall} from './m27-watchdog.mjs';
import {activateOfferedAction} from './ui-activation.mjs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const option=(name,fallback)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=')??fallback;
const duration=Number(option('seconds','7200')),minimumGames=Number(option('games','20')),pause=Number(option('delay','1000'));
const kinds=option('decks','red').split(','),opponent=option('opponent','computer');
const label=option('label','m26');assert.ok(['m26','m27','m271'].includes(label));const diagnostic=label!=='m26',churn=option('churn',diagnostic?'false':'true')==='true',traceRoot=resolve(option('trace-root','.local/xmage-evidence/m27-trace'));
assert.ok(traceRoot.startsWith(resolve('.local')+sep),'Trace metadata remains in workspace .local');
const root=join('.local/xmage-evidence/'+label+'-soak',new Date().toISOString().replace(/[:.]/g,'-'));mkdirSync(root,{recursive:true});
writeFileSync('.local/xmage-evidence/'+label+'-soak-current.json',JSON.stringify({directory:root,duration,minimumGames,pause,kinds,churn,traceRoot}));
const api='http://127.0.0.1:5274/api',browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1600,height:1050}});
const summary={started:new Date().toISOString(),durationTargetSeconds:duration,minimumGames,delayMs:pause,decks:kinds,opponent,games:0,matches:[],acceptedDecisions:0,definiteRejections:0,metrics:0,pageErrors:[],unsupported:[],maxBattlefield:0,maximumLog:0,refreshes:0,offlineRecoveries:0,automaticGameplayReplays:0};
summary.environment={browser:browser.version(),node:process.version,platform:process.platform};
let failed,latest,metricsBusy=false,stopping=false,metricTimer,seqPosts=0,expectedSession,measurementStarted=!diagnostic;let started=Date.now();const delay=ms=>new Promise(r=>setTimeout(r,ms));
Object.assign(summary,{label,churn,configuration:{duration,minimumGames,pause,kinds,opponent,nativeShuffleSeed:null,seedAvailability:'No verified native seed contract; normal upstream shuffling',traceRoot,inputMethod:diagnostic?'atomic_dom_activation':'pointer'},failures:0,waitingForDecisionMs:0,transportErrors:0,reconnects:0,revisionGaps:0,watchdog:null,deferredActivations:0,waitingForControlsMs:0});
const get=async path=>{const r=await fetch(api+path,{signal:AbortSignal.timeout(7000)});return r.ok?r.json():null;};
const append=(name,value)=>appendFileSync(join(root,name+'.ndjson'),JSON.stringify(value)+'\n');
function appendTrace(row){const p=join(root,'frontend-trace.ndjson');if(existsSync(p)&&statSync(p).size>=8*1024*1024)for(let i=3;i>=1;i--){const from=i===1?p:p+'.'+(i-1);if(existsSync(from))renameSync(from,p+'.'+i);}appendFileSync(p,JSON.stringify(row)+'\n');}
const save=()=>writeFileSync(join(root,'summary.json'),JSON.stringify({...summary,elapsedSeconds:(Date.now()-started)/1000},null,2));
page.on('pageerror',e=>summary.pageErrors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/xmage/commands'))seqPosts++;});
await page.addInitScript(()=>{
 if(location.origin==='http://localhost:4200')localStorage.setItem('mtgo-decision-trace','1');
 const stats=()=>({frames:[],frameCount:0,frameSum:0,frameMax:0,events:0,inputLatencies:[],domLatencies:[],uncorrelated:0,transportErrors:0,reconnects:0,revisionGaps:0}),state=window.__m26={stats:stats(),pending:new Map(),pointer:0,render:null,renderScheduled:false,lastSequence:null,lastSession:null,lastDecision:null};
 const observeRender=()=>{const pending=state.render;state.renderScheduled=false;if(!pending)return;const el=document.querySelector('.match-meta'),sequence=Number(el?.textContent.match(/Snapshot #(\d+)/)?.[1]);if(el?.dataset.sessionId===pending.session&&sequence>=pending.sequence){state.stats.domLatencies.push(performance.now()-pending.at);state.render=null;}else if(performance.now()-pending.at<2000){state.renderScheduled=true;requestAnimationFrame(observeRender);}else state.render=null;};
 let previous=performance.now();function frame(t){const delta=t-previous;previous=t;const s=state.stats;s.frameCount++;s.frameSum+=delta;s.frameMax=Math.max(s.frameMax,delta);s.frames.push(delta);if(s.frames.length>1000)s.frames.shift();requestAnimationFrame(frame);}requestAnimationFrame(frame);
 document.addEventListener('pointerdown',()=>{state.pointer=performance.now();});
 const originalFetch=window.fetch;window.fetch=function(input,init){
  if(String(input).endsWith('/api/xmage/commands')&&init?.method==='POST')try{const c=JSON.parse(init.body),now=performance.now();if(state.pending.size>=128){state.pending.delete(state.pending.keys().next().value);state.stats.uncorrelated++;}state.pending.set(c.id,{at:now-state.pointer<500?state.pointer:now,session:c.engine.sessionId});}catch{}
  return originalFetch.apply(this,arguments);
 };
 const Native=window.EventSource;window.EventSource=class extends Native{constructor(...args){super(...args);let opens=0;if(String(args[0]).includes('/xmage/events')){this.addEventListener('open',()=>{if(opens++)state.stats.reconnects++;});this.addEventListener('error',()=>state.stats.transportErrors++);this.addEventListener('message',event=>{
  state.stats.events++;try{const s=JSON.parse(event.data),e=s.engine,submission=e?.submission;if(state.lastSession===e?.sessionId&&state.lastSequence!==null&&s.sequence>state.lastSequence+1)state.stats.revisionGaps+=s.sequence-state.lastSequence-1;state.lastSession=e?.sessionId;state.lastSequence=s.sequence;state.lastDecision=e?.decision?.id;state.render??={at:performance.now(),session:e?.sessionId,sequence:s.sequence};if(!state.renderScheduled){state.renderScheduled=true;requestAnimationFrame(observeRender);}for(const [id,pending]of state.pending){
   if(pending.session!==e?.sessionId||performance.now()-pending.at>30000){state.pending.delete(id);state.stats.uncorrelated++;continue;}
   if(submission?.commandId===id&&((e.decision?.status==='open'&&e.decision.id!==submission.decisionId)||['sideboarding','finished'].includes(e.match?.status))){state.stats.inputLatencies.push(performance.now()-pending.at);state.pending.delete(id);}
  }}catch{}
 });}}};
 window.__m26Flush=()=>{const s=state.stats,sorted=s.frames.toSorted((a,b)=>a-b);const result={frameCount:s.frameCount,rafFps:s.frameSum?1000*s.frameCount/s.frameSum:0,p95FrameMs:sorted[Math.floor(sorted.length*.95)]??0,maxFrameMs:s.frameMax,events:s.events,inputToAuthoritativeMs:s.inputLatencies,sseToDomFrameMs:s.domLatencies,uncorrelated:s.uncorrelated,pendingClientCommands:state.pending.size,jsHeap:performance.memory?.usedJSHeapSize??null,transportErrors:s.transportErrors,reconnects:s.reconnects,revisionGaps:s.revisionGaps};state.stats=stats();return result;};
});
const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
async function metrics(label){if(metricsBusy||stopping)return;metricsBusy=true;try{
 const runtime=await get('/xmage/diagnostics'),browserMetrics=await page.evaluate(()=>window.__m26Flush?.()??null),performanceMetrics=(await cdp.send('Performance.getMetrics')).metrics;
 const tracing=await page.evaluate(()=>window.__mtgoDecisionTrace?.()??null);for(const row of tracing?.rows??[])appendTrace(row);if(tracing?.omitted)appendTrace({at:new Date().toISOString(),stage:'frontend.trace_overflow',count:tracing.omitted});summary.transportErrors+=browserMetrics?.transportErrors??0;summary.reconnects+=browserMetrics?.reconnects??0;summary.revisionGaps+=browserMetrics?.revisionGaps??0;
 append('metrics',{at:new Date().toISOString(),label,runtime,browser:browserMetrics,cdp:Object.fromEntries(performanceMetrics.filter(m=>['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents','JSEventListeners','TaskDuration','LayoutDuration','RecalcStyleDuration'].includes(m.name)).map(m=>[m.name,m.value]))});summary.metrics++;save();
 }catch(error){append('metrics',{at:new Date().toISOString(),label,error:error.message});}finally{metricsBusy=false;}}
async function ready(after){
 const waiting=Date.now();
 for(let i=0;i<1100;i++){
  if(summary.pageErrors.length)throw Error('Uncaught browser error: '+summary.pageErrors.at(-1));
  const m=await get('/xmage/match');if(m?.status==='finished')return {finished:m};if(['failed','recoveryFailed','unknown'].includes(m?.status))throw Error(m.error??m.status);
  if(m?.status==='sideboarding'&&m.sideboardDecisionId){const probe=await get('/xmage/state');if(!probe)return {matchDecision:m};}
  const s=await get('/xmage/state');if(s){latest=s;summary.maxBattlefield=Math.max(summary.maxBattlefield,s.cards.filter(c=>c.zone==='battlefield').length);summary.maximumLog=Math.max(summary.maximumLog,s.log.length);
   if(diagnostic&&expectedSession&&s.engine.sessionId!==expectedSession)throw Error('Public generation changed during an uninterrupted endurance run');
   assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.engine.playerId),'No opponent hand identities');
   const d=s.engine.decision;if(d?.status==='unsupported'){summary.unsupported.push({prompt:s.scenario,category:d.category,game:s.gameId});throw Error('Unsupported native decision: '+s.scenario);}
   if(diagnostic&&['unknown','disconnected','failed'].includes(d?.status))throw Error('Decision delivery watchdog: '+d.status);
   if(d?.status==='open'&&s.actions.length&&(!after||s.engine.sessionId!==after.session||d.id!==after.decision)){summary.waitingForDecisionMs+=Date.now()-waiting;return s;}
  }await delay(60);
 }throw Error('No fresh authoritative decision: '+latest?.scenario);
}
const offered=(s,c)=>c&&s.actions.find(a=>a.id==='uuid:'+c.id);
function strategy(s){
 const d=s.engine.decision,me=s.engine.playerId,enemy=s.players.find(p=>p.id!==me),pass=s.actions.find(a=>a.id==='boolean:false'),own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me);let action,values=[];
 if(s.scenario.includes('Select a starting player'))action=s.actions.find(a=>a.id==='uuid:'+me);
 else if(d.category==='sideboard')action=s.actions.find(a=>a.id==='sideboard');
 else if(d.category==='question')action=s.scenario.includes('Pay 2 life instead of')?s.actions.find(a=>a.id==='boolean:true'):pass;
 else if(['ability','choice','triggerOrder'].includes(d.category))action=s.actions[0];
 else if(d.category==='mana'){
  const desired=s.scenario.includes('{B}')?'Swamp':'Island';action=s.actions.find(a=>a.id.startsWith('mana:'))??offered(s,own.find(c=>!c.tapped&&c.name===desired&&offered(s,c)))??offered(s,own.find(c=>!c.tapped&&c.types?.includes('LAND')&&offered(s,c)))??pass;
 }else if(d.category==='target'){
  if(s.scenario.includes('(Scry)')&&d.optional&&!d.selectedObjects?.length&&pass)action=pass;
  else if(d.optional&&d.selectedObjects?.length&&pass)action=pass;
  else action=s.actions.find(a=>a.id==='uuid:'+enemy.id)??offered(s,s.cards.find(c=>c.zone==='battlefield'&&c.controller!==me&&offered(s,c)))??s.actions.find(a=>a.id.startsWith('uuid:'))??pass;
 }else if(d.category==='attackers'){
  const selected=new Set((s.combat??[]).flatMap(g=>g.attackers));action=s.actions.find(a=>a.id.startsWith('uuid:')&&!selected.has(a.id.substring(5)))??pass;
 }else if(d.category==='blockers')action=pass;
 else if(d.category==='amount'){
  values=d.amounts.map(row=>row.min);let remaining=Math.max(0,d.totalMin-values.reduce((a,b)=>a+b,0));for(let i=0;i<values.length;i++){const add=Math.min(remaining,d.amounts[i].max-values[i]);values[i]+=add;remaining-=add;}assert.equal(remaining,0,'Engine amount bounds feasible');values=values.map(String);action=s.actions.find(a=>a.id==='amount');
 }else if(d.category==='priority'){
  const hand=s.cards.filter(c=>c.zone==='hand'&&offered(s,c));action=offered(s,hand.find(c=>c.types?.includes('LAND')))??offered(s,hand.find(c=>c.types?.includes('CREATURE')));
  // Strategy preference only: every selected ID is still explicitly offered by XMage.
  action??=offered(s,hand.find(c=>!['Shatter','Unsummon','Counterspell','Mana Leak','Cancel','Negate','Dispel'].includes(c.name)&&c.types?.some(t=>t==='INSTANT'||t==='SORCERY')));
  if(!action&&s.stack.length)action=offered(s,hand.find(c=>['Counterspell','Mana Leak','Cancel','Negate','Dispel'].includes(c.name)));
  action??=offered(s,own.find(c=>['Evolving Wilds','Millstone','Chromatic Sphere'].includes(c.name)&&offered(s,c)));action??=pass;
 }assert.ok(action,'No policy response for offered native decision: '+s.scenario);return {action,values};
}
async function send(s){
 if(pause)await delay(pause);const current=await ready();if(current.finished||current.matchDecision)return current;s=current;
 const {action,values}=strategy(s),controlsStarted=Date.now();await page.waitForFunction(context=>{const el=document.querySelector('.match-meta');return el?.dataset.sessionId===context.session&&Number(el.textContent.match(/Snapshot #(\d+)/)?.[1])>=context.sequence;},{session:s.engine.sessionId,sequence:s.sequence});
 await page.waitForFunction(()=>document.querySelector('.decision-controls')?.getAttribute('aria-busy')==='false');
 if(action.id==='amount')for(let i=0;i<values.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(values[i]);
 const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');response.catch(()=>{});
 if(diagnostic){
  let activation;for(let attempt=0;attempt<100;attempt++){
   activation=await activateOfferedAction(page,{actionId:action.id,session:s.engine.sessionId,game:s.gameId,decision:s.engine.decision.id,sequence:s.sequence});
   if(activation.started)break;
   summary.deferredActivations++;await delay(60);
  }
  assert.ok(activation?.started,'No gameplay request started: controls or decision changed before activation');
 }else await page.locator('button[data-action-id="'+action.id+'"]').first().click();
 const controlsWaitMs=Date.now()-controlsStarted;summary.waitingForControlsMs+=controlsWaitMs;
 const r=await response,receipt=await r.json();
 append('commands',{at:new Date().toISOString(),game:s.gameId,turn:s.turn,phase:s.phase,category:s.engine.decision.category,prompt:s.scenario,response:action.label,values,accepted:receipt.accepted,error:receipt.error,controlsWaitMs});
 if(!receipt.accepted){summary.definiteRejections++;if(/stale|revision/i.test(receipt.error??''))return ready();throw Error(receipt.error??'Native command rejected');}
 summary.acceptedDecisions++;return ready({session:s.engine.sessionId,decision:s.engine.decision.id});
}
async function open(){await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');}
try{
 await open();metricTimer=setInterval(()=>void metrics('interval'),10000);await metrics('start');
 const initialMatch=await get('/xmage/match');assert.ok(initialMatch?.enabled,'Local XMage lobby is not ready; start the bridge before measurement');expectedSession=initialMatch.sessionId;summary.publicGeneration=expectedSession;
 const existing=await get('/xmage/match');if(!['idle','failed','finished'].includes(existing.status)){assert.equal(option('finish-existing','false'),'true','Explicit --finish-existing=true required for an owned leftover test match');await page.getByLabel('Confirm concession',{exact:true}).check();await page.getByRole('button',{name:'Leave this match',exact:true}).click();for(let i=0;i<150&&(await get('/xmage/match')).status!=='finished';i++)await delay(80);}
 while((Date.now()-started)/1000<duration||summary.games<minimumGames){
  const kind=kinds[summary.matches.length%kinds.length],name=kind==='blue'?'Modern blue control starter':kind==='mill'?'Modern mill starter':'Modern red starter';
  await page.locator('.match-lifecycle > details').first().evaluate(el=>el.open=true);const decks=await get('/decks'),deck=decks.decks.find(d=>d.name===name);assert.ok(deck,'Saved test deck exists: '+name);await page.getByLabel('Saved deck',{exact:true}).selectOption(deck.id);await page.getByLabel('Local opponent',{exact:true}).selectOption(opponent);
  await metrics('before-match-'+(summary.matches.length+1));const startResponse=page.waitForResponse(r=>r.url().endsWith('/api/xmage/match')&&r.request().method()==='POST');await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();assert.ok((await(await startResponse).json()).accepted);
  let s=await ready();if(!measurementStarted){measurementStarted=true;started=Date.now();summary.started=new Date(started).toISOString();save();}for(let step=0;step<3500&&!s.finished;step++){
   if(churn&&step===20&&summary.matches.length%3===0){const before=seqPosts,game=s.gameId;await page.context().setOffline(true);await delay(1000);await page.context().setOffline(false);await page.getByRole('button',{name:'Full snapshot',exact:false}).click();s=await ready();assert.equal(s.gameId,game);assert.equal(seqPosts,before,'Connectivity recovery must not replay commands');summary.offlineRecoveries++;}
   if(s.matchDecision){await page.getByRole('button',{name:'Confirm sideboard',exact:true}).click();s=await ready();continue;}
   s=await send(s);
  }assert.ok(s.finished,'Match action bound exceeded');const result={at:new Date().toISOString(),deck:name,deckId:deck.id,revision:deck.revision,gameIds:s.finished.gameIds,games:s.finished.gameNumber,result:s.finished.result,scores:s.finished.scores};summary.matches.push(result);summary.games+=result.games;append('matches',result);save();console.log('SOAK',summary.matches.length,'matches',summary.games,'games',summary.acceptedDecisions,'decisions',Math.round((Date.now()-started)/1000),'seconds',result.result);
  await metrics('after-match-'+summary.matches.length);const after=(await get('/decks')).decks.find(d=>d.id===deck.id);assert.deepEqual(after,deck,'Temporary gameplay never edits saved deck');
  if(churn&&summary.matches.length%5===0){const before=seqPosts;await page.context().setOffline(true);await delay(1000);await page.context().setOffline(false);await page.reload({waitUntil:'domcontentloaded'});await page.getByLabel('Gameplay source').waitFor();assert.equal(seqPosts,before,'Browser reload/offline period never replays a gameplay command');summary.refreshes++;summary.offlineRecoveries++;}
 }
 assert.equal(summary.pageErrors.length,0);summary.passed=true;await metrics('finish');
}catch(error){failed=error;summary.passed=false;summary.failures++;summary.error=error.message;if(diagnostic)try{summary.watchdog=await captureStall({root,traceRoot,page,latest,reason:error.message});}catch{summary.watchdog={classification:'evidence_collection_failed'};}await page.screenshot({path:join(root,'failure.png'),fullPage:true}).catch(()=>{});console.error(error);}
finally{stopping=true;clearInterval(metricTimer);summary.gameplayCommandPosts=seqPosts;summary.finished=new Date().toISOString();save();await closeBrowser(browser);console.log('SOAK_EVIDENCE',root);}
if(failed)process.exitCode=1;
