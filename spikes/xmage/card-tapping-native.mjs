// External QA only: native Freeform Unlimited with native custom opening-hand options.
// Uses the portable Java/.NET/Angular assets and a separate desktop profile. No production QA hooks enabled.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import crypto from 'node:crypto';import net from 'node:net';import {spawn,execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';import {qaPackage} from './qa-package.mjs';import {revealNativeAction} from './native-ui.mjs';
import {ZoneReview} from './m48-zone-scenario.mjs';import {MixedTableReview} from './m49-mixed-scenario.mjs';
const reviewMixed=process.argv.includes('--review-mixed'),mixedReview=reviewMixed?new MixedTableReview():null;
const reviewZones=process.argv.includes('--review-zones'),zoneReview=reviewZones?new ZoneReview():null;
const reviewAttachments=process.argv.includes('--review-attachments');
const pkg=qaPackage('.local/tapping-package.json'),root=path.resolve((reviewMixed?'.local/m49/native-mixed-':reviewZones?'.local/m48/native-zones-':reviewAttachments?'.local/m48/native-attachments-':'.local/tapping/native-')+Date.now()),assets=path.join(path.dirname(pkg.executable),'resources/runtime'),engine=path.join(root,'engine'),data=path.join(root,'backend-data');fs.mkdirSync(root,{recursive:true});
const targetsOnly=false,savedLast=false;
const report={targetsOnly,savedLast,started:new Date().toISOString(),archiveSha256:pkg.sha256,root,scenario:'Native tapping QA; test-only classpath deck/custom-hand overlay, no seeded battlefield or outcomes',actions:0,triggerCommands:[],checks:[],screenshots:[],errors:[],maxStack:0};let app,page,proxy,bootstrap,shuttingDown=false;const children=[],fds=[];const credential={token:crypto.randomBytes(32).toString('base64url'),sessionId:crypto.randomUUID()};
if(reviewMixed)report.scenario='M4.9 actual mixed permanents; 60-card deck with restricted cards at one copy, external native Freeform/custom-hand QA and polling only; no seeded zones or outcomes';
if(reviewZones)report.scenario='Native M4.8 graveyard target/return, exile cast and library shuffle, external deck/custom-hand only; no seeded zones or outcomes';
if(reviewAttachments)report.scenario='Native visual-review witnesses: external deck/custom-hand overlay; real casting, attachments, counters and tapping; no seeded battlefield or outcomes';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=40000){const end=Date.now()+ms;while(Date.now()<end){try{const v=await fn();if(v)return v;}catch{}await delay(100);}throw Error(label);}
async function listening(port){return new Promise(resolve=>{const s=net.connect(port,'127.0.0.1');s.once('connect',()=>{s.destroy();resolve(true);});s.once('error',()=>resolve(false));});}
function launch(name,exe,args,cwd,env={}){const fd=fs.openSync(path.join(root,name+'.log'),'w');fds.push(fd);const child=spawn(exe,args,{cwd,env:{...process.env,...env},windowsHide:true,stdio:['pipe',fd,fd]});children.push({name,child,exe});return child;}
async function api(route,body){const response=await fetch('http://127.0.0.1:5274/api'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+bootstrap.automationToken,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(8000)});const value=await response.json();if(!response.ok){report.lastHttp={route,status:response.status,code:value.code,error:String(value.error??'').slice(0,200)};throw Error('Owned API '+route+' returned '+response.status);}return value;}
async function state(){return api('/xmage/state');}
async function current(){return until(async()=>{const s=await state();report.lastPoll={connection:s.connection,sequence:s.sequence,category:s.engine?.decision?.category,status:s.engine?.decision?.status,actions:s.actions?.length,reset:s.engine?.triggerOrdering?.resetPending};fs.writeFileSync(path.join(root,'poll-summary.json'),JSON.stringify({lastPoll:report.lastPoll,lastHttp:report.lastHttp}));if(s.engine?.decision?.status==='open'&&s.actions.length&&s.connection==='connected')return s;},'No fresh native player decision',45000);}
async function screen(name){const file=path.join(root,name+'.png');await page.screenshot({path:file});report.screenshots.push(file);}
async function submit(s,action){
 const d=s.engine.decision;
 assert.ok(s.actions.some(a=>a.id===action),'Only native-offered actions');await page.waitForFunction(id=>{const panel=document.querySelector('.decision-controls');return panel?.dataset.decisionId===id&&panel.dataset.decisionStatus==='open'&&panel.getAttribute('aria-busy')!=='true';},s.engine.decision.id,{timeout:15000});
 await revealNativeAction(page,action);const receipt=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/xmage/commands',{timeout:12000});receipt.catch(()=>{});const cardControl=action.startsWith('uuid:')?page.locator('mtgo-battlefield-zones button[data-card-action='+JSON.stringify(action.slice(5))+']'):null;if(cardControl&&await cardControl.count()){await cardControl.first().scrollIntoViewIfNeeded();if(reviewMixed&&!report.nativeContextAction&&d.category==='priority'&&s.cards.some(c=>c.id===action.slice(5)&&c.zone==='battlefield')){const host=cardControl.first().locator('..');await host.locator('article').click({button:'right'});const menu=host.getByRole('menu',{name:'Current card offer',exact:true});await menu.waitFor();await page.waitForTimeout(300);await menu.getByRole('menuitem').first().click({timeout:8000});report.nativeContextAction={id:action.slice(5),decisionId:d.id,revision:d.revision,heldMs:300};}else await cardControl.first().click({timeout:8000});report.cardClicks=(report.cardClicks??0)+1;}else await page.locator('button[data-action-id='+JSON.stringify(action)+']').last().click({timeout:8000});const response=await receipt,result=await response.json();assert.equal(result.accepted,true,result.error);report.actions++;
 await until(async()=>{const n=await state();return n.engine?.decision?.id!==s.engine.decision.id||n.engine?.decision?.status!=='open'?n:null;},'Native command was not observed',16000);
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
 await page.reload();await page.waitForFunction(()=>/XMage (ready|connected)/.test(document.body.textContent)||!!document.querySelector('.decision-controls'),{},{timeout:30000});if(await page.locator('.home-primary').isVisible())await page.getByRole('navigation',{name:'Main navigation',exact:true}).getByRole('button',{name:'Match',exact:true}).click();
}
try{
 for(const port of [4200,5274,5280,17181,17182])assert.equal(await listening(port),false,'Reserved test port already used: '+port);
 fs.cpSync(path.join(assets,'engine/server'),engine,{recursive:true});fs.mkdirSync(path.join(engine,'db'),{recursive:true});fs.copyFileSync(path.join(process.env.TEMP,'mtgonext-xmage-1.4.63v2/server/db/cards.h2.mv.db'),path.join(engine,'db/cards.h2.mv.db'));
 const privateRoot=path.join(data,'xmage-private');fs.mkdirSync(privateRoot,{recursive:true});execFileSync('icacls.exe',[privateRoot,'/inheritance:r','/grant:r',process.env.USERDOMAIN+'\\'+process.env.USERNAME+':(OI)(CI)F'],{stdio:'ignore',windowsHide:true});fs.writeFileSync(path.join(privateRoot,'credentials.json'),JSON.stringify(credential));
 const overlay=path.join(root,'fixture-classes');fs.mkdirSync(overlay,{recursive:true});execFileSync('javac.exe',['-encoding','UTF-8','-classpath',path.join(assets,'bridge/mtgonext-bridge.jar')+';'+path.join(engine,'lib/*'),'-d',overlay,path.resolve(reviewMixed?'spikes/xmage/m49-mixed-fixture/RulesFixtures.java':reviewZones?'spikes/xmage/m48-zone-fixture/RulesFixtures.java':reviewAttachments?'spikes/xmage/windows-review-fixture/RulesFixtures.java':'spikes/xmage/tapping-fixture/RulesFixtures.java')],{windowsHide:true});
 if(reviewMixed)execFileSync('javac.exe',['-encoding','UTF-8','-classpath',overlay+';'+path.join(assets,'bridge/mtgonext-bridge.jar')+';'+path.join(engine,'lib/*'),'-d',overlay,path.resolve('spikes/xmage/m49-mixed-fixture/M49DeckValidation.java')],{windowsHide:true});
 const java=path.join(assets,'java/bin/java.exe'),jar=path.join(assets,'bridge/mtgonext-bridge.jar'),common=['--add-opens=java.base/java.io=ALL-UNNAMED','-Djava.awt.headless=true','-Dfile.encoding=UTF-8','-Dh2.bindAddress=127.0.0.1','-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216','-Dorg.apache.commons.collections.enableUnsafeSerialization=false','-cp',overlay+';'+jar+';'+path.join(engine,'lib/*')];
 if(reviewMixed){const validationArgs=[...common];validationArgs[validationArgs.length-1]+=';'+path.join(engine,'plugins/*');const output=execFileSync(java,validationArgs.concat('M49DeckValidation'),{cwd:engine,windowsHide:true,encoding:'utf8',timeout:90000});const line=output.split(/\r?\n/).find(l=>l.startsWith('MTGONEXT_M49_DECK '));assert.ok(line,'Native mixed deck validation output missing');report.deckValidation=JSON.parse(line.slice('MTGONEXT_M49_DECK '.length));fs.writeFileSync(path.join(root,'native-deck-validation.json'),JSON.stringify(report.deckValidation,null,2));}
 launch('engine',java,common.concat('LocalServer'),engine);await until(()=>listening(17181),'Native server did not start',120000);
 launch('bridge',java,common.concat('HeadlessBridge'),engine,{MTGONEXT_BRIDGE_TOKEN:credential.token,MTGONEXT_BRIDGE_SESSION:credential.sessionId,MTGONEXT_BRIDGE_SCENARIO:'m27-payment',MTGONEXT_PLAYER_MODE:'0'});await until(()=>listening(5280),'Native fixture bridge did not start',90000);
 launch('backend',path.join(assets,'backend/MtgoNext.Host.exe'),['--AppDataRoot',data],path.join(assets,'backend'));const accessFile=path.join(data,'app-private/access.json');await until(()=>fs.existsSync(accessFile),'Backend bootstrap missing',90000);bootstrap=JSON.parse(fs.readFileSync(accessFile,'utf8'));await current();

 const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
 app=await _electron.launch({executablePath:pkg.executable,args:['--multiplayer','--qa-data-root='+path.join(root,'desktop')],env,timeout:180000});page=await app.firstWindow();await page.getByRole('navigation',{name:'Main navigation',exact:true}).waitFor({timeout:120000});

 page.on('pageerror',e=>report.errors.push(e.message));await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setSize(1720,1080);w.webContents.setBackgroundThrottling(false);w.show();w.focus();});await connectOwnedQaTransport();await page.locator('.decision-controls').waitFor({timeout:30000});
 if(reviewMixed||reviewAttachments||reviewZones)await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1920,1080));
 const witness={};report.witness=witness;const usedAttacks=new Set();let icyRequested=false;
 async function pose(c,s,label){await page.waitForFunction(([id,tapped])=>{const e=document.querySelector('article[data-object-id="'+id+'"]');return e?.classList.contains('tapped')===tapped;},[c.id,c.tapped],{timeout:12000});const element=page.locator('article[data-object-id="'+c.id+'"]');await element.scrollIntoViewIfNeeded();await page.waitForTimeout(220);const result=await element.evaluate(e=>({matrix:getComputedStyle(e).transform,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,label:e.querySelector('.inspect-trigger').getAttribute('aria-label'),description:document.getElementById(e.querySelector('.inspect-trigger').getAttribute('aria-describedby'))?.textContent}));assert.equal(result.matrix,c.tapped?'matrix(0, 1, -1, 0, 0, 0)':'matrix(1, 0, 0, 1, 0, 0)');assert.equal(result.description,(c.tapped?'Tapped':'Untapped')+' permanent');witness[label]={id:c.id,name:c.name,sequence:s.sequence,turn:s.turn,nativeTapped:c.tapped,...result};await screen(label);}
 const deadline=Date.now()+(reviewMixed?5:8)*60000;
 while(Date.now()<deadline){
  const s=await current(),d=s.engine.decision,me=s.engine.playerId,own=s.cards.filter(c=>c.controller===me&&c.zone==='battlefield'),get=name=>own.find(c=>c.name===name),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=s.cards.filter(c=>c.owner===me&&c.zone==='hand'),plains=get('Plains'),goblin=get('Raging Goblin'),angel=get('Serra Angel'),icy=get('Icy Manipulator');
  const attacks=id=>s.combat?.some(g=>g.attackers.includes(id));
  if(reviewMixed){if(await mixedReview.step({s,page,submit,screen,report,resize:async(w,h)=>{await app.evaluate(({BrowserWindow},size)=>BrowserWindow.getAllWindows()[0].setContentSize(...size),[w,h]);await page.waitForTimeout(300);}}))break;await delay(150);continue;}
  if(reviewZones){if(await zoneReview.step({s,page,submit,screen,report}))break;await delay(200);continue;}
  if(reviewAttachments){
   const worker=get('Arcbound Worker'),equipment=get('Bonesplitter'),aura=get('Holy Strength');
   const attached=worker&&equipment?.attachedTo===worker.id&&aura?.attachedTo===worker.id&&Object.values(worker.counters??{}).some(v=>v>0);
   if(attached&&!witness.attachments){await page.waitForTimeout(250);await screen('native-attachments-counters');witness.attachments={gameId:s.gameId,sequence:s.sequence,worker:worker.id,equipment:equipment.id,aura:aura.id,counters:worker.counters};}
   if(attached&&worker.tapped&&s.stack.length===0){await pose(worker,s,'native-tapped-attachments-counters');report.reviewSnapshot=s;report.reviewGeometry=await page.evaluate(()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio}));report.checks.push('Native Arcbound Worker counter, cast Aura, equipped Equipment, and Icy Manipulator tap remain associated by exact native IDs');break;}
   let action;const pass=s.actions.find(a=>a.id==='boolean:false')?.id;
   if(d.category==='priority'){
    const available=name=>hand.find(c=>c.name===name&&offered(c));
    const next=!get('Plains')?available('Plains'):hand.find(c=>/^Mox /.test(c.name)&&offered(c))??['Sol Ring','Arcbound Worker','Holy Strength','Bonesplitter','Icy Manipulator'].filter(name=>!get(name)).map(available).find(Boolean);
    action=offered(next)?.id;
    if(!action&&worker&&equipment&&equipment.attachedTo!==worker.id)action=offered(equipment)?.id;
    if(!action&&attached&&icy&&!icy.tapped)action=offered(icy)?.id;
    action??=pass;
   }else if(d.category==='mana'){
    const white=s.scenario.includes('{W}');action=s.actions.find(a=>a.id.toLowerCase()===(white?'mana:white':'mana:colorless'))?.id;
    action??=white?offered(own.find(c=>!c.tapped&&['Plains','Mox Pearl'].includes(c.name)&&offered(c)))?.id:s.actions.find(a=>a.id.startsWith('mana:'))?.id;
    action??=offered(own.find(c=>!c.tapped&&['Plains','Mox Pearl','Mox Ruby','Sol Ring'].includes(c.name)&&offered(c)))?.id;
   }else if(d.category==='target')action=/starting player/i.test(s.scenario)?s.actions.find(a=>a.id==='uuid:'+me)?.id:offered(worker)?.id??pass;
   else if(d.category==='ability'||d.category==='choice')action=s.actions.find(a=>/Equip|Add.*\{C\}/i.test(a.label))?.id??s.actions[0]?.id;
   else if(d.category==='question')action=/Mulligan|discard/i.test(s.scenario)?pass:s.actions.find(a=>a.id==='boolean:true')?.id??pass;
   else if(d.category==='attackers'||d.category==='blockers')action=pass;
   else throw Error('Unobserved review native decision: '+d.category+' '+s.scenario);
   assert.ok(action,'No exact native review offer: '+s.scenario);report.lastDecision={category:d.category,prompt:s.scenario,turn:s.turn,action};await submit(s,action);await delay(200);continue;
  }
  if(plains?.tapped&&!witness.landMana)await pose(plains,s,'landMana');
  if(goblin?.tapped&&attacks(goblin.id)&&!witness.normalAttack)await pose(goblin,s,'normalAttack');
  if(s.activePlayer===me&&s.turn>=3&&plains&&!plains.tapped&&goblin&&!goblin.tapped&&witness.landMana&&witness.normalAttack&&!witness.untapStep){await pose(plains,s,'untapStep');await pose(goblin,s,'creatureUntap');}
  if(angel&&!angel.tapped&&attacks(angel.id)&&!witness.vigilanceAttack)await pose(angel,s,'vigilanceAttack');
  if(icy?.tapped&&icyRequested&&!witness.activatedTapCost)await pose(icy,s,'activatedTapCost');
  if(angel?.tapped&&icyRequested&&s.stack.length===0&&!witness.forcedTap)await pose(angel,s,'forcedTap');
  if(['landMana','normalAttack','untapStep','creatureUntap','vigilanceAttack','activatedTapCost','forcedTap'].every(k=>witness[k])){report.checks.push('Actual native land mana, attacking tap, vigilance, tap-cost activated ability, forced tapping and untap step all match whole-card DOM pose');break;}
  let action;const pass=s.actions.find(a=>a.id==='boolean:false')?.id;
  if(d.category==='question')action=/Mulligan|discard/i.test(s.scenario)?pass:s.actions.find(a=>a.id==='boolean:true')?.id??pass;
  else if(d.category==='priority'){
   if(s.activePlayer===me&&s.stack.length===0&&/PRECOMBAT_MAIN|Precombat Main|Main Phase/.test(s.phase)){
    const available=name=>hand.find(c=>c.name===name&&offered(c));
    const land=!plains?available('Plains'):null;
    const mana=hand.find(c=>c.name.startsWith('Mox ')&&offered(c));
    const desired=!angel?available('Serra Angel'):!icy?available('Icy Manipulator'):!goblin?available('Raging Goblin'):null;
    action=offered(land??mana??desired)?.id;
   }
   if(!action&&witness.vigilanceAttack&&!icyRequested&&icy&&!icy.tapped&&offered(icy)){action=offered(icy).id;icyRequested=true;}
   action??=pass;
  }else if(d.category==='mana'){
   const color=s.scenario.includes('{R}')?'red':s.scenario.includes('{U}')?'blue':s.scenario.includes('{W}')?'white':null;
   const colors=s.actions.filter(a=>a.id.startsWith('mana:'));action=colors.find(a=>a.id.toLowerCase()==='mana:'+color)?.id;
   const first=color==='red'?['Mox Ruby']:color==='blue'?['Mox Sapphire']:color==='white'?['Plains','Mox Pearl']:[];
   if(!action)for(const name of first){const source=own.find(c=>c.name===name&&!c.tapped&&offered(c));if(source){action=offered(source).id;break;}}
   if(!action){action=colors[0]?.id;if(!action){const source=own.find(c=>!c.tapped&&['Plains','Mox Pearl','Mox Ruby','Mox Sapphire'].includes(c.name)&&offered(c));action=offered(source)?.id;}}
  }else if(d.category==='attackers'){
   const creature=[goblin,...(s.turn>=3?[angel]:[])].find(c=>offered(c)&&!usedAttacks.has(s.turn+'/'+c.id));if(creature){usedAttacks.add(s.turn+'/'+creature.id);action=offered(creature).id;}else action=pass;
  }else if(d.category==='target'){
   if(/starting player/i.test(s.scenario))action=s.actions.find(a=>a.id==='uuid:'+me)?.id;
   else if(/discard/i.test(s.scenario))action=s.actions.find(a=>a.id.startsWith('uuid:')&&!d.selectedObjects?.includes(a.id.slice(5)))?.id??pass;
   else if(icyRequested&&angel&&offered(angel))action=offered(angel).id;
   else action=s.actions.find(a=>s.players.some(p=>p.id!==me&&a.id==='uuid:'+p.id))?.id??s.actions.find(a=>a.id.startsWith('uuid:'))?.id??pass;
  }else if(d.category==='ability'||d.category==='choice')action=s.actions[0]?.id;
  else if(d.category==='blockers')action=pass;
  else throw Error('Unobserved native decision: '+d.category+' '+s.scenario);
  assert.ok(action,'No current native offer for '+d.category+' '+s.scenario);report.lastDecision={category:d.category,prompt:s.scenario,phase:s.phase,turn:s.turn,action};await submit(s,action);await delay(180);
  fs.writeFileSync(path.join(root,'progress.json'),JSON.stringify({actions:report.actions,witness:Object.keys(witness),lastDecision:report.lastDecision}));
 }
 assert.ok(reviewMixed?report.mixedWitness?.complete:reviewZones?report.zoneWitness?.complete:reviewAttachments?witness['native-tapped-attachments-counters']:witness.forcedTap,'Targeted native scenario did not finish within its bound');assert.deepEqual(report.errors,[]);report.passed=true;
}catch(error){report.passed=false;report.error=String(error.message).split('\n')[0];report.failureDetail=String(error.message).slice(0,12000);process.exitCode=1;if(page)await screen('failure').catch(()=>{});if(reviewMixed)try{report.failureSnapshot=await state();}catch{} }
finally{
 shuttingDown=true;if(page)await page.unrouteAll({behavior:'wait'}).catch(()=>{});
 if(app)await app.evaluate(({app})=>app.exit(0)).catch(()=>{});if(proxy){proxy.closeAllConnections();await new Promise(r=>proxy.close(r));}
 // Only explicitly owned fixture processes, with retained exact executable/PID, are stopped.
 const bridge=children.find(p=>p.name==='bridge');if(bridge&&bridge.child.exitCode===null)await fetch('http://127.0.0.1:5280/shutdown',{method:'POST',headers:{Authorization:'Bearer '+credential.token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)}).catch(()=>{});await delay(1500);
 report.ownedProcessCleanup=[];for(const entry of children.slice().reverse()){const alive=entry.child.exitCode===null;if(alive)entry.child.kill();report.ownedProcessCleanup.push({name:entry.name,pid:entry.child.pid,explicitStop:alive});}for(const fd of fds)fs.closeSync(fd);
 report.finished=new Date().toISOString();fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2));fs.writeFileSync(reviewMixed?'.local/m49-native-current.json':'.local/tapping-native-current.json',JSON.stringify({root,result:path.join(root,'report.json'),passed:report.passed}));console.log(JSON.stringify({passed:report.passed,root,actions:report.actions,maxStack:report.maxStack,error:report.error}));
}
