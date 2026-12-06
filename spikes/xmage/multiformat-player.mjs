// External QA only. Never packaged. Every player command clicks a current native-offered control.
import {observeVisual} from './visual-observer.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const pkg=JSON.parse(fs.readFileSync('.local/multiformat-package.json','utf8').replace(/^\uFEFF/,''));
const root=path.resolve('.local/multiformat-qa',new Date().toISOString().replaceAll(/[:.]/g,'-'));fs.mkdirSync(root,{recursive:true});
const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const modes=process.argv.slice(2);const cases=[
 {format:'Standard',name:'Foundations red',lands:'24 Mountain',cards:['Fanatical Firebrand','Courageous Goblin','Firebrand Archer','Goblin Boarders','Burst Lightning','Boltwave','Goblin Oriflamme','Viashino Pyromancer','Frenzied Goblin']},
 {format:'Pioneer',name:'Pioneer prowess',lands:'24 Mountain',cards:['Monastery Swiftspear','Soul-Scar Mage','Ghitu Lavarunner','Bonecrusher Giant','Play with Fire','Lightning Strike',"Wizard's Lightning",'Light Up the Stage','Crash Through']},
 {format:'Modern',name:'Modern burn and X',lands:'24 Mountain',cards:['Goblin Guide','Monastery Swiftspear','Eidolon of the Great Revel','Lightning Bolt','Lava Spike','Rift Bolt','Skewer the Critics','Searing Blaze','Fireball']},
 {format:'Legacy',name:'Legacy blue piles',lands:'24 Island',cards:['Delver of Secrets','Cloudfin Raptor','Faerie Miscreant','Phantom Warrior','Fact or Fiction','Ponder','Brainstorm','Preordain','Unsummon']},
 {format:'Vintage',name:'Vintage artifacts and X',lands:'20 Mountain\n1 Black Lotus\n1 Mox Ruby\n1 Sol Ring\n1 Mana Crypt',cards:['Memnite','Ornithopter','Goblin Guide','Monastery Swiftspear','Lightning Bolt','Fireball','Abrade','Guttersnipe','Reckless Impulse']},
 {format:'Pauper',name:'Pauper alternative costs',lands:'24 Mountain',cards:['Goblin Bushwhacker','Kessig Flamebreather','Thermo-Alchemist','Lightning Bolt','Chain Lightning','Lava Spike','Fireblast','Faithless Looting','Reckless Impulse']}
].filter(c=>!modes.length||modes.includes(c.format));
const report={started:new Date().toISOString(),archiveSha256:pkg.sha256,version:JSON.parse(fs.readFileSync('src/desktop/package.json','utf8')).version,runs:[],catalogChecks:[],errors:[],screenshots:[]};let desktop,page,last,posts=0,commands=0;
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
async function send(s,a,run,amounts=[]){assert.ok(a,'No engine-offered action selected: '+s.scenario);await page.waitForFunction(([seq,id,decision])=>{const node=document.querySelector('.match-meta'),controls=document.querySelector('.decision-controls');return Number(node?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=seq&&node?.getAttribute('data-game-id')===id&&controls?.getAttribute('data-decision-id')===decision&&controls?.getAttribute('data-decision-status')==='open'&&controls?.getAttribute('aria-busy')==='false';},[s.sequence,s.gameId,s.engine.decision.id]);
 for(let i=0;i<amounts.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(String(amounts[i]));
 const beforePosts=posts;run.pendingGesture={action:a.id,label:a.label,decision:s.engine.decision.id,sequence:s.sequence};
 const receipt=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/xmage/commands'));
 // Use the normal keyboard activation of the visible control. Pointer hit testing can
 // move during stack/target layout updates between mouse-down and mouse-up.
 const control=page.locator('button[data-action-id="'+a.id+'"]');await control.focus();await control.press('Enter');let response;
 try{response=await receipt;}catch(error){run.inputFailure={posts:posts-beforePosts,dom:await page.evaluate(()=>({events:window.__qaInputEvents,trace:window.__mtgoDecisionTrace?.(),controls:document.querySelector('.decision-controls')?.outerHTML.slice(0,12000),active:document.activeElement?.outerHTML.slice(0,1000)})),native:await get('/xmage/state')};throw error;}
 const r=await response.json();assert.equal(r.accepted,true,r.error);const payload=response.request().postDataJSON();if(payload.holdPriority)run.holdPriorityTransport={id:payload.id,decisionId:payload.engine.decisionId,actionId:payload.actionId,holdPriority:true};run.gameplayInput='focused button / Enter';run.pendingGesture=null;
 run.commands.push({game:s.engine.match.gameNumber,turn:s.turn,phase:s.phase,category:s.engine.decision.category,prompt:s.scenario,action:a.label,hand:s.cards.filter(c=>c.zone==='hand'&&c.owner===s.engine.playerId).map(c=>c.name),stack:s.stack.map(c=>c.label),board:s.cards.filter(c=>c.zone==='battlefield').map(c=>c.name),groups:s.engine.decision.groups?.map(g=>({id:g.id,names:g.cards.map(c=>c.name)}))});commands++;
 if(commands%50===0)console.log(JSON.stringify({type:'progress',format:run.format,commands:run.commands.length,game:s.engine.match.gameNumber,turn:s.turn,category:s.engine.decision.category}));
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
  const list=test.lands+'\n'+test.cards.map(name=>'4 '+name).join('\n')+'\nSideboard\n15 '+(test.format==='Legacy'?'Island':'Mountain');run.deckText=list;
  try{
   await page.locator('nav button').filter({hasText:'Deckbuilder'}).click();const summary=page.getByText('Import a deck list',{exact:true});if(!await summary.evaluate(e=>e.closest('details').open))await summary.click();
   await page.getByLabel('Import deck name',{exact:true}).fill(test.name);await page.getByLabel('Import deck format',{exact:true}).selectOption(test.format);await page.getByLabel('Import engine deck text').fill(list);
   const imported=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/decks/import'));await page.getByRole('button',{name:'Import engine deck',exact:true}).click();const response=await imported;assert.equal(response.status(),200,JSON.stringify(await response.json()));const deck=(await get('/decks')).decks.find(d=>d.name===test.name);assert.ok(deck);run.deckId=deck.id;
   await page.locator('nav button').filter({hasText:'Match'}).click();await page.locator('.match-lifecycle > details').filter({has:page.getByText('Deck library and new match',{exact:true})}).evaluate(e=>e.open=true);
   await page.getByLabel('Saved deck',{exact:true}).selectOption(deck.id);await page.getByLabel('Match format',{exact:true}).selectOption(test.format);await page.getByLabel('Local opponent',{exact:true}).selectOption('computer');
   const start=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/xmage/match'));await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();assert.equal((await(await start).json()).accepted,true);
   let s=await ready(),currentGame,attackers=new Set(),activated=new Set(),attempted=new Set();run.validation=true;run.matchCreated=true;run.manualGameplay=true;
   for(let step=0;step<1400&&!s.finished;step++){
    const d=s.engine.decision,me=s.engine.playerId,enemy=s.players.find(p=>p.id!==me),pass=s.actions.find(a=>a.id==='boolean:false');
    if(currentGame!==s.gameId){currentGame=s.gameId;run.games.push({id:s.gameId,number:s.engine.match.gameNumber});attackers.clear();activated.clear();}
    const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me),hand=s.cards.filter(c=>c.zone==='hand'&&offered(c));let a,amounts=[];
    if(d.category==='sideboard')a=s.actions.find(a=>a.id==='sideboard');
    else if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
    else if(s.scenario.startsWith('GAME_ASK: Mulligan'))a=pass;
    else if(d.category==='pile'){await shot(test.format+'-native-piles');const group=[...(d.groups??[])].sort((a,b)=>b.cards.length-a.cards.length)[0];a=s.actions.find(a=>a.id===group?.id);}
    else if(d.category==='ability')a=s.actions.find(a=>/sacrifice two mountains/i.test(a.label))??s.actions.find(a=>/Add.*(\{R\}|red)/i.test(a.label))??s.actions[0];
    else if(['choice','triggerOrder'].includes(d.category))a=s.actions[0];
    else if(d.category==='mana')a=s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&c.types?.includes('LAND')&&offered(c)))??offered(own.find(c=>!c.tapped&&c.types?.includes('ARTIFACT')&&offered(c)))??s.actions.find(a=>a.id==='boolean:true')??pass;
    else if(d.category==='amount'){amounts=d.amounts.map(row=>row.min);if(d.amounts.length===1&&/X|mana|damage/i.test(s.scenario))amounts[0]=Math.max(d.amounts[0].min,Math.min(1,d.amounts[0].max));let remaining=Math.max(0,d.totalMin-amounts.reduce((n,v)=>n+v,0));for(let i=0;i<amounts.length;i++){const add=Math.min(remaining,d.amounts[i].max-amounts[i]);amounts[i]+=add;remaining-=add;}assert.equal(remaining,0);a=s.actions.find(a=>a.id==='amount');}
    else if(d.category==='target'){const minimum=Number(s.scenario.match(/selected \d+ of \d+, min (\d+)/)?.[1]??1);a=(d.selectedObjects?.length??0)>=minimum&&pass?pass:s.actions.find(a=>a.id==='uuid:'+enemy.id)??offered(s.cards.find(c=>c.zone==='battlefield'&&c.controller===enemy.id&&offered(c)&&!d.selectedObjects?.includes(c.id)))??s.actions.find(a=>a.id.startsWith('uuid:')&&!d.selectedObjects?.includes(a.id.slice(5)))??pass;}
    else if(d.category==='question')a=/mana pool.*Pass anyway\?/i.test(s.scenario)?s.actions.find(a=>a.id==='boolean:true'):pass??s.actions[0];
    else if(d.category==='attackers'){a=s.actions.find(a=>a.id.startsWith('uuid:')&&!attackers.has(a.id));if(a)attackers.add(a.id);a??=pass;}
    else if(d.category==='blockers')a=pass;
    else if(d.category==='priority'){
     if(!s.phase.includes('Attack'))attackers.clear();const activation=own.find(c=>!c.tapped&&c.types?.includes('CREATURE')&&offered(c)&&!activated.has(c.id+':'+s.turn));
     const available=hand.filter(c=>!attempted.has(s.gameId+':'+s.turn+':'+s.phase+':'+c.id));
     a=offered(available.find(c=>c.types?.includes('LAND')))??offered(available.find(c=>c.types?.includes('ARTIFACT')))??offered(available.find(c=>c.types?.includes('CREATURE')))??offered(available.find(c=>c.types?.includes('ENCHANTMENT')))??offered(available.find(c=>c.types?.some(t=>t==='INSTANT'||t==='SORCERY')))??offered(activation)??pass;
     if(a?.id.startsWith('uuid:'))attempted.add(s.gameId+':'+s.turn+':'+s.phase+':'+a.id.slice(5));
     if(activation&&a?.id==='uuid:'+activation.id)activated.add(activation.id+':'+s.turn);
    }else throw Error('Unknown normalized interaction: '+d.category+' '+s.scenario);
    s=await send(s,a,run,amounts);
   }
   assert.ok(s.finished,'Match exceeded bounded decision budget');run.completeMatch=true;run.result=s.finished.result;run.gameCount=s.finished.gameNumber;assert.equal((await get('/decks')).decks.find(d=>d.id===deck.id).revision,deck.revision);await shot(test.format+'-match-result');
   console.log(JSON.stringify({type:'format-PASS',format:test.format,games:run.gameCount,decisions:run.commands.length,result:run.result}));
  }catch(error){run.error=error.message;run.last=last;console.error(JSON.stringify({type:'format-FAIL',format:test.format,error:error.message}));await shot(test.format+'-failure').catch(()=>{});throw error;}
  finally{run.finished=new Date().toISOString();fs.writeFileSync(path.join(root,test.format+'.json'),JSON.stringify(run,null,2)+'\n');}
 }
 report.passed=report.runs.length===cases.length&&report.runs.every(run=>run.completeMatch);assert.deepEqual(report.errors,[]);
}catch(error){report.passed=false;report.error=error.message;console.error(error.stack);process.exitCode=1;}
finally{report.finished=new Date().toISOString();report.posts=posts;fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync('.local/multiformat-current.json',JSON.stringify({root,result:path.join(root,'report.json'),passed:report.passed},null,2)+'\n');if(desktop)try{await desktop.evaluate(({app})=>{setTimeout(()=>app.exit(0),50);});}catch{}await wait(2000);}
