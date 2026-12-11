// External visual-review QA only. Never packaged or enabled in Player Mode.
// Uses the unchanged Windows portable UI and its ordinary offline/SSE transport.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {qaPackage} from './qa-package.mjs';
import {choose} from './m39-gameplay-qa.mjs';
import {revealNativeAction} from './native-ui.mjs';
import {recordTable} from './m48-recording.mjs';

const pkg=qaPackage('.local/tapping-package.json');
const commander=process.argv.includes('--commander')||process.argv.includes('--commander-two'),playerCount=process.argv.includes('--commander-two')?2:4,openingOnly=process.argv.includes('--opening-only');
const libraryOnly=process.argv.includes('--library-only'),sideboardOnly=process.argv.includes('--sideboard-only');
const root=path.resolve('.local/m49',`${libraryOnly?'library':commander?'commander-'+playerCount:'constructed'}-${Date.now()}`);
fs.mkdirSync(root,{recursive:true});
const env={...process.env};
for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];
env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const report={started:new Date().toISOString(),root,version:pkg.version,archiveSha256:pkg.sha256,
  transport:'Windows M4.9 portable, ordinary offline backend/bridge/XMage and production SSE; isolated QA profile. Source preview artifacts are explicitly identified by their pointer/hash.',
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
async function navigate(name){if(await page.getByRole('button',{name:'Open table navigation',exact:true}).isVisible())await page.getByRole('button',{name:'Open table navigation',exact:true}).click();await page.getByRole('navigation',{name:'Main navigation',exact:true}).getByRole('button',{name,exact:true}).click();}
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
   assert.ok(!['unsupported','unknown','failed','disconnected'].includes(s.engine?.decision?.status),'Usable native decision');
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
 const receipt=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/xmage/commands',{timeout:15000});receipt.catch(()=>{});
 // No automatic retries: a timeout/uncertain receipt terminates this review run.
 const physical=a.id.startsWith('uuid:')?page.locator('button[data-card-action='+JSON.stringify(a.id.slice(5))+']'):null;
 const command=page.locator('button[data-command-action-id='+JSON.stringify(a.id)+']'),inputStarted=performance.now();let surface='decision';
 if(physical&&await physical.count()){surface='card';await physical.first().click({timeout:12000});}
 else if(await command.count()){surface='command-zone';await command.first().click({timeout:12000});}
 else await page.locator('button[data-action-id='+JSON.stringify(a.id)+']').last().click({timeout:12000});
 const response=await receipt,r=await response.json();assert.equal(r.accepted,true,r.error);
 report.commands.push({gameId:s.gameId,sequence:s.sequence,turn:s.turn,category:s.engine.decision.category,actionId:a.id,label:a.label,surface,inputCallToReceiptMs:Math.round(performance.now()-inputStarted)});
 if(report.commands.length%25===0)console.log(JSON.stringify({actions:report.commands.length,turn:s.turn,category:s.engine.decision.category}));
 save();await sleep(320);return ready(r.snapshot.sequence);
}
async function postButton(name,route){
 const response=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===route,{timeout:25000});response.catch(()=>{});
 await page.getByRole('button',{name,exact:true}).click();const r=await response;assert.equal(r.status(),200);const data=await r.json();assert.notEqual(data.accepted,false,data.error);return data;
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
try{
 for(const port of [4200,5274,5280,17181,17182])assert.equal(await listening(port),false,'Owned review requires free local port '+port);
 app=await _electron.launch({executablePath:pkg.executable,args:['--qa-data-root='+root],env,timeout:240000});page=await app.firstWindow();page.setDefaultTimeout(18000);
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)report.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
 page.on('request',r=>{if(r.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(new URL(r.url()).pathname))gamePosts++;});
 await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'),{},{timeout:220000});if(await page.locator('.home-primary').isVisible())await page.locator('.home-primary').click();await page.getByLabel('Gameplay source').waitFor({timeout:30000});
 await resize();assert.equal(gamePosts,0,'Player Mode never starts/plays automatically');
 report.shell=await app.evaluate(({app,BrowserWindow})=>({packaged:app.isPackaged,version:app.getVersion(),platform:process.platform,window:BrowserWindow.getAllWindows()[0].getBounds(),preferences:((p)=>({contextIsolation:p.contextIsolation,sandbox:p.sandbox,nodeIntegration:p.nodeIntegration,webSecurity:p.webSecurity}))(BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences())}));
 assert.equal(report.shell.packaged,true);assert.equal(report.shell.preferences.nodeIntegration,false);
 const decks=(await get('/decks')).decks;const starter=decks.find(d=>d.name==='Modern red starter');assert.ok(starter);
 if(!commander){
  if(!libraryOnly&&!process.argv.includes('--skip-library')){
  await navigate('Overview');await shot('main-menu');
  await navigate('Collection');await page.locator('[data-catalog-id]').first().waitFor({timeout:60000});
  await page.waitForFunction(()=>!document.querySelector('.catalog-filters button.primary')?.disabled);await shot('collection-loaded');
  await page.getByLabel('Search engine cards',{exact:true}).fill('Lightning Bolt');await page.getByLabel('Search engine cards',{exact:true}).press('Enter');
  await page.locator('[data-catalog-id]').filter({hasText:'Lightning Bolt'}).first().waitFor();await page.waitForFunction(()=>!document.querySelector('.catalog-filters button.primary')?.disabled);
  await shot('collection-lightning-bolt');
  await page.locator('[data-catalog-id]').filter({hasText:'Lightning Bolt'}).first().getByRole('button',{name:'Inspect Lightning Bolt',exact:true}).click();
  await page.getByLabel('Library card inspection',{exact:true}).waitFor();await shot('collection-inspection');
  }
  await navigate('Deckbuilder');await page.getByLabel('Library saved deck',{exact:true}).selectOption(starter.id);
  if(libraryOnly&&await page.getByLabel('Close library inspection',{exact:true}).isVisible())await page.getByLabel('Close library inspection',{exact:true}).click();
  await page.getByLabel('Edit deck name',{exact:true}).waitFor();await shot('deckbuilder');
  if(libraryOnly){await page.getByLabel('Mainboard Raging Goblin',{exact:true}).scrollIntoViewIfNeeded();await shot('deckbuilder-mainboard');await page.getByLabel('Sideboard Shatter',{exact:true}).scrollIntoViewIfNeeded();await shot('deckbuilder-sideboard');}
 }else{
  await navigate('Deckbuilder');await page.getByText('Import a deck list',{exact:true}).click();
  await page.getByLabel('Import deck name',{exact:true}).fill('Windows review Commander');await page.getByLabel('Import deck format',{exact:true}).selectOption('Commander');
  await page.getByLabel('Import engine deck text',{exact:true}).fill(fs.readFileSync('Docs/Examples/Commander/Goblins.txt','utf8'));
  report.importedDeck=await postButton('Import engine deck','/api/decks/import');
 }
 if(!libraryOnly){
 await navigate('Match');await page.locator('.match-lifecycle > details').filter({has:page.getByText('Deck library and new match',{exact:true})}).evaluate(e=>e.open=true);
 await page.getByLabel('Saved deck',{exact:true}).selectOption(commander?report.importedDeck.id:starter.id);
 await page.getByLabel('Match format',{exact:true}).selectOption(commander?'Commander':'Modern');
 if(commander)await page.getByLabel('Player count',{exact:true}).selectOption(String(playerCount));
 await shot('match-setup');await postButton('Validate deck and start match','/api/xmage/match');await closeManagement();
 let s=await ready();report.initialGame=s.gameId;
 const deadline=Date.now()+6*60000;
 while(!s.finished&&report.commands.length<260&&Date.now()<deadline){
  await observe(s);
  if(openingOnly&&s.engine.decision.category==='priority'&&s.cards.some(c=>c.zone==='battlefield'))break;
  if(commander&&s.turn>=(playerCount===4?8:5)&&s.cards.filter(c=>c.zone==='battlefield').length>=(playerCount===4?10:5))break;
  if(!commander&&s.turn>=8&&report.screenshots.some(x=>x.name==='combat-declared')&&report.screenshots.some(x=>x.name==='targeting'))break;
  if(s.engine.decision.category==='sideboard')break;
  let {a,amounts}=choose(policy,s);
  if(commander&&s.engine.decision.category==='priority'&&!s.stack.length){const command=s.cards.find(c=>c.zone==='command'&&c.controller===s.engine.playerId&&s.actions.some(a=>a.id==='uuid:'+c.id)&&!policy.attempted.has(s.gameId+':'+s.turn+':'+s.phase+':'+c.id));if(command){a=s.actions.find(a=>a.id==='uuid:'+command.id);policy.attempted.add(s.gameId+':'+s.turn+':'+s.phase+':'+command.id);}}
  s=await send(s,a,amounts);
 }
 if(commander||openingOnly){
  if(!s.finished)await shot(commander?playerCount+'-player-current-board':'opening-current-board',s,'Bounded native sample; no complete game claimed');
  report.checks.push('Native player-visible hand, physical zones and bounded offered gameplay; stopped before completion');
  if(!s.finished){await page.locator('details.match-management').evaluate(e=>e.open=true);await page.getByLabel('Confirm concession',{exact:true}).check();await postButton('Leave this match','/api/xmage/match');report.ownedTableTerminatedWithoutWinner=true;await closeManagement();}
 }else{
  if(!s.finished&&s.engine.decision.category!=='sideboard'){await concede();s=await ready();}
  if(!s.finished&&s.engine.decision.category==='sideboard'){
   await shot('sideboarding',s,'Fresh native sideboard after an explicitly conceded game; no natural full-match certification');
   s=await send(s,s.actions.find(a=>a.id==='sideboard'));
   while(!s.finished&&s.engine.decision.category!=='priority'&&report.commands.length<300){const {a,amounts}=choose(policy,s);s=await send(s,a,amounts);}
   if(!s.finished&&!sideboardOnly){await concede();s=await ready();}
  }
  if(s.finished){report.result={status:s.finished.status,result:s.finished.result,gameNumber:s.finished.gameNumber};await shot('match-completion',null,'Actual engine result; this review explicitly conceded games to capture the completion surface');}
  assert.ok(report.screenshots.some(x=>x.name==='sideboarding'),'Fresh native sideboard captured');
  if(sideboardOnly){assert.ok(!s.finished,'Bounded sideboard sample leaves game two alive');await shot('post-sideboard-opening',s);await page.locator('details.match-management').evaluate(e=>e.open=true);await page.getByLabel('Confirm concession',{exact:true}).check();await postButton('Leave this match','/api/xmage/match');report.ownedTableTerminatedWithoutWinner=true;await closeManagement();report.checks.push('One disclosed game concession opens native sideboarding; manual confirmation reaches game two, then owned table closure without a match winner');}
  else assert.ok(report.result,'Fresh native match-completion surface captured');
 }
 }
 assert.deepEqual(report.errors,[]);report.passed=true;
}catch(e){report.passed=false;report.error=e.stack;process.exitCode=1;console.error(e.stack);if(page)await shot('failure',last).catch(()=>{});}
finally{
 report.gamePosts=gamePosts;
 if(recording)try{report.recording=await recording.finish();}catch(e){report.recording={error:e.message};}
 if(app){await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1,checkboxChecked:false});}).catch(()=>{});await app.close().catch(async()=>{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});});}
 await sleep(2500);report.portsAfter=[];for(const port of [4200,5274,5280,17181,17182])if(await listening(port))report.portsAfter.push(port);
 report.finished=new Date().toISOString();save();console.log(JSON.stringify({passed:report.passed,root,captures:report.screenshots.length,actions:report.commands.length,portsAfter:report.portsAfter,error:report.error?.split('\n')[0]}));
}
