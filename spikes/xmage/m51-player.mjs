// External visual-review QA only. Never packaged or enabled in Player Mode.
// Uses the unchanged Windows portable UI and its ordinary offline/SSE transport.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {qaPackage} from './qa-package.mjs';
import {choose} from './m39-gameplay-qa.mjs';
import {revealNativeAction} from './native-ui.mjs';
import {recordTable} from './m48-recording.mjs';

const pkg=qaPackage('.local/m51-package.json');
const deckCases=JSON.parse(fs.readFileSync('Docs/Examples/M51/Decks.json','utf8'));
const filter=process.argv.find(a=>a.startsWith('--deck='))?.slice(7);
const cases=process.argv.includes('--validation-only')?[]:filter?deckCases.filter(d=>d.id===filter):deckCases;
const commander=process.argv.includes('--commander')||process.argv.includes('--commander-two'),playerCount=process.argv.includes('--commander-two')?2:4,openingOnly=process.argv.includes('--opening-only');
const libraryOnly=process.argv.includes('--library-only'),sideboardOnly=process.argv.includes('--sideboard-only');
const root=path.resolve('.local/m51',`${libraryOnly?'library':commander?'commander-'+playerCount:'constructed'}-${Date.now()}`);
fs.mkdirSync(root,{recursive:true});
const env={...process.env};
for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];
env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const report={started:new Date().toISOString(),root,version:pkg.version,archiveSha256:pkg.sha256,runnerSha256:crypto.createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex'),arguments:process.argv.slice(2),
  transport:'Windows M5.1 portable, ordinary offline backend/bridge/XMage and production SSE; isolated QA profile. Source preview artifacts are explicitly identified by their pointer/hash.',
  commander,libraryOnly,screenshots:[],commands:[],errors:[],httpErrors:[],readBackoff:[],checks:[],explicitConcessions:0};
