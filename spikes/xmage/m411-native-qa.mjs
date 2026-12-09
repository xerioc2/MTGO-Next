// External QA only: native Freeform Unlimited with native custom opening-hand options.
// Uses the portable Java/.NET/Angular assets and a separate desktop profile. No production QA hooks enabled.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import crypto from 'node:crypto';import net from 'node:net';import {spawn,execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';import {qaPackage} from './qa-package.mjs';import {revealNativeAction} from './native-ui.mjs';
const pkg=qaPackage('.local/m411-package.json'),root=path.resolve('.local/m411/native-'+Date.now()),assets=path.join(path.dirname(pkg.executable),'resources/runtime'),engine=path.join(root,'engine'),data=path.join(root,'backend-data');fs.mkdirSync(root,{recursive:true});
const targetsOnly=process.argv.includes('--targets-only'),savedLast=process.argv.includes('--saved-last');
const report={targetsOnly,savedLast,started:new Date().toISOString(),archiveSha256:pkg.sha256,root,scenario:'Native Freeform Unlimited QA; custom opening hands, no seeded battlefield or outcomes',actions:0,triggerCommands:[],checks:[],screenshots:[],errors:[],maxStack:0};let app,page,proxy,bootstrap,shuttingDown=false;const children=[],fds=[];const credential={token:crypto.randomBytes(32).toString('base64url'),sessionId:crypto.randomUUID()};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=40000){const end=Date.now()+ms;while(Date.now()<end){try{const v=await fn();if(v)return v;}catch{}await delay(100);}throw Error(label);}
async function listening(port){return new Promise(resolve=>{const s=net.connect(port,'127.0.0.1');s.once('connect',()=>{s.destroy();resolve(true);});s.once('error',()=>resolve(false));});}
function launch(name,exe,args,cwd,env={}){const fd=fs.openSync(path.join(root,name+'.log'),'w');fds.push(fd);const child=spawn(exe,args,{cwd,env:{...process.env,...env},windowsHide:true,stdio:['pipe',fd,fd]});children.push({name,child,exe});return child;}
async function api(route,body){const response=await fetch('http://127.0.0.1:5274/api'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+bootstrap.automationToken,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(8000)});const value=await response.json();if(!response.ok){report.lastHttp={route,status:response.status,code:value.code,error:String(value.error??'').slice(0,200)};throw Error('Owned API '+route+' returned '+response.status);}return value;}
async function state(){return api('/xmage/state');}
async function current(){return until(async()=>{const s=await state();report.lastPoll={connection:s.connection,sequence:s.sequence,category:s.engine?.decision?.category,status:s.engine?.decision?.status,actions:s.actions?.length,reset:s.engine?.triggerOrdering?.resetPending};fs.writeFileSync(path.join(root,'poll-summary.json'),JSON.stringify({lastPoll:report.lastPoll,lastHttp:report.lastHttp}));if(s.engine?.decision?.status==='open'&&s.actions.length&&s.connection==='connected')return s;},'No fresh native player decision',45000);}
async function screen(name){const file=path.join(root,name+'.png');await page.screenshot({path:file});report.screenshots.push(file);}
async function submit(s,action){
 assert.ok(s.actions.some(a=>a.id===action),'Only native-offered actions');await page.waitForFunction(id=>{const panel=document.querySelector('.decision-controls');return panel?.dataset.decisionId===id&&panel.dataset.decisionStatus==='open'&&panel.getAttribute('aria-busy')!=='true';},s.engine.decision.id,{timeout:15000});
 await revealNativeAction(page,action);const receipt=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/xmage/commands',{timeout:12000});receipt.catch(()=>{});await page.locator('button[data-action-id='+JSON.stringify(action)+']').last().click({timeout:8000});const response=await receipt,result=await response.json();assert.equal(result.accepted,true,result.error);report.actions++;
 await until(async()=>{const n=await state();return n.engine?.decision?.id!==s.engine.decision.id||n.engine?.decision?.status!=='open'?n:null;},'Native command was not observed',16000);
}
async function order(s,operation,id){
 const panel=page.getByLabel('Pending trigger ordering',{exact:true});await panel.waitFor({timeout:10000});const row=panel.locator('.pending-trigger').filter({has:page.locator('button.pick-trigger')}).filter({hasText:s.engine.decision.choices.find(c=>c.id==='uuid:'+id)?.label??''}).first();
 // Match the exact offered ID through its stable row position, including repeated visible names.
 const index=s.engine.decision.choices.filter(c=>c.id.startsWith('uuid:')).findIndex(c=>c.id==='uuid:'+id);assert.ok(index>=0);const selected=panel.locator('.pending-trigger').nth(index);await selected.locator('button').last().click();
 const names={first:'Put this ability first · once',last:'Put this ability last · once',bulk:'Put matching triggers on stack · once','game-first':'Matching triggers first · this game','game-last':'Matching triggers last · this game'};
 const response=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/xmage/triggers',{timeout:12000});response.catch(()=>{});await selected.getByRole('button',{name:names[operation],exact:true}).click();const receipt=await response,value=await receipt.json();assert.equal(value.accepted,true,value.error);const payload=receipt.request().postDataJSON();assert.equal(payload.abilityId,id);assert.equal(payload.decisionId,s.engine.decision.id);report.triggerCommands.push({operation,decisionId:s.engine.decision.id,abilityId:id,sequence:s.sequence});
}
function offeredCard(s,name,zone='hand'){return s.cards.find(c=>c.visible&&c.name===name&&c.zone===zone&&c.owner===s.engine.playerId&&s.actions.some(a=>a.id==='uuid:'+c.id));}
function option(s,name){return s.engine.decision.choices.find(c=>c.label.includes(name));}
async function security(s){
 const d=s.engine.decision,ability=d.choices.find(c=>c.id.startsWith('uuid:')).id.slice(5),command={id:crypto.randomUUID(),protocolVersion:1,sessionId:s.engine.sessionId,gameId:s.gameId,playerId:s.engine.playerId,expectedSequence:s.sequence,decisionId:d.id,operation:'bulk',abilityId:ability};
 for(const change of [{expectedSequence:s.sequence-1},{playerId:crypto.randomUUID()},{gameId:crypto.randomUUID()},{decisionId:crypto.randomUUID()},{abilityId:crypto.randomUUID()}]){const value=await api('/xmage/triggers',{...command,id:crypto.randomUUID(),...change});assert.equal(value.accepted,false);}
 const unauthorized=await fetch('http://127.0.0.1:5280/triggers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});assert.equal(unauthorized.status,401);
 const wrongOrigin=await fetch('http://127.0.0.1:5280/triggers',{method:'POST',headers:{Authorization:'Bearer '+credential.token,'Content-Type':'application/json',Origin:'http://untrusted.invalid'},body:JSON.stringify(command)});assert.equal(wrongOrigin.status,403);
 const wrongMethod=await fetch('http://127.0.0.1:5280/triggers',{headers:{Authorization:'Bearer '+credential.token}});assert.equal(wrongMethod.status,405);
 assert.equal((await state()).engine.decision.id,d.id);report.security={staleOrForeignRejected:5,noCredential:401,wrongOrigin:403,wrongMethod:405,pendingDecisionUnchanged:true};report.checks.push('Real owned API rejects stale/foreign/unoffered trigger contexts; native route retains credential/origin/method protections');
}
async function connectOwnedQaTransport(){
 report.transport='External QA HTTP forwarding to the real owned .NET API; authoritative native DTO polling instead of SSE. Production desktop origin/URL restrictions remain intact.';
 await page.route('**/api/**',async route=>{try{const req=route.request(),u=new URL(req.url());if(u.pathname.endsWith('/events'))return await route.abort();const r=await fetch('http://127.0.0.1:5274'+u.pathname,{method:req.method(),headers:{Authorization:'Bearer '+bootstrap.automationToken,...(req.method()==='POST'?{'Content-Type':'application/json'}:{})},...(req.method()==='POST'?{body:req.postData()}:{}),signal:AbortSignal.timeout(15000)});await route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});}catch(error){if(!shuttingDown)report.errors.push('Active QA HTTP forwarding failed: '+error.name);await route.abort().catch(()=>{});}});
 await page.exposeBinding('__qaNativeSnapshot',async()=>{if(shuttingDown)return null;try{return await state();}catch(error){if(shuttingDown)return null;throw error;}});
 await page.addInitScript(()=>{
  window.EventSource=class {
   static CONNECTING=0;static OPEN=1;static CLOSED=2;readyState=1;closed=false;onmessage=null;onerror=null;
   constructor(url){if(!String(url).includes('/xmage/events'))return;const poll=async()=>{if(this.closed)return;try{const snapshot=await window.__qaNativeSnapshot();if(!this.closed&&snapshot)this.onmessage?.({data:JSON.stringify(snapshot)});}catch{if(!this.closed)this.onerror?.({});}if(!this.closed)setTimeout(poll,100);};setTimeout(poll,100);}
   close(){this.closed=true;this.readyState=2;}addEventListener(){}removeEventListener(){}
  };
 });
 await page.reload();
}
try{
 for(const port of [4200,5274,5280,17181,17182])assert.equal(await listening(port),false,'Reserved test port already used: '+port);
 fs.cpSync(path.join(assets,'engine/server'),engine,{recursive:true});fs.mkdirSync(path.join(engine,'db'),{recursive:true});fs.copyFileSync(path.join(process.env.TEMP,'mtgonext-xmage-1.4.63v2/server/db/cards.h2.mv.db'),path.join(engine,'db/cards.h2.mv.db'));
 const privateRoot=path.join(data,'xmage-private');fs.mkdirSync(privateRoot,{recursive:true});execFileSync('icacls.exe',[privateRoot,'/inheritance:r','/grant:r',process.env.USERDOMAIN+'\\'+process.env.USERNAME+':(OI)(CI)F'],{stdio:'ignore',windowsHide:true});fs.writeFileSync(path.join(privateRoot,'credentials.json'),JSON.stringify(credential));
 const java=path.join(assets,'java/bin/java.exe'),jar=path.join(assets,'bridge/mtgonext-bridge.jar'),common=['--add-opens=java.base/java.io=ALL-UNNAMED','-Djava.awt.headless=true','-Dfile.encoding=UTF-8','-Dh2.bindAddress=127.0.0.1','-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216','-Dorg.apache.commons.collections.enableUnsafeSerialization=false','-cp',jar+';'+path.join(engine,'lib/*')];
 launch('engine',java,common.concat('LocalServer'),engine);await until(()=>listening(17181),'Native server did not start',120000);
 launch('bridge',java,common.concat('HeadlessBridge'),engine,{MTGONEXT_BRIDGE_TOKEN:credential.token,MTGONEXT_BRIDGE_SESSION:credential.sessionId,MTGONEXT_BRIDGE_SCENARIO:'m411-stack',MTGONEXT_PLAYER_MODE:'0'});await until(()=>listening(5280),'Native fixture bridge did not start',90000);
 launch('backend',path.join(assets,'backend/MtgoNext.Host.exe'),['--AppDataRoot',data],path.join(assets,'backend'));const accessFile=path.join(data,'app-private/access.json');await until(()=>fs.existsSync(accessFile),'Backend bootstrap missing',90000);bootstrap=JSON.parse(fs.readFileSync(accessFile,'utf8'));await current();

 const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
 app=await _electron.launch({executablePath:pkg.executable,args:['--multiplayer','--qa-data-root='+path.join(root,'desktop')],env,timeout:180000});page=await app.firstWindow();await page.locator('nav').waitFor({timeout:120000});

 page.on('pageerror',e=>report.errors.push(e.message));await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setSize(1720,1080);w.webContents.setBackgroundThrottling(false);w.show();w.focus();});await connectOwnedQaTransport();await page.locator('.decision-controls').waitFor({timeout:30000});
 let stage='build',lastOnce=false,bulkCount=0,targetWitness=false,reloaded=false,gamePreference=false,firstOnce=false;
 const deadline=Date.now()+18*60*1000;
 while(Date.now()<deadline){
  const s=await current(),d=s.engine.decision;report.maxStack=Math.max(report.maxStack,s.stack.length);
  if(s.stack.length>=(targetsOnly?4:40)&&stage==='build'){
   assert.ok(s.stack.every(i=>i.controller));assert.equal(new Set(s.stack.map(i=>i.id)).size,s.stack.length);await page.waitForFunction(n=>document.querySelectorAll('[data-stack-id]').length===n,s.stack.length,{timeout:10000});await screen(targetsOnly?'native-small-stack':'native-large-stack');report.largeStack={count:s.stack.length,ids:s.stack.map(i=>i.id),controllers:[...new Set(s.stack.map(i=>i.controller))],groups:await page.locator('.stack-pile').count(),objects:s.stack.map(i=>({id:i.id,controller:i.controller,kind:i.kind,sourceId:i.source?.id,sourceName:i.source?.visible?i.source.name:null,targets:i.targets}))};assert.equal(await page.locator('[data-stack-id]').count(),s.stack.length);assert.ok(report.largeStack.groups<s.stack.length);report.checks.push(targetsOnly?'Small native setup for targeted-trigger and saved ordering policy':'At least forty actual native stack objects rendered with controller/source/order/individual identity');stage='resolve';
  }
  if(stage==='resolve'&&!targetsOnly){const own=report.largeStack.objects.filter(i=>i.controller===s.engine.playerId);assert.equal(own[0].sourceName,'Soul Warden');assert.equal(own.at(-1).sourceName,"Soul's Attendant");report.historyWitness={retained:s.history?.length??0,omitted:s.historyOmitted??0,strictSequence:(s.history??[]).every((row,i,all)=>i===0||row.sequence>all[i-1].sequence)};assert.equal(report.historyWitness.strictSequence,true);report.checks.push('Native last-order preference is reflected in exact authoritative top/bottom source identities');stage='done';break;}
  if(d.category==='triggerOrder'){
   if(!report.security)await security(s);
   if(!reloaded){const id=d.id;await page.reload();await page.locator('.decision-controls').waitFor();const resumed=await current();assert.equal(resumed.engine.decision.id,id);assert.equal(resumed.gameId,s.gameId);report.checks.push('Desktop reload retains the same live owned pending trigger, no response replay');reloaded=true;continue;}
   const warden=option(s,'Soul Warden'),attendant=option(s,"Soul's Attendant"),selected=attendant??warden??d.choices.find(c=>c.id.startsWith('uuid:'));
   if(targetsOnly&&!firstOnce&&selected){await order(s,'first',selected.id.slice(5));firstOnce=true;continue;}
   if(targetsOnly&&!gamePreference&&selected){await order(s,savedLast?'game-last':'game-first',selected.id.slice(5));gamePreference=true;continue;}
   if(stage==='target'&&selected?.label.includes("Man-o'-War")){
    await order(s,'bulk',selected.id.slice(5));targetWitness=true;continue;
   }
   if(warden&&attendant&&!lastOnce){await order(s,'last',warden.id.slice(5));lastOnce=true;continue;}
   assert.ok(selected);await order(s,'bulk',selected.id.slice(5));bulkCount++;continue;
  }
  if(targetWitness&&d.category==='target'){
   assert.equal(s.engine.triggerOrdering?.preferences?.length??0,gamePreference?1:0);if(gamePreference)assert.equal(s.engine.triggerOrdering.preferences[0].position,savedLast?'last':'first');await screen('native-individual-target');report.targetStop={decisionId:d.id,offered:d.selectableObjects.length,status:d.status,method:d.nativeMethod};report.checks.push('Matching native trigger bulk stops for an individual target, which remains unsubmitted');
   if(savedLast){await page.locator('nav button').filter({hasText:'Settings'}).click();const received=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/xmage/triggers');received.catch(()=>{});await page.getByRole('button',{name:'Reset game trigger ordering',exact:true}).click();assert.equal((await(await received).json()).accepted,true);const reset=await until(async()=>{const next=await state();return !next.engine.triggerOrdering.resetPending&&next.engine.triggerOrdering.preferences.length===0?next:null;},'Native preference reset did not complete');assert.equal(reset.engine.decision.id,d.id);assert.equal(reset.engine.decision.status,'open');assert.deepEqual(reset.engine.decision.selectableObjects,d.selectableObjects);await page.locator('nav button').filter({hasText:'Match'}).click();report.checks.push('Settings reset cleared game ordering preferences without answering or replacing the pending native target');report.settingsReset=true;}
   stage='done';break;
  }
  let action;
  if(d.category==='question')action=/Mulligan/i.test(s.scenario)?'boolean:false':s.actions.some(a=>a.id==='boolean:true')?'boolean:true':s.actions[0]?.id;
  else if(d.category==='mana'){
   const pool=s.actions.filter(a=>a.id.startsWith('mana:')),prefer=s.scenario.includes('{U}')?'mana:BLUE':s.scenario.includes('{R}')?'mana:RED':'mana:WHITE';
   action=(pool.find(a=>a.id===prefer)??pool[0])?.id;
   if(!action){const desired=s.scenario.includes('{U}')?'Mox Sapphire':s.scenario.includes('{R}')?'Mox Ruby':'Mox Pearl';const available=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId&&!c.tapped&&s.actions.some(a=>a.id==='uuid:'+c.id));const source=available.find(c=>c.name===desired)??available[0];action=source?'uuid:'+source.id:null;}
  }
  else if(d.category==='priority'){
   const field=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId),countName=name=>field.filter(c=>c.name===name).length;
   let desired=null;
   if(!s.stack.length&&s.activePlayer===s.engine.playerId){
    if(stage==='build')desired=countName('Mox Pearl')<(targetsOnly?6:84)?'Mox Pearl':countName('Mox Sapphire')<3?'Mox Sapphire':countName('Mox Ruby')<1?'Mox Ruby':countName('Panharmonicon')<(targetsOnly?1:20)?'Panharmonicon':!countName('Soul Warden')?'Soul Warden':!countName("Soul's Attendant")?"Soul's Attendant":!countName('Ornithopter')?'Ornithopter':null;
    if(stage==='resolve'){stage='target';desired="Man-o'-War";}
    else if(stage==='target'&&!countName("Man-o'-War"))desired="Man-o'-War";
   }
   const card=desired?offeredCard(s,desired):null;action=card?'uuid:'+card.id:'boolean:false';
  }else if(d.category==='target'){
   if(/discard/i.test(s.scenario)){const preserve=new Set(["Man-o'-War",'Lightning Bolt','Counterspell'].map(name=>s.cards.find(c=>c.zone==='hand'&&c.owner===s.engine.playerId&&c.name===name)?.id));action=s.actions.find(a=>a.id.startsWith('uuid:')&&!preserve.has(a.id.slice(5)))?.id;}
   action??=s.actions.find(a=>a.id.startsWith('uuid:'))?.id;
  }
  else if(d.category==='choice'||d.category==='ability')action=s.actions[0]?.id;
  else action=s.actions.some(a=>a.id==='boolean:false')?'boolean:false':null;
  assert.ok(action,'Unhandled native category: '+d.category+' '+s.scenario);await submit(s,action);
  if(report.actions%20===0)fs.writeFileSync(path.join(root,'progress.json'),JSON.stringify({stage,actions:report.actions,maxStack:report.maxStack,category:d.category,at:new Date().toISOString()}));
 }
 assert.equal(stage,'done','Focused scenario did not finish');assert.ok(report.maxStack>=(targetsOnly?4:40));if(!targetsOnly)assert.ok(lastOnce);else{assert.ok(firstOnce);assert.ok(gamePreference);assert.ok(targetWitness);}assert.ok(bulkCount);assert.deepEqual(report.errors,[]);report.passed=true;
}catch(error){report.passed=false;report.error=String(error.message).split('\n')[0];process.exitCode=1;if(page)await screen('failure').catch(()=>{});}
finally{
 shuttingDown=true;if(page)await page.unrouteAll({behavior:'wait'}).catch(()=>{});
 if(app)await app.evaluate(({app})=>app.exit(0)).catch(()=>{});if(proxy){proxy.closeAllConnections();await new Promise(r=>proxy.close(r));}
 // Only explicitly owned fixture processes, with retained exact executable/PID, are stopped.
 const bridge=children.find(p=>p.name==='bridge');if(bridge&&bridge.child.exitCode===null)await fetch('http://127.0.0.1:5280/shutdown',{method:'POST',headers:{Authorization:'Bearer '+credential.token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)}).catch(()=>{});await delay(1500);
 report.ownedProcessCleanup=[];for(const entry of children.slice().reverse()){const alive=entry.child.exitCode===null;if(alive)entry.child.kill();report.ownedProcessCleanup.push({name:entry.name,pid:entry.child.pid,explicitStop:alive});}for(const fd of fds)fs.closeSync(fd);
 report.finished=new Date().toISOString();fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2));fs.writeFileSync('.local/m411-native-current.json',JSON.stringify({root,result:path.join(root,'report.json'),passed:report.passed}));console.log(JSON.stringify({passed:report.passed,root,actions:report.actions,maxStack:report.maxStack,error:report.error}));
}
