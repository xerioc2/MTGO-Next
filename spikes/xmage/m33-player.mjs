import {revealNativeAction} from './native-ui.mjs';
// External QA only. Never packaged. Every player command clicks a current native-offered control.
import {spawn} from 'node:child_process';
import {observeVisual} from './visual-observer.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {qaPackage} from './qa-package.mjs';const pkg=qaPackage('.local/m33-package.json');
const root=path.resolve('.local/m33-gameplay-qa',new Date().toISOString().replaceAll(/[:.]/g,'-'));fs.mkdirSync(root,{recursive:true});
const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const modes=process.argv.slice(2);const cases=[
 {format:'Modern',name:'Aggro',lands:'24 Mountain',cards:['Goblin Guide','Monastery Swiftspear','Eidolon of the Great Revel','Lightning Bolt','Lava Spike','Rift Bolt','Skewer the Critics','Searing Blaze','Fireball']},
 {format:'Legacy',name:'Control',lands:'24 Island',cards:['Delver of Secrets','Cloudfin Raptor','Force of Will','Counterspell','Fact or Fiction','Ponder','Brainstorm','Mulldrifter','Control Magic']},
 {format:'Modern',name:'Combo',lands:'12 Island\n12 Swamp',cards:['Thopter Foundry','Sword of the Meek','Ichor Wellspring','Chromatic Star','Etherium Sculptor','Ornithopter','Thoughtcast','Myr Enforcer','Springleaf Drum']},
 {format:'Modern',name:'Mill',lands:'24 Island',cards:['Hedron Crab','Ruin Crab','Millstone','Archive Trap','Fractured Sanity','Tome Scour','Mind Sculpt','Chronic Flooding','Startled Awake']},
 {format:'Legacy',name:'Graveyard',lands:'24 Swamp',cards:["Stitcher's Supplier",'Reanimate','Animate Dead','Exhume','Dark Ritual','Putrid Imp','Buried Alive','Gray Merchant of Asphodel','Grave Titan']},
 {format:'Modern',name:'Targeting',lands:'24 Mountain',cards:['Goblin Guide','Monastery Swiftspear','Dragon Fodder','Young Pyromancer','Mogg War Marshal','Arc Lightning','Fireball','Forked Bolt','Rift Bolt']},
 {format:'Vintage',name:'Artifacts',lands:"20 Mountain\n4 Mishra's Factory",cards:['Walking Ballista','Pithing Needle','Arcbound Ravager','Memnite','Ornithopter','Steel Overseer','Chromatic Star','Arc Lightning','Foundry Inspector']}
].filter(c=>!modes.length||modes.includes(c.name));
const consentOnly=modes.includes('--consent-only');
const report={started:new Date().toISOString(),archiveSha256:pkg.sha256,version:pkg.version,runs:[],catalogChecks:[],errors:[],screenshots:[]};let desktop,page,last,posts=0,commands=0;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(route){const response=await page.request.get('http://localhost:4200/api'+route);if(!response.ok())return null;return response.json();}
async function shot(label){const file=path.join(root,label+'.png');await desktop.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].showInactive());await wait(100);await page.screenshot({path:file,fullPage:true,timeout:10000});await desktop.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].hide());report.screenshots.push(file);}
async function ready(after=-1){for(let i=0;i<1000;i++){
 const match=await get('/xmage/match');if(match?.status==='failed')throw Error('Native validation/start failure: '+match.error);if(match?.status==='finished')return {finished:match};
 const s=await get('/xmage/state');if(s){last=s;assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.engine.playerId));
  if(['unsupported','failed','unknown','disconnected'].includes(s.engine?.decision?.status))throw Error('Unusable native decision: '+s.scenario+' '+s.engine.decision.status);
  if(s.sequence>after&&s.engine?.decision?.status==='open'&&s.actions.length)return s;
 }await wait(50);
}throw Error('Timed out awaiting a current native decision: '+last?.scenario);}
async function send(s,a,run,amounts=[]){await desktop.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.showInactive();});assert.ok(a,'No engine-offered action selected: '+s.scenario);await page.waitForFunction(([seq,id,decision])=>{const node=document.querySelector('.match-meta'),controls=document.querySelector('.decision-controls');return Number(node?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=seq&&node?.getAttribute('data-game-id')===id&&controls?.getAttribute('data-decision-id')===decision&&controls?.getAttribute('data-decision-status')==='open'&&controls?.getAttribute('aria-busy')==='false';},[s.sequence,s.gameId,s.engine.decision.id]);
 for(let i=0;i<amounts.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(String(amounts[i]));
 const beforePosts=posts;run.pendingGesture={action:a.id,label:a.label,decision:s.engine.decision.id,sequence:s.sequence};
 await revealNativeAction(page,a.id);const receipt=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/xmage/commands'));
 // Use the visible control; never submit directly to the gameplay endpoint.
 const control=page.locator('button[data-action-id="'+a.id+'"]');await control.click();let response;
 try{response=await receipt;}catch(error){
 const trace=await page.evaluate(()=>window.__mtgoDecisionTrace?.());
 const ignored=trace?.rows?.findLast(row=>row.stage==='frontend.input_ignored'&&row.status==='disconnected'&&row.decisionId===s.engine.decision.id);
 const events=await page.evaluate(()=>window.__qaInputEvents??[]);
 const gesture=events.filter(row=>row.decision===s.engine.decision.id&&row.action===a.id);
 const disabledGesture=gesture.some(row=>row.type==='pointerdown'&&row.disabled)&&gesture.some(row=>row.type==='pointerup'&&row.disabled)&&!gesture.some(row=>row.type==='click');
 const fresh=await get('/xmage/state');
 if(posts===beforePosts&&(ignored||disabledGesture)&&fresh?.gameId===s.gameId&&fresh.engine?.sessionId===s.engine.sessionId&&fresh.engine?.playerId===s.engine.playerId&&fresh.engine?.decision?.id===s.engine.decision.id&&fresh.engine.decision.status==='open'){
  // A recorded ignored/disabled gesture plus zero HTTP submissions proves there is no uncertain command to replay.
  // This is a fresh external QA gesture after reconnection; Player Mode never retries or buffers it.
  (run.unsentGestures??=[]).push({decisionId:s.engine.decision.id,revision:s.sequence,reason:ignored?'disconnected guard':'disabled pointer gesture without click',posts:0});
  await page.waitForFunction(([id,d])=>{const button=document.querySelector('button[data-action-id="'+id+'"]');return button&&!button.disabled&&document.querySelector('.decision-controls')?.dataset.decisionId===d;},[a.id,s.engine.decision.id]);
  const second=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/xmage/commands'));await control.click();response=await second;
 }else{run.inputFailure={posts:posts-beforePosts,dom:await page.evaluate(()=>({events:window.__qaInputEvents,trace:window.__mtgoDecisionTrace?.(),controls:document.querySelector('.decision-controls')?.outerHTML.slice(0,12000),active:document.activeElement?.outerHTML.slice(0,1000)})),native:await get('/xmage/state'),trace};throw error;}}
 const r=await response.json();const payload=response.request().postDataJSON();
 if(response.status()===200&&r.accepted===false&&r.error==='Stale state revision'&&r.snapshot?.engine?.sessionId===s.engine.sessionId&&r.snapshot.engine.submission?.commandId!==payload.id){
  // Definitive rejection before queueing, not a lost acknowledgment. End this
  // gesture and let the external strategy choose from a fresh native decision;
  // never replay the rejected request or count it as accepted gameplay.
  (run.rejectedStaleGestures??=[]).push({commandId:payload.id,decisionId:s.engine.decision.id,sequence:s.sequence});run.pendingGesture=null;return ready(-1);
 }
 assert.equal(r.accepted,true,r.error);if(payload.holdPriority)run.holdPriorityTransport={id:payload.id,decisionId:payload.engine.decisionId,actionId:payload.actionId,holdPriority:true};run.gameplayInput='visible enabled button / pointer';run.pendingGesture=null;
 run.commands.push({game:s.engine.match.gameNumber,turn:s.turn,phase:s.phase,category:s.engine.decision.category,nativeMethod:s.engine.decision.nativeMethod,amounts,selected:s.engine.decision.selectedObjects,prompt:s.scenario,action:a.label,hand:s.cards.filter(c=>c.zone==='hand'&&c.owner===s.engine.playerId).map(c=>c.name),stack:s.stack.map(c=>c.label),board:s.cards.filter(c=>c.zone==='battlefield').map(c=>c.name),groups:s.engine.decision.groups?.map(g=>({id:g.id,names:g.cards.map(c=>c.name)}))});commands++;
 if(run.commands.length%50===0){fs.writeFileSync(path.join(root,'progress.json'),JSON.stringify({name:run.name,commands:run.commands.length,game:s.engine.match.gameNumber,turn:s.turn,category:s.engine.decision.category,consent:report.consent},null,2));}if(commands%50===0)console.log(JSON.stringify({type:'progress',format:run.format,commands:run.commands.length,game:s.engine.match.gameNumber,turn:s.turn,category:s.engine.decision.category}));
 return ready(r.snapshot.sequence);
}
const originalSend=send;send=async(...args)=>{
 const [s,a,run]=args;await observeVisual(page,desktop,s,report,run.format);
 if(process.env.MTGONEXT_VISUAL_PHASE==='after'&&run.format==='Modern'&&!run.holdPriority){const card=s.cards.find(c=>'uuid:'+c.id===a.id&&c.zone==='hand'&&c.types?.includes('CREATURE'));if(s.engine.decision.category==='priority'&&card){await page.getByLabel('Hold priority after this play',{exact:true}).check();run.holdPriority={gameId:s.gameId,card:card.name,turn:s.turn,requested:true};}}
 const next=await originalSend(...args);
 if(run.holdPriority&&!run.holdPriority.verified&&next.gameId===run.holdPriority.gameId&&next.engine.decision.category==='priority'&&next.priorityPlayer===next.engine.playerId&&next.stack.some(c=>c.label===run.holdPriority.card)){run.holdPriority.verified=true;run.holdPriority.sequence=next.sequence;}
 return next;
};
try{
 desktop=await _electron.launch({executablePath:pkg.executable,args:['--qa-data-root='+root],env,timeout:240000});page=await desktop.firstWindow();
 await desktop.evaluate(({BrowserWindow})=>{const window=BrowserWindow.getAllWindows()[0];window.webContents.setBackgroundThrottling(false);window.hide();});
 page.on('pageerror',error=>report.errors.push(error.message));page.on('request',request=>{if(request.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(request.url()))posts++;});
 await page.getByLabel('Gameplay source').waitFor({timeout:210000});await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'),{},{timeout:180000});assert.equal(posts,0);
 await page.evaluate(()=>localStorage.setItem('mtgo-decision-trace','1'));await page.reload();await page.getByLabel('Gameplay source').waitFor();
 await page.evaluate(()=>{window.__qaInputEvents=[];for(const name of ['pointerdown','pointerup','keydown','click'])document.addEventListener(name,event=>{const button=event.target?.closest?.('button[data-action-id]');if(!button)return;const controls=document.querySelector('.decision-controls');window.__qaInputEvents.push({type:event.type,key:event.key,action:button.dataset.actionId,disabled:button.disabled,decision:controls?.dataset.decisionId,status:controls?.dataset.decisionStatus,busy:controls?.getAttribute('aria-busy'),at:performance.now()});if(window.__qaInputEvents.length>64)window.__qaInputEvents.shift();},true);});
 assert.equal((await get('/xmage/match')).status,'idle');assert.ok((await get('/xmage/match')).formats.length>=6);
 report.shell=await desktop.evaluate(({app,BrowserWindow})=>{const p=BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();return {packaged:app.isPackaged,version:app.getVersion(),sandbox:p.sandbox,contextIsolation:p.contextIsolation,nodeIntegration:p.nodeIntegration,path:process.env.Path??process.env.PATH};});
 assert.equal(report.shell.packaged,true);assert.equal(report.shell.nodeIntegration,false);assert.ok(report.shell.sandbox&&report.shell.contextIsolation);
 report.capabilities=await get('/xmage/capabilities');report.initialLibrary=await get('/decks');report.catalogStatus=await get('/cards/status');assert.ok(report.catalogStatus.cards>=94360);
 await page.locator('nav button').filter({hasText:'Deckbuilder'}).click();await page.getByLabel('Search engine cards').fill('Fireblast');await page.getByLabel('Search engine cards').press('Enter');await page.getByRole('button',{name:'Inspect Fireblast',exact:true}).waitFor({timeout:120000});await page.getByRole('button',{name:'Inspect Fireblast',exact:true}).click();await page.getByLabel('Library card inspection').getByText('Fireblast',{exact:true}).waitFor();report.catalogChecks.push('Actual desktop searches native Fireblast and inspects its rules');
 const created=page.waitForResponse(r=>r.url().endsWith('/api/decks/create')&&r.request().method()==='POST');await page.getByRole('button',{name:'New deck',exact:true}).click();const newDeck=await(await created).json();await page.waitForFunction(id=>document.querySelector('[aria-label="Library saved deck"]')?.value===id,newDeck.id);await page.getByLabel('Edit deck name').fill('Desktop edited native deck');await page.getByLabel('Edit deck format').selectOption('Pauper');await page.getByRole('button',{name:'Add Fireblast to mainboard',exact:true}).click();await page.getByLabel('Mainboard Fireblast',{exact:true}).fill('4');const saved=page.waitForResponse(r=>r.url().endsWith('/api/decks/'+newDeck.id)&&r.request().method()==='POST');await page.getByRole('button',{name:'Save deck changes',exact:true}).click();const savedDeck=await(await saved).json();assert.equal(savedDeck.name,'Desktop edited native deck');assert.equal(savedDeck.format,'Pauper');await page.getByText('Deck saved. XMage validates legality when you start a match.',{exact:true}).waitFor();
 const exported=page.waitForResponse(r=>r.url().endsWith('/export')&&r.request().method()==='GET');await page.getByRole('button',{name:'Export saved deck',exact:true}).click();assert.equal((await exported).status(),200);await page.waitForFunction(()=>[...document.querySelectorAll('textarea')].some(node=>node.readOnly&&node.value.includes('Fireblast')));report.catalogChecks.push('New deck, native card addition, quantity/format edit, durable save and qualified export through actual controls');await shot('native-library-editor');
 for(const test of cases){
  const run={format:test.format,name:test.name,started:new Date().toISOString(),listedByXmage:true,validation:false,matchCreated:false,manualGameplay:false,completeMatch:false,commands:[],games:[],error:null};report.runs.push(run);
  const list=test.lands+'\n'+test.cards.map(name=>'4 '+name).join('\n')+'\nSideboard\n15 '+(test.name==='Graveyard'?'Swamp':['Control','Combo','Mill'].includes(test.name)?'Island':'Mountain');run.deckText=list;
  try{
   await page.locator('nav button').filter({hasText:'Deckbuilder'}).click();const summary=page.getByText('Import a deck list',{exact:true});if(!await summary.evaluate(e=>e.closest('details').open))await summary.click();
   await page.getByLabel('Import deck name',{exact:true}).fill(test.name);await page.getByLabel('Import deck format',{exact:true}).selectOption(test.format);await page.getByLabel('Import engine deck text').fill(list);
   const imported=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/decks/import'));await page.getByRole('button',{name:'Import engine deck',exact:true}).click();const response=await imported;assert.equal(response.status(),200,JSON.stringify(await response.json()));const deck=(await get('/decks')).decks.find(d=>d.name===test.name);assert.ok(deck);run.deckId=deck.id;
   await page.locator('nav button').filter({hasText:'Match'}).click();await page.locator('.match-lifecycle > details').filter({has:page.getByText('Deck library and new match',{exact:true})}).evaluate(e=>e.open=true);
   await page.getByLabel('Saved deck',{exact:true}).selectOption(deck.id);await page.getByLabel('Match format',{exact:true}).selectOption(test.format);await page.getByLabel('Local opponent',{exact:true}).selectOption('computer');
   const start=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/xmage/match'));await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();assert.equal((await(await start).json()).accepted,true);
   let s=await ready(),currentGame,attackers=new Set(),activated=new Set(),attempted=new Set(),manaTried=new Map(),manaPrompt="";run.validation=true;run.matchCreated=true;run.manualGameplay=true;
   for(let step=0;step<1400&&!s.finished;step++){
    const d=s.engine.decision,me=s.engine.playerId,enemy=s.players.find(p=>p.id!==me),pass=s.actions.find(a=>a.id==='boolean:false');
    if(currentGame!==s.gameId){currentGame=s.gameId;run.games.push({id:s.gameId,number:s.engine.match.gameNumber});attackers.clear();activated.clear();}
    const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me),hand=s.cards.filter(c=>c.zone==='hand'&&offered(c));let a,amounts=[];
    if(test.name==='Targeting'&&d.category==='target'&&(d.selectedObjects?.length??0)>=2&&!run.multiTargetScreenshot){
     await page.waitForFunction(id=>document.querySelector('.decision-controls')?.getAttribute('data-decision-id')===id,d.id);
     run.targetLayout=await page.locator('.native-action').evaluateAll(nodes=>{const rows=nodes.map(node=>({height:node.getBoundingClientRect().height,top:node.getBoundingClientRect().top,bottom:node.getBoundingClientRect().bottom,overflow:node.scrollHeight-node.clientHeight}));return {buttons:rows.length,minHeight:Math.min(...rows.map(row=>row.height)),maxOverflow:Math.max(...rows.map(row=>row.overflow)),overlap:rows.some((row,i)=>i>0&&rows[i-1].bottom>row.top+1)};});
     assert.ok(run.targetLayout.buttons>0&&run.targetLayout.minHeight>=32&&run.targetLayout.maxOverflow<=1&&!run.targetLayout.overlap,'Native target labels must remain readable without overlap');await shot('multiple-native-targets');run.multiTargetScreenshot=true;}
    if(test.name==='Targeting'&&d.category==='target'&&(d.selectedObjects?.length??0)>0&&!run.targetRevision){const remove=s.actions.find(a=>a.id.startsWith('remove:'));if(remove){const previous=[...d.selectedObjects];s=await send(s,remove,run);run.targetRevision={before:previous,after:s.engine?.decision?.selectedObjects,verified:s.engine?.decision?.category==='target'&&Array.isArray(s.engine.decision.selectedObjects)&&s.engine.decision.selectedObjects.length===previous.length-1&&!s.engine.decision.selectedObjects.includes(remove.id.slice(7))};continue;}}
    if(d.choicePage&&d.choicePage.total>40&&!run.naming){
     const search=page.getByLabel('Search native choices',{exact:true});await search.fill('Forest');const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/choices')&&r.request().method()==='POST');await page.getByRole('button',{name:'Search choices',exact:true}).click();const result=await(await response).json();assert.equal(result.accepted,true,result.error);run.naming={nativeTotal:d.choicePage.total,query:'Forest',offered:result.snapshot.engine.decision.choices,decisionPreserved:result.snapshot.engine.decision.id===d.id};assert.ok(run.naming.decisionPreserved);await shot(test.name+'-native-name-search');s=await ready(s.sequence);continue;
    }
    if(!report.consent&&test.name==='Aggro'&&step>5){
     const before=s.engine.decision.id;await page.getByText('Hand visibility',{exact:true}).click();const allow=page.waitForResponse(r=>r.url().endsWith('/api/xmage/privacy')&&r.request().method()==='POST');await page.getByRole('button',{name:'Allow hand requests',exact:true}).focus();await page.getByRole('button',{name:'Allow hand requests',exact:true}).press('Enter');assert.ok((await(await allow).json()).accepted);await wait(200);const libs=path.join(process.env.TEMP,'mtgonext-xmage-1.4.63v2','server','lib','*');const probe=spawn('java',['--add-opens=java.base/java.io=ALL-UNNAMED','-Djava.awt.headless=true','-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216','-Dorg.apache.commons.collections.enableUnsafeSerialization=false','-cp',path.resolve('.local/xmage-check-classes')+';'+libs,'ConsentProbe',s.gameId,me],{windowsHide:true,stdio:['ignore','pipe','pipe']});let probeText='';probe.stdout.on('data',b=>probeText+=b);probe.stderr.on('data',b=>probeText+=b);
     try{await page.locator('[data-request-choice="'+(consentOnly?'button:1':'button:2')+'"]').waitFor({timeout:15000});const fresh=await get('/xmage/state');assert.equal(fresh.engine.decision.id,before);const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/requests')&&r.request().method()==='POST');await page.locator('[data-request-choice="'+(consentOnly?'button:1':'button:2')+'"]').click();const result=await(await response).json();assert.ok(result.accepted,result.error);assert.equal(result.snapshot.engine.decision.id,before);report.consent={passed:true,native:true,declined:!consentOnly,granted:consentOnly,mainDecisionPreserved:true,probe:probeText.slice(-500)};await shot('native-hand-consent');const revoke=page.waitForResponse(r=>r.url().endsWith('/api/xmage/privacy')&&r.request().method()==='POST');revoke.catch(()=>{});await page.getByRole('button',{name:'Revoke hand visibility permissions',exact:true}).focus();await page.getByRole('button',{name:'Revoke hand visibility permissions',exact:true}).press('Enter');assert.ok((await(await revoke).json()).accepted);report.consent.revokeSent=true;await page.getByLabel('Engine message').filter({hasText:'revocation sent'}).waitFor();s=await ready(-1);if(consentOnly){await page.locator('.match-management').evaluate(e=>e.open=true);await page.getByLabel('Confirm concession',{exact:true}).check();const closed=page.waitForResponse(r=>r.url().endsWith('/api/xmage/match')&&r.request().method()==='POST');await page.getByRole('button',{name:'Leave this match',exact:true}).click();assert.ok((await(await closed).json()).accepted);for(let i=0;i<100;i++){const m=await get('/xmage/match');if(m.status==='terminated'){run.ownedClosure=true;break;}await wait(50);}assert.ok(run.ownedClosure);break;}continue;}catch(error){report.consent={...report.consent,passed:false,error:error.message,probe:probeText.slice(-3000),exitCode:probe.exitCode};}finally{if(probe.exitCode===null)probe.kill();}
    }
    if(d.category==='sideboard')a=s.actions.find(a=>a.id==='sideboard');
    else if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
    else if(s.scenario.startsWith('GAME_ASK: Mulligan'))a=pass;
    else if(d.category==='pile'){await shot(test.name+'-native-piles');const group=[...(d.groups??[])].sort((a,b)=>b.cards.length-a.cards.length)[0];a=s.actions.find(a=>a.id===group?.id);}
    else if(d.category==='ability')a=s.actions.find(a=>/sacrifice two mountains/i.test(a.label))??s.actions.find(a=>/Add.*(\{R\}|red)/i.test(a.label))??s.actions[0];
    else if(['choice','triggerOrder'].includes(d.category))a=s.actions.find(a=>a.id.startsWith('choice:')&&/blue|black/i.test(a.label))??s.actions[0];
    else if(d.category==='mana'){
     const key=s.gameId+':'+s.turn+':'+s.scenario;const tried=a=>key+':'+a.id;
     const candidates=[...s.actions.filter(a=>a.id.startsWith('mana:')),...own.filter(c=>!c.tapped&&c.types?.includes('LAND')&&offered(c)).map(offered),...own.filter(c=>!c.tapped&&c.types?.includes('ARTIFACT')&&offered(c)).map(offered)];
     a=candidates.find(a=>!manaTried.has(tried(a)))??candidates.find(a=>(manaTried.get(tried(a))??0)<8)??s.actions.find(a=>a.id==='boolean:true')??pass;if(a&&a!==pass)manaTried.set(tried(a),(manaTried.get(tried(a))??0)+1);
    }
    else if(d.category==='amount'){amounts=d.amounts.map(row=>row.min);if(d.amounts.length===1&&/X|mana|damage/i.test(s.scenario))amounts[0]=Math.max(d.amounts[0].min,Math.min(1,d.amounts[0].max));let remaining=Math.max(0,d.totalMin-amounts.reduce((n,v)=>n+v,0));for(let i=0;i<amounts.length;i++){const add=Math.min(remaining,d.amounts[i].max-amounts[i]);amounts[i]+=add;remaining-=add;}assert.equal(remaining,0);a=s.actions.find(a=>a.id==='amount');}
    else if(d.category==='target'){const minimum=Number(s.scenario.match(/selected \d+ of \d+, min (\d+)/)?.[1]??1);a=(d.selectedObjects?.length??0)>=(test.name==='Targeting'?Math.max(2,minimum):minimum)&&pass?pass:s.actions.find(a=>a.id==='uuid:'+enemy.id&&!d.selectedObjects?.includes(enemy.id))??offered(s.cards.find(c=>c.zone==='battlefield'&&c.controller===enemy.id&&offered(c)&&!d.selectedObjects?.includes(c.id)))??s.actions.find(a=>a.id.startsWith('uuid:')&&!d.selectedObjects?.includes(a.id.slice(5)))??pass;}
    else if(d.category==='question')a=s.actions.find(a=>a.id==='boolean:true')??pass??s.actions[0];
    else if(d.category==='attackers'){a=s.actions.find(a=>a.id.startsWith('uuid:')&&!attackers.has(a.id));if(a)attackers.add(a.id);a??=pass;}
    else if(d.category==='blockers')a=pass;
    else if(d.category==='priority'){manaTried.clear();
     if(!s.phase.includes('Attack'))attackers.clear();const activation=own.find(c=>!c.tapped&&c.types?.some(t=>t==='CREATURE'||t==='ARTIFACT')&&offered(c)&&!activated.has(c.id+':'+s.turn));
     const available=hand.filter(c=>!attempted.has(s.gameId+':'+s.turn+':'+s.phase+':'+c.id));
     a=offered(available.find(c=>c.types?.includes('LAND')))??offered(available.find(c=>c.types?.includes('ARTIFACT')))??offered(available.find(c=>c.types?.includes('CREATURE')))??offered(available.find(c=>c.types?.includes('ENCHANTMENT')))??offered(available.find(c=>c.types?.some(t=>t==='INSTANT'||t==='SORCERY')))??offered(activation)??pass;
     if(a?.id.startsWith('uuid:'))attempted.add(s.gameId+':'+s.turn+':'+s.phase+':'+a.id.slice(5));
     if(activation&&a?.id==='uuid:'+activation.id)activated.add(activation.id+':'+s.turn);
    }else throw Error('Unknown normalized interaction: '+d.category+' '+s.scenario);
    s=await send(s,a,run,amounts);
   }
   if(consentOnly){run.openingOnly=true;assert.ok(run.ownedClosure&&report.consent?.passed);continue;}assert.ok(s.finished,'Match exceeded bounded decision budget');run.completeMatch=true;run.result=s.finished.result;run.gameCount=s.finished.gameNumber;assert.equal((await get('/decks')).decks.find(d=>d.id===deck.id).revision,deck.revision);await shot(test.name+'-match-result');
   console.log(JSON.stringify({type:'format-PASS',format:test.format,games:run.gameCount,decisions:run.commands.length,result:run.result}));
  }catch(error){run.error=error.message;run.last=last;console.error(JSON.stringify({type:'format-FAIL',format:test.format,error:error.message}));await shot(test.name+'-failure').catch(()=>{});throw error;}
  finally{run.finished=new Date().toISOString();fs.writeFileSync(path.join(root,test.name+'.json'),JSON.stringify(run,null,2)+'\n');}
 }
 report.passed=report.runs.length===cases.length&&report.runs.every(run=>consentOnly?run.ownedClosure:run.completeMatch);assert.deepEqual(report.errors,[]);
}catch(error){report.passed=false;report.error=error.message;console.error(error.stack);process.exitCode=1;}
finally{report.finished=new Date().toISOString();report.posts=posts;fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync('.local/m33-gameplay-current.json',JSON.stringify({root,result:path.join(root,'report.json'),passed:report.passed},null,2)+'\n');if(desktop)try{await desktop.evaluate(({app})=>{setTimeout(()=>app.exit(0),50);});}catch{}await wait(2000);}