const policy={index:0,attempted:new Set(),attacked:new Set()};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let app,page,last,gamePosts=0,recording;
function save(){fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2)+'\n');}
async function listening(port){return new Promise(resolve=>{const s=net.connect(port,'127.0.0.1');s.once('connect',()=>{s.destroy();resolve(true);});s.once('error',()=>resolve(false));});}
async function get(route){
 for(let attempt=0;attempt<4;attempt++){
  const r=await page.request.get('http://localhost:4200/api'+route);
  if([429,503].includes(r.status())&&attempt<3){report.readBackoff.push({route,status:r.status(),attempt,delay:300*(attempt+1)});await sleep(300*(attempt+1));continue;}
  if(r.status()===404)return null;
  if(r.status()!==200){report.lastReadError={route,status:r.status(),body:await r.text()};try{const credential=JSON.parse(fs.readFileSync(path.join(root,'xmage-private/credentials.json'),'utf8'));const raw=await fetch('http://127.0.0.1:5280/state',{headers:{Authorization:'Bearer '+credential.token},signal:AbortSignal.timeout(5000)});const s=await raw.json();report.failedProjection={status:raw.status,cards:s.cards?.filter(c=>c.zone!=='hand'),zones:s.zones,engine:s.engine,stack:s.stack};}catch(e){report.diagnosticError=e.message;}save();}
  assert.equal(r.status(),200,'Read '+route);return r.json();
 }
}
async function resize(width=1920,height=1080){
 await app.evaluate(({BrowserWindow},size)=>{const w=BrowserWindow.getAllWindows()[0];w.setContentSize(...size);w.webContents.setBackgroundThrottling(false);w.show();w.focus();},[width,height]);
 await sleep(350);
}
async function shot(name,state=null,note='Actual Windows portable application'){
 if(report.screenshots.some(x=>x.name===name))return;
 await page.mouse.move(4,4);await sleep(300);
 const geometry=await page.evaluate(()=>{
  const rect=s=>{const r=document.querySelector(s)?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height}:null;};
  return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,bodyWidth:document.body.scrollWidth,
   board:rect('mtgo-battlefield-zones'),rail:rect('.match-controls'),dock:rect('.decision-controls'),hud:rect('.live-hud'),hand:rect('.hand'),
   cards:[...document.querySelectorAll('article.game-card')].slice(0,80).map(e=>{const r=e.getBoundingClientRect();return {id:e.dataset.objectId,tapped:e.dataset.tapped,width:r.width,height:r.height,x:r.x,y:r.y};}),
   decisionId:document.querySelector('.decision-controls')?.dataset.decisionId??null,
   gameId:document.querySelector('.match-meta')?.dataset.gameId??null};
 });
 const file=path.join(root,name+'.png');
 await page.screenshot({path:file,fullPage:false,mask:[page.locator('input[type=password],input[readonly]')]});
 const row={name,file,at:new Date().toISOString(),note,geometry,
  ...(state?{native:{gameId:state.gameId,sequence:state.sequence,turn:state.turn,phase:state.phase,
   decision:state.engine?.decision?.category,decisionId:state.engine?.decision?.id,
   players:state.players.length,hand:state.cards.filter(c=>c.zone==='hand').length,
   battlefield:state.cards.filter(c=>c.zone==='battlefield').length,stack:state.stack.length}}:{})};
 report.screenshots.push(row);save();console.log(JSON.stringify({capture:name,width:geometry.width,height:geometry.height,turn:state?.turn}));
}
async function navigate(name){const target=page.getByRole('navigation',{name:'Main navigation',exact:true}).getByRole('button',{name,exact:true});const onScreen=await target.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&getComputedStyle(e).visibility!=='hidden';});if(!onScreen)await page.getByRole('button',{name:'Open table navigation',exact:true}).click();await target.click();}
async function ready(after=-1){
 const end=Date.now()+55000;
 while(Date.now()<end){
  const m=await get('/xmage/match');
  if(m?.status==='failed')throw Error(m.error);
  if(m?.status==='finished')return {finished:m};
  const s=await get('/xmage/state');
  if(s){last=s;
   assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.engine.playerId),'Authorized own hand only');
   assert.ok(!s.cards.some(c=>c.zone==='library'),'No library identities');
   if(['unsupported','unknown','failed','disconnected'].includes(s.engine?.decision?.status))throw Error('Native state '+s.engine.decision.status+': '+s.scenario+' '+s.engine.decision.nativeMethod);
   if(s.sequence>after&&s.engine?.decision?.status==='open'&&s.actions.length)return s;
  }
  await sleep(110);
 }
 throw Error('No current native decision: '+last?.scenario);
}
async function send(s,a,amounts=[]){
 assert.ok(a&&s.actions.some(x=>x.id===a.id),'Exact native offer required');
 await page.waitForFunction(([game,decision])=>document.querySelector('.match-meta')?.dataset.gameId===game&&document.querySelector('.decision-controls')?.dataset.decisionId===decision&&document.querySelector('.decision-controls')?.getAttribute('aria-busy')==='false',[s.gameId,s.engine.decision.id]);
 for(let i=0;i<amounts.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(String(amounts[i]));
 await revealNativeAction(page,a.id);
 for(const choice of a.choices?.length?[a]:[]){await page.getByLabel(choice.label,{exact:true}).selectOption(choice.choices[0].id);}
 const receipt=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/xmage/commands',{timeout:15000});receipt.catch(()=>{});
 // No automatic retries: a timeout/uncertain receipt terminates this review run.
 const physical=a.id.startsWith('uuid:')?page.locator('button[data-card-action='+JSON.stringify(a.id.slice(5))+']'):null;
 const command=page.locator('button[data-command-action-id='+JSON.stringify(a.id)+']'),inputStarted=performance.now();let surface='decision';
 if(physical&&await physical.count()){surface='card';await physical.first().click({timeout:12000});}
 else if(await command.count()){surface='command-zone';await command.first().click({timeout:12000});}
 else await page.locator('button[data-action-id='+JSON.stringify(a.id)+']').last().click({timeout:12000});
 const response=await receipt,r=await response.json();assert.equal(r.accepted,true,r.error);
 const source=s.cards.find(c=>'uuid:'+c.id===a.id)??s.engine.decision.candidates?.find(c=>'uuid:'+c.id===a.id);
 report.commands.push({gameId:s.gameId,sequence:s.sequence,turn:s.turn,category:s.engine.decision.category,actionId:a.id,label:a.label,nativeMethod:s.engine.decision.nativeMethod,prompt:s.scenario,detail:s.engine.decision.detail,selectedObjects:s.engine.decision.selectedObjects,source:source?{id:source.id,name:source.name,zone:source.zone,printingId:source.printingId,visible:source.visible}:null,choiceValue:a.choices?.[0]?.id,surface,inputCallToReceiptMs:Math.round(performance.now()-inputStarted)});
 if(report.commands.length%25===0)console.log(JSON.stringify({actions:report.commands.length,turn:s.turn,category:s.engine.decision.category}));
 save();await sleep(320);return ready(r.snapshot.sequence);
}
async function postButton(name,route){
 const response=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===route,{timeout:25000});response.catch(()=>{});
 const button=page.getByRole('button',{name,exact:true});if(name==='Check with XMage'){await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Check with XMage'&&!b.disabled));await button.scrollIntoViewIfNeeded();await button.focus();await button.press('Enter');}else await button.click();const r=await response;assert.equal(r.status(),200);const data=await r.json();assert.notEqual(data.accepted,false,data.error);return data;
}
async function closeManagement(){await page.locator('details.match-management[open]').evaluateAll(nodes=>nodes.forEach(e=>e.open=false));}
async function concede(){
 await page.locator('details.match-management').evaluate(e=>e.open=true);
 await page.getByLabel('Confirm concession',{exact:true}).check();await postButton('Concede this game','/api/xmage/match');
 report.explicitConcessions++;await closeManagement();await sleep(400);
}
async function observe(s){
 const category=s.engine.decision.category,bf=s.cards.filter(c=>c.zone==='battlefield');
 if(!commander&&!recording&&category==='priority'&&s.activePlayer===s.engine.playerId)recording=await recordTable(page,root);
 if(s.scenario.startsWith('GAME_ASK: Mulligan'))await shot('opening-hand-mulligan',s);
 if(category==='priority'&&bf.length>0){
  await shot('early-battlefield',s);
  if(!report.responsive){report.responsive=true;for(const size of [[1366,768],[2560,1440]]){await resize(...size);await shot('priority-'+size[0],s,'Same native decision; only window content dimensions changed');}await resize();}
 }
 if(category==='mana')await shot('mana-payment',s);
 if(category==='target'&&!/starting player|discard/i.test(s.scenario))await shot('targeting',s);
 if(category==='attackers'&&bf.some(c=>c.types?.includes('CREATURE')))await shot('combat-selection',s);
 if(s.combat?.some(c=>c.attackers.length))await shot('combat-declared',s);
 if(s.stack.length)await shot('stack-interaction',s);
 if(bf.some(c=>c.tapped))await shot('tapped-permanents',s);
 if(bf.length>=(commander?10:7))await shot('developed-battlefield',s);
 if(bf.some(c=>c.attachedTo))await shot('native-attachments',s);
 if(bf.some(c=>Object.values(c.counters??{}).some(v=>v>0)))await shot('native-counters',s);
 if(commander)await shot(playerCount+'-player-opening',s);
 const graves=s.cards.filter(c=>c.zone==='graveyard'&&c.owner===s.engine.playerId&&c.visible);
 if(graves.length&&!report.screenshots.some(x=>x.name==='graveyard-gallery')){const before=gamePosts;await page.locator('button.physical-pile[data-zone=graveyard][data-zone-owner='+JSON.stringify(s.engine.playerId)+']').click();await page.getByRole('region',{name:'Zone viewer',exact:true}).waitFor();await shot('graveyard-gallery',s);assert.equal(gamePosts,before,'Zone inspection never submits a native response');await page.getByRole('button',{name:'Close zone viewer',exact:true}).click();}
}
async function importCase(d){
 await navigate('Deckbuilder');if(!await page.getByLabel('Import engine deck text',{exact:true}).isVisible())await page.getByText('Import a deck list',{exact:true}).click();
 const lines=[];for(const [name,qty] of Object.entries(d.main??{})){
  if(d.textStyle==='xmage'){const r=await page.request.post('http://localhost:4200/api/cards/search',{headers:{Origin:'http://localhost:4200'},data:{search:name,source:'xmage',limit:200}});assert.equal(r.status(),200);const c=(await r.json()).items.find(c=>c.name===name);assert.ok(c,'Exact native printing for '+name);lines.push(qty+' ['+c.setCode.toUpperCase()+':'+c.collectorNumber+'] '+name);}
  else lines.push(qty+(d.textStyle==='archidekt'?'x ':' ')+name+(d.textStyle==='archidekt'?' [Mainboard] ^Test,#008800^':d.textStyle==='moxfield'?' *F*':''));
 }
 const text=d.file?fs.readFileSync(d.file,'utf8'):(d.syntax==='mtgo'?'':d.textStyle==='xmage'?'NAME:'+d.name+'\n':'Deck\n')+lines.join('\n')+(d.sideboard?(d.syntax==='mtgo'?'\n\n':'\nSideboard\n')+Object.entries(d.sideboard).map(([n,q])=>q+' '+n).join('\n'):'');
 await page.getByLabel('Deck import syntax',{exact:true}).selectOption(d.syntax??'auto');
 await page.getByLabel('Import deck name',{exact:true}).fill(d.name);await page.getByLabel('Import deck format',{exact:true}).selectOption(d.format);await page.getByLabel('Import engine deck text',{exact:true}).fill(text);
 await postButton('Review import','/api/decks/review');await page.getByRole('region',{name:'Deck import review'}).waitFor();
 const reviewText=await page.getByRole('region',{name:'Deck import review'}).innerText();assert.ok(reviewText.includes('Ready to import'),reviewText);
 if(d.id===cases[0]?.id)await shot('import-review',null,'Actual import recognition, not native legality');
 const saved=await postButton('Import engine deck','/api/decks/import');await page.getByRole('button',{name:'Check with XMage',exact:true}).waitFor();
 const check=await postButton('Check with XMage','/api/decks/validate');
 report.decks??=[];const entry={id:d.id,name:d.name,format:d.format,syntax:d.syntax??'auto',savedDeckId:saved.id,revision:saved.revision,text,validation:check.validation,firstCommand:report.commands.length,screenshots:[]};report.decks.push(entry);save();
 entry.validationOnly=!!d.expectedInvalid;
 await shot(d.id+'-native-legality',null,'Native read-only validation of exact imported revision');assert.equal(check.validation.valid,!d.expectedInvalid,check.validation.error);
 return entry;
}
async function endOwned(){
 await page.locator('details.match-management').evaluate(e=>e.open=true);await page.getByLabel('Confirm concession',{exact:true}).check();await postButton('Leave this match','/api/xmage/match');await closeManagement();await sleep(450);
}
try{
 for(const port of [4200,5274,5280,17181,17182])assert.equal(await listening(port),false,'Owned QA requires free local port '+port);
 app=await _electron.launch({executablePath:pkg.executable,args:['--qa-data-root='+root],env,timeout:240000});page=await app.firstWindow();page.setDefaultTimeout(20000);
 page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'){report.postTrace??=[];report.postTrace.push({at:new Date().toISOString(),path:new URL(r.url()).pathname});if(/\/api\/xmage\/(commands|match|sideboard)$/.test(new URL(r.url()).pathname))gamePosts++;}});
 await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'),{},{timeout:220000});await resize();
 if(await page.locator('.home-primary').isVisible())await page.locator('.home-primary').click();await page.getByLabel('Gameplay source').waitFor();assert.equal(gamePosts,0,'No Player Mode automation');
 report.shell=await app.evaluate(({app})=>({packaged:app.isPackaged,version:app.getVersion()}));assert.equal(report.shell.packaged,true);
 assert.equal(report.shell.version,'0.22.0-alpha.1');
 const unauthorized=await fetch('http://127.0.0.1:5280/validate-deck',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(unauthorized.status,401);report.checks.push('Native preflight without the private per-launch credential is denied');
 await navigate('Deckbuilder');await page.getByText('Import a deck list',{exact:true}).click();
 await page.getByLabel('Import engine deck text',{exact:true}).fill('0 Mountain\n1 Not A Real MTGO Next Card\n1 Lightning Bolt (M11) 99999\n1 Mountain (M10)');
 const beforeReview=(await get('/decks')).decks.length,negative=await postButton('Review import','/api/decks/review');assert.equal(negative.canImport,false);assert.ok(negative.issues.filter(i=>i.severity==='error').length>=3);assert.equal(await page.getByRole('button',{name:'Import engine deck',exact:true}).isDisabled(),true);assert.equal((await get('/decks')).decks.length,beforeReview);await shot('import-actionable-errors');
 // Reset disclosure so importCase opens it consistently.
 await page.getByText('Import a deck list',{exact:true}).click();
 for(const d of [
  {id:'size-rejected',name:'M51 native short deck',format:'Modern',expectedInvalid:true,main:{Mountain:59}},
  {id:'sideboard-rejected',name:'M51 native sideboard error',format:'Modern',expectedInvalid:true,main:{Mountain:60},sideboard:{Forest:16}},
  {id:'format-legality-rejected',name:'M51 native format rejection',format:'Modern',expectedInvalid:true,main:{Mountain:59,'Black Lotus':1}},
  {id:'commander-role-rejected',name:'M51 missing commander',format:'Commander',expectedInvalid:true,main:{Forest:100}}
 ]){await importCase(d);await page.getByText('Import a deck list',{exact:true}).click();}
 for(const d of cases){
  const entry=await importCase(d);await navigate('Match');await page.locator('.match-lifecycle > details').filter({has:page.getByText('Deck library and new match',{exact:true})}).evaluate(e=>e.open=true);
  await page.getByLabel('Saved deck',{exact:true}).selectOption(entry.savedDeckId);await page.getByLabel('Match format',{exact:true}).selectOption(d.format);
  if(d.format==='Commander')await page.getByLabel('Player count',{exact:true}).selectOption('2');
  await postButton('Validate deck and start match','/api/xmage/match');await closeManagement();let s=await ready();entry.gameId=s.gameId;
  const policy={index:0,attempted:new Set(),attacked:new Set()},deadline=Date.now()+180000;const captured=new Set(),manaAttempts=new Map();
  try{
   while(!s.finished&&report.commands.length-entry.firstCommand<(d.maxActions??100)&&Date.now()<deadline){
    const cat=s.engine.decision.category;if(!captured.has(cat)&&['choice','ability','amount','mana','triggerOrder','target'].includes(cat)&&!s.scenario.includes('Select a starting player')){captured.add(cat);await shot(d.id+'-'+cat,s);if(cat==='mana'&&await page.locator('details.decision-help > summary').isVisible()){await page.locator('details.decision-help > summary').click();await shot(d.id+'-mana-help',s,'Manual native payment explanation; no extra command');await page.locator('details.decision-help > summary').click();}}
    if(s.turn>=(d.maxTurn??5)&&s.engine.decision.category==='priority')break;
    let {a,amounts}=choose(policy,s);
    // External QA only: never repeat an ineffective pool/source selection against an unchanged native cost/state.
    // This cycles exact offered controls; it is not a mana solver and never alters production payment behavior.
    if(cat==='mana'){
     const key=JSON.stringify([s.gameId,s.scenario,s.players.find(p=>p.id===s.engine.playerId)?.mana,s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId).map(c=>[c.id,c.tapped])]);
     const tried=manaAttempts.get(key)??new Set();manaAttempts.set(key,tried);
     a=s.actions.find(a=>a.id.startsWith('mana:')&&!tried.has(a.id))??s.actions.find(a=>a.id.startsWith('uuid:')&&!tried.has(a.id))??s.actions.find(a=>a.id==='boolean:true'&&!tried.has(a.id))??s.actions.find(a=>a.id==='boolean:false'&&!tried.has(a.id));
     if(!a)throw Error('External QA exhausted distinct native mana offers without state progress; no action was replayed');tried.add(a.id);
    }
    const offeredHand=s.cards.filter(c=>c.zone==='hand'&&s.actions.some(a=>a.id==='uuid:'+c.id));
    if(d.id==='aggro'&&cat==='priority'&&!s.stack.length&&!entry.holdRequested&&offeredHand.length>=2&&s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId&&c.types.includes('LAND')&&!c.tapped).length>=2&&a?.id.startsWith('uuid:')){await page.getByLabel('Hold priority after this play',{exact:true}).check();entry.holdRequested={sequence:s.sequence,actionId:a.id};}
    if(d.id==='aggro'&&entry.holdRequested&&cat==='priority'&&s.stack.length&&s.priorityPlayer===s.engine.playerId){entry.heldPriorityWitness??={sequence:s.sequence,stack:s.stack.map(x=>x.id)};if(!entry.selfResponseSelected){const instant=offeredHand.find(c=>c.types.includes('INSTANT'));if(instant){a=s.actions.find(a=>a.id==='uuid:'+instant.id);entry.selfResponseSelected={sequence:s.sequence,actionId:a.id};}}}
    if(d.format==='Commander'&&s.engine.decision.category==='priority'&&!s.stack.length){const c=s.cards.find(c=>c.zone==='command'&&c.controller===s.engine.playerId&&s.actions.some(a=>a.id==='uuid:'+c.id)&&!policy.attempted.has(s.gameId+':'+s.turn+':'+s.phase+':'+c.id));if(c){a=s.actions.find(a=>a.id==='uuid:'+c.id);policy.attempted.add(s.gameId+':'+s.turn+':'+s.phase+':'+c.id);}}
    s=await send(s,a,amounts);
   }
   entry.lastTurn=s.turn;entry.boundedPlay=true;entry.callbacks=[...new Set(report.commands.slice(entry.firstCommand).map(c=>c.nativeMethod))];entry.actions=report.commands.length-entry.firstCommand;await shot(d.id+'-current-table',s,'Bounded ordinary-deck play; no full-match or every-card certification');
  }catch(error){entry.blocker={message:error.message,scenario:last?.scenario,nativeMethod:last?.engine?.decision?.nativeMethod,category:last?.engine?.decision?.category,status:last?.engine?.decision?.status,sequence:last?.sequence};await shot(d.id+'-blocker',last);}
  await endOwned();entry.ownedTableClosedWithoutWinner=true;save();
 }
 assert.deepEqual(report.errors,[]);report.passed=report.decks.every(d=>d.validationOnly?!d.validation.valid:d.validation.valid&&d.boundedPlay&&!d.blocker);if(!report.passed)process.exitCode=1;
}catch(e){report.passed=false;report.error=e.stack;process.exitCode=1;console.error(e.stack);if(page)await shot('failure',last).catch(()=>{});}
finally{
 report.gamePosts=gamePosts;if(app){await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1,checkboxChecked:false});}).catch(()=>{});await app.close().catch(async()=>{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});});}
 await sleep(2500);report.portsAfter=[];for(const port of [4200,5274,5280,17181,17182])if(await listening(port))report.portsAfter.push(port);report.finished=new Date().toISOString();save();console.log(JSON.stringify({passed:report.passed,root,captures:report.screenshots.length,actions:report.commands.length,portsAfter:report.portsAfter,error:report.error?.split('\n')[0]}));
}
