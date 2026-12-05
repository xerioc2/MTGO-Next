// Isolated destructive reliability checks. Node test actions are explicit, never browser retries.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {createConnection} from 'node:net';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const mode=process.argv[2]??'transition';assert.ok(['transition','termination','engine-loss','decision-recovery','decision-recovery-lost-ack'].includes(mode));
const api='http://127.0.0.1:5274/api',browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1600,height:1050}}),errors=[];
let posts=0;page.on('request',r=>{if(r.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(r.url()))posts++;});page.on('pageerror',e=>errors.push(e.message));
const delay=ms=>new Promise(r=>setTimeout(r,ms)),get=async path=>{const r=await fetch(api+path,{signal:AbortSignal.timeout(6000)});return r.ok?r.json():null;};
const post=async(path,body)=>{const r=await fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(7000)});assert.equal(r.status,200,path);return r.json();};
const until=async(test,label)=>{for(let i=0;i<400;i++){const value=await test();if(value)return value;await delay(100);}throw Error(label);};
const ready=()=>until(async()=>{const s=await get('/xmage/state');return s?.engine?.decision?.status==='open'&&s.actions.length?s:null;},'No native decision');
const command=(s,action,choices=[])=>({id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:action,choices,engine:{protocolVersion:1,sessionId:s.engine.sessionId,playerId:s.engine.playerId,decisionId:s.engine.decision.id}});
async function uiAction(s,id){await page.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent.match(/Snapshot #(\d+)/)?.[1])>=n,s.sequence);await page.waitForFunction(()=>document.querySelector('.decision-controls')?.getAttribute('aria-busy')==='false');const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');response.catch(()=>{});await page.locator('button[data-action-id="'+id+'"]').click();assert.ok((await(await response).json()).accepted);return until(async()=>{const next=await ready();return next.engine.decision.id!==s.engine.decision.id?next:null;},'No fresh native query');}
const listening=port=>new Promise(resolve=>{const s=createConnection({host:'127.0.0.1',port});s.on('connect',()=>{s.destroy();resolve(true);});s.on('error',()=>resolve(false));});
try{
 await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
 let match=await get('/xmage/match');if(!['idle','finished','failed'].includes(match.status)){await page.getByLabel('Confirm concession',{exact:true}).check();await page.getByRole('button',{name:'Leave this match',exact:true}).click();await until(async()=>(await get('/xmage/match'))?.status==='finished','Old isolated test match did not end');}
 await page.locator('.match-lifecycle > details').first().evaluate(el=>el.open=true);const deck=(await get('/decks')).decks.find(d=>d.name==='Modern red starter');assert.ok(deck);await page.getByLabel('Saved deck',{exact:true}).selectOption(deck.id);await page.getByLabel('Local opponent',{exact:true}).selectOption('practice');await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();
 let s=await ready();for(let i=0;i<8&&s.engine.decision.category!=='priority';i++)s=await uiAction(s,s.scenario.includes('Select a starting player')?'uuid:'+s.engine.playerId:'boolean:false');assert.equal(s.engine.decision.category,'priority');
 const original=s,oldCommand=command(s,s.actions[0].id),beforePosts=posts;mkdirSync('.local/xmage-evidence',{recursive:true});
 if(mode.startsWith('decision-recovery')){
  const credential=JSON.parse(readFileSync('.local/xmage-private/credentials.json','utf8'));
  const arm=await fetch('http://127.0.0.1:5280/test/miss-next-decision',{method:'POST',headers:{Authorization:'Bearer '+credential.token,'Content-Type':'application/json'},body:'{}'});assert.equal(arm.status,200);
  const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');response.catch(()=>{});await page.getByRole('button',{name:'Pass priority',exact:true}).click();assert.ok((await(await response).json()).accepted);
  const stalled=await until(async()=>{const v=await get('/xmage/state');return v?.engine?.decision?.status==='unknown'&&v.engine.match.canRecover?v:null;},'Missed native callback did not expose safe recovery');
  assert.equal(stalled.actions.length,0);const afterPass=posts;
  const request={id:crypto.randomUUID(),protocolVersion:1,sessionId:stalled.engine.sessionId,gameId:stalled.gameId,playerId:stalled.engine.playerId,decisionId:stalled.engine.decision.id,expectedSequence:stalled.sequence};
  for(const change of [{playerId:crypto.randomUUID()},{expectedSequence:stalled.sequence-1},{sessionId:crypto.randomUUID()}])assert.equal((await post('/xmage/recover',{...request,...change,id:crypto.randomUUID()})).accepted,false);
  const lostAcknowledgment=mode==='decision-recovery-lost-ack';
  if(lostAcknowledgment){
   let missing=false;try{await fetch('http://127.0.0.1:5280/recover',{method:'POST',headers:{Authorization:'Bearer '+credential.token,'Content-Type':'application/json','X-Mtgo-Test-Drop-Recovery-Reply':'1'},body:JSON.stringify(request),signal:AbortSignal.timeout(7000)});}catch{missing=true;}
   assert.ok(missing,'Committed native recovery intentionally returned no HTTP acknowledgment');
  }else await page.getByRole('button',{name:'Recover session',exact:true}).click();
  const restored=await until(async()=>{const v=await get('/xmage/state');return v?.engine?.sessionId!==stalled.engine.sessionId&&v?.engine?.match?.recovery?.stage==='restored'&&v.engine.decision?.status==='open'?v:null;},'Explicit recovery did not produce a fresh native query');
  assert.equal(restored.gameId,original.gameId);assert.equal(restored.engine.playerId,original.engine.playerId);assert.equal(restored.engine.match.tableId,original.engine.match.tableId);await page.getByText('Session restored from the engine.',{exact:false}).waitFor();assert.equal(posts,afterPass,'Recovery never replays the old gameplay command');
  s=await ready();assert.ok(s.actions.some(a=>a.id==='boolean:false'));await uiAction(s,'boolean:false');assert.equal(posts,afterPass+1,'Only the explicit fresh post-recovery action was submitted');
  writeFileSync('.local/xmage-evidence/m26-'+mode+'.json',JSON.stringify({at:new Date().toISOString(),gameId:restored.gameId,oneRealNativeQueryIntentionallyMissed:true,oldControlsDisabled:true,explicitUIRecovery:!lostAcknowledgment,lostRecoveryAcknowledgment:lostAcknowledgment,sameGameTablePlayer:true,newPublicGeneration:true,newDecision:true,negativeRecoveryContexts:3,automaticGameplayReplays:0,freshActionAfterRecovery:true,pageErrors:errors},null,2));
 }else if(mode==='engine-loss'){
  const owned=readdirSync('.local/engine-runs').map(d=>'.local/engine-runs/'+d).find(d=>{try{const o=JSON.parse(readFileSync(d+'/ownership.json','utf8'));return o.sessionId===s.engine.sessionId&&o.testControls&&o.serverOwned;}catch{return false;}});assert.ok(owned,'Owned server/test supervisor required; borrowed server is never stopped');writeFileSync(owned+'/control','server');
  await until(async()=>!(await listening(5280))&&!(await listening(17181))&&!(await listening(17182)),'Owned engine trees did not close');
  const r=await fetch(api+'/xmage/state');assert.equal(r.status,503);const problem=await r.json();assert.match(problem.error,/rules-engine process terminated.*active match was lost/i);
  await page.locator('header .connection').filter({hasText:'Engine unavailable'}).waitFor({timeout:15000});assert.equal(await page.locator('button[data-action-id]:not(:disabled)').count(),0);assert.equal(posts,beforePosts);
  const stale=await fetch(api+'/xmage/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(oldCommand)});assert.equal(stale.status,503);assert.equal((await fetch(api+'/state')).status,200);assert.deepEqual(errors,[]);
  writeFileSync('.local/xmage-evidence/m26-engine-loss.json',JSON.stringify({at:new Date().toISOString(),originalGame:original.gameId,actualOwnedServerTerminated:true,ownedPortsClosed:true,explicitMatchLoss:true,oldCommandStatus:503,staleControlsDisabled:true,noReconstruction:true,automaticGameplayReplays:0,mockAvailable:true,pageErrors:errors},null,2));
 }else{
  await page.context().setOffline(true);await delay(1500);assert.equal(await page.locator('button[data-action-id]:not(:disabled)').count(),0,'Offline decisions disabled');
  match=await get('/xmage/match');const control={id:crypto.randomUUID(),protocolVersion:1,sessionId:match.sessionId,expectedRevision:match.revision,operation:mode==='transition'?'concede':'terminate',deckId:null,deckRevision:null,opponent:'practice',tableId:match.tableId,gameId:s.gameId,playerId:s.engine.playerId};assert.ok((await post('/xmage/match',control)).accepted);
  let nextGame;
  if(mode==='transition'){
   s=await until(async()=>{const v=await get('/xmage/state');return v?.engine?.decision?.category==='sideboard'&&v.engine.decision.status==='open'?v:null;},'Native sideboard missing');assert.ok((await post('/xmage/commands',command(s,'sideboard',s.engine.match.sideboard.map(r=>r.id+':'+r.main)))).accepted);
   nextGame=await until(async()=>{const v=await get('/xmage/state');return v?.engine?.match?.gameNumber===2&&v.engine.decision?.status==='open'?v:null;},'Native Game 2 did not start');assert.notEqual(nextGame.gameId,original.gameId);
  }else{await until(async()=>(await get('/xmage/match'))?.status==='finished','Native termination did not finish the match');}
  await page.context().setOffline(false);await page.getByRole('button',{name:'Full snapshot',exact:false}).click();
  if(nextGame)await page.waitForFunction(id=>document.querySelector('.match-meta')?.getAttribute('data-game-id')===id,nextGame.gameId);else await page.getByText('Match complete:',{exact:false}).first().waitFor();
  assert.equal(posts,beforePosts,'Reconnect must not replay a browser command');const rejected=await post('/xmage/commands',oldCommand);assert.equal(rejected.accepted,false);assert.deepEqual(errors,[]);
  writeFileSync('.local/xmage-evidence/m26-'+mode+'.json',JSON.stringify({at:new Date().toISOString(),originalGame:original.gameId,nextGame:nextGame?.gameId??null,nativeOperation:control.operation,explicitNodeSideboard:mode==='transition',browserOffline:true,freshAuthoritativeView:true,oldGameCommandRejected:true,automaticGameplayReplays:0,pageErrors:errors},null,2));
  if(nextGame){await page.getByLabel('Confirm concession',{exact:true}).check();await page.getByRole('button',{name:'Leave this match',exact:true}).click();await until(async()=>(await get('/xmage/match'))?.status==='finished','Isolated transition test did not close');}
 }
 console.log('PASS real-engine synchronization:',mode,'fresh state, stale commands disabled/rejected, no browser replay.');
}catch(error){mkdirSync('.local/xmage-evidence',{recursive:true});await page.screenshot({path:'.local/xmage-evidence/m26-'+mode+'-failure.png',fullPage:true}).catch(()=>{});throw error;}
finally{await page.context().setOffline(false).catch(()=>{});await closeBrowser(browser);}
