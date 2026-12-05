// External QA only. This file is never packaged in the desktop application.
// All game commands are submitted by clicking current engine-offered UI controls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';

const packageInfo=JSON.parse(fs.readFileSync('.local/desktop-test-package.json','utf8').replace(/^\uFEFF/,''));
const root=path.resolve('.local/desktop-qa',new Date().toISOString().replaceAll(/[:.]/g,'-'));
fs.mkdirSync(root,{recursive:true});
const env={...process.env},runtimePath=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];
env.Path=runtimePath;
const evidence={started:new Date().toISOString(),archiveSha256:packageInfo.sha256,dataRoot:root,developerToolPathRemoved:true,commands:[],games:[],sideboards:[],errors:[],screenshots:[],hiddenInformationChecks:0};
let desktop,page,last,finished=false,posts=0;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(route){const response=await page.request.get('http://localhost:4200/api'+route);return response.ok()?response.json():null;}
async function shot(label){const file=path.join(root,label+'.png');await page.screenshot({path:file,fullPage:true});evidence.screenshots.push(file);}
async function ready(after=-1){
 for(let i=0;i<900;i++){
  const match=await get('/xmage/match');if(match?.status==='failed')throw Error('Native match failed: '+match.error);
  if(match?.status==='finished')return {finished:match};
  const state=await get('/xmage/state');
  if(state){last=state;assert.ok(state.cards.filter(c=>c.zone==='hand').every(c=>c.owner===state.engine.playerId),'Only authorized hand identities may cross the adapter');evidence.hiddenInformationChecks++;
   if(['unsupported','failed','disconnected','unknown'].includes(state.engine?.decision?.status))throw Error('Unavailable native decision: '+state.scenario+' '+state.engine.decision.status);
   if(state.sequence>after&&state.engine?.decision?.status==='open'&&state.actions.length)return state;
  }await wait(50);
 }throw Error('No current player decision: '+last?.scenario+' '+last?.engine?.decision?.status);
}
async function send(state,action,values=[]){
 assert.ok(action,'No engine-offered response selected for '+state.scenario);
 await page.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=n,state.sequence);
 for(let i=0;i<values.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(String(values[i]));
 const receipt=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');
 await page.locator('button[data-action-id="'+action.id+'"]').click();
 const response=await receipt,result=await response.json();assert.equal(result.accepted,true,result.error);
 evidence.commands.push({game:state.engine.match.gameNumber,sequence:state.sequence,turn:state.turn,phase:state.phase,category:state.engine.decision.category,prompt:state.scenario,response:action.label,choiceCount:response.request().postDataJSON().choices.length,life:state.players.map(p=>p.life)});
 if(evidence.commands.length%30===0)console.log(JSON.stringify({type:'progress',actions:evidence.commands.length,game:state.engine.match.gameNumber,turn:state.turn,category:state.engine.decision.category}));
 return ready(result.snapshot.sequence);
}
try{
 desktop=await _electron.launch({executablePath:packageInfo.executable,args:['--qa-data-root='+root],env,timeout:240000});
 page=await desktop.firstWindow();page.on('pageerror',error=>evidence.errors.push(error.message));
 evidence.http=[];page.on('response',response=>{if(response.status()>=400)evidence.http.push({path:new URL(response.url()).pathname,status:response.status()});});
 page.on('request',request=>{if(request.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(request.url()))posts++;});
 await page.getByLabel('Gameplay source').waitFor({timeout:220000});
 await page.getByRole('button',{name:'Validate deck and start match',exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('.connection')?.textContent?.includes('XMage ready')||document.body.textContent.includes('XMage ready'));
 assert.equal(await page.getByLabel('Gameplay source').inputValue(),'xmage');
 await wait(800);assert.equal(posts,0,'Player Mode must not start or play a game automatically');
 assert.equal((await get('/xmage/match')).status,'idle');
 assert.deepEqual((await get('/xmage/match')).opponents,['computer']);
 evidence.shell=await desktop.evaluate(({app,BrowserWindow})=>{
  const prefs=BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
  return {packaged:app.isPackaged,version:app.getVersion(),nodeIntegration:prefs.nodeIntegration,contextIsolation:prefs.contextIsolation,sandbox:prefs.sandbox,webSecurity:prefs.webSecurity,devTools:prefs.devTools,runtimePath:process.env.PATH??process.env.Path,javaHomePresent:Boolean(process.env.JAVA_HOME),dotnetRootPresent:Boolean(process.env.DOTNET_ROOT)};
 });
 assert.equal(evidence.shell.packaged,true);assert.equal(evidence.shell.nodeIntegration,false);assert.equal(evidence.shell.contextIsolation,true);assert.equal(evidence.shell.sandbox,true);assert.equal(evidence.shell.webSecurity,true);
 assert.equal(evidence.shell.runtimePath,runtimePath);assert.equal(evidence.shell.javaHomePresent,false);assert.equal(evidence.shell.dotnetRootPresent,false);
 evidence.styles=await page.evaluate(()=>({shell:getComputedStyle(document.querySelector('.shell')).display,sidebar:getComputedStyle(document.querySelector('.sidebar')).position}));
 assert.equal(evidence.styles.shell,'flex','The production stylesheet must load under the desktop CSP');
 evidence.renderer=await page.evaluate(()=>({require:typeof require,process:typeof process,exposed:Object.keys(window.mtgoDesktop).sort(),hash:location.hash}));
 assert.deepEqual(evidence.renderer,{require:'undefined',process:'undefined',exposed:['playerMode','repairSession','version'],hash:''});
 await page.getByText('Formats and supported features',{exact:true}).click();
 console.log(JSON.stringify({type:'capability-request',status:await page.request.get('http://localhost:4200/api/xmage/capabilities').then(r=>r.status())}));
 await page.waitForFunction(()=>document.body.textContent.includes('native callback types audited'));
 evidence.capabilities=await get('/xmage/capabilities');assert.equal(evidence.capabilities.playerMode,true);assert.equal(evidence.capabilities.callbackCount,evidence.capabilities.callbacks.length);
 fs.writeFileSync(path.join(root,'capabilities.json'),JSON.stringify(evidence.capabilities,null,2)+'\n');
 await page.getByText('Formats and supported features',{exact:true}).click();
 assert.equal(await page.getByText('Formats and supported features',{exact:true}).evaluate(summary=>summary.closest('details').open),false,'Loaded capability panel must remain collapsible');
 await shot('player-lobby');
 const library=await get('/decks'),starter=library.decks.find(deck=>deck.name==='Modern red starter');assert.ok(starter,'Real supported starter deck');
 const details=await get('/decks/'+starter.id);const text=details.cards.filter(c=>!c.sideboard).map(c=>c.quantity+' '+c.name).join('\n')+'\nSideboard\n'+details.cards.filter(c=>c.sideboard).map(c=>c.quantity+' '+c.name).join('\n');
 await page.getByText('Save or import a library deck',{exact:true}).click();
 await page.getByLabel('Library deck name',{exact:true}).fill('Desktop imported red deck');await page.getByLabel('Deck list',{exact:true}).fill(text);
 const imported=page.waitForResponse(r=>r.url().endsWith('/api/decks/import')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Import as a new saved deck',exact:true}).click();assert.equal((await imported).status(),200);
 const after=await get('/decks'),saved=after.decks.find(d=>d.name==='Desktop imported red deck');assert.ok(saved);evidence.import={deckId:saved.id,text,mainboard:saved.entries.filter(e=>!e.sideboard).reduce((n,e)=>n+e.quantity,0),sideboard:saved.entries.filter(e=>e.sideboard).reduce((n,e)=>n+e.quantity,0)};
 assert.equal(evidence.import.mainboard,60);assert.equal(evidence.import.sideboard,15);
 await page.getByLabel('Saved deck',{exact:true}).selectOption(saved.id);await page.getByLabel('Local opponent',{exact:true}).selectOption('computer');
 const started=page.waitForResponse(r=>r.url().endsWith('/api/xmage/match')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();assert.equal((await(await started).json()).accepted,true);
 let state=await ready(),mulligan=false,currentGame,attackers=new Set();
 for(let step=0;step<1800&&!state.finished;step++){
  const match=state.engine.match,decision=state.engine.decision,me=state.engine.playerId,enemy=state.players.find(p=>p.id!==me),pass=state.actions.find(a=>a.id==='boolean:false');
  if(currentGame!==state.gameId){currentGame=state.gameId;attackers.clear();evidence.games.push({number:match.gameNumber,gameId:state.gameId});await shot('game-'+match.gameNumber);}
  const offered=card=>card&&state.actions.find(a=>a.id==='uuid:'+card.id),own=state.cards.filter(c=>c.zone==='battlefield'&&c.controller===me);let action,values=[];
  if(decision.category==='sideboard'){
   const out=match.sideboard.find(row=>row.name==='Hill Giant'),into=match.sideboard.find(row=>row.name==='Goblin Balloon Brigade');
   if(out?.main&&into?.side){await page.getByLabel('Mainboard Hill Giant',{exact:true}).fill(String(out.main-1));await page.getByLabel('Mainboard Goblin Balloon Brigade',{exact:true}).fill(String(into.main+1));}
   evidence.sideboards.push({afterGame:match.gameNumber,edited:Boolean(out?.main&&into?.side)});await shot('sideboard-'+match.gameNumber);action=state.actions.find(a=>a.id==='sideboard');
  }else if(state.scenario.includes('Select a starting player'))action=state.actions.find(a=>a.id==='uuid:'+me);
  else if(state.scenario.startsWith('GAME_ASK: Mulligan')){action=!mulligan?state.actions.find(a=>a.id==='boolean:true'):pass;mulligan=true;}
  else if(['ability','choice','triggerOrder'].includes(decision.category))action=state.actions[0];
  else if(decision.category==='mana')action=state.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&c.types?.includes('LAND')&&offered(c)))??pass;
  else if(decision.category==='target')action=state.actions.find(a=>a.id==='uuid:'+enemy.id)??state.actions.find(a=>a.id.startsWith('uuid:'))??pass;
  else if(decision.category==='question')action=pass;
  else if(decision.category==='amount'){
   values=decision.amounts.map(row=>row.min);let remaining=Math.max(0,decision.totalMin-values.reduce((sum,v)=>sum+v,0));
   for(let i=0;i<values.length;i++){const add=Math.min(remaining,decision.amounts[i].max-values[i]);values[i]+=add;remaining-=add;}
   assert.equal(remaining,0);assert.ok(values.reduce((sum,v)=>sum+v,0)<=decision.totalMax);action=state.actions.find(a=>a.id==='amount');
  }else if(decision.category==='attackers'){
   action=state.actions.find(a=>a.id.startsWith('uuid:')&&!attackers.has(a.id));if(action)attackers.add(action.id);action??=pass;
  }else if(decision.category==='blockers')action=pass;
  else if(decision.category==='priority'){
   if(!state.phase.includes('Attack'))attackers.clear();const hand=state.cards.filter(c=>c.zone==='hand'&&offered(c));
   action=offered(hand.find(c=>c.types?.includes('LAND')))??offered(hand.find(c=>c.types?.includes('CREATURE')))??offered(hand.find(c=>c.name!=='Shatter'&&c.types?.some(t=>t==='INSTANT'||t==='SORCERY')))??pass;
  }else throw Error('Unhandled actual player decision '+decision.category+' '+state.scenario);
  state=await send(state,action,values);
 }
 assert.ok(state.finished,'Native match must finish within the bounded QA action count');assert.ok([2,3].includes(state.finished.gameNumber));assert.ok(state.finished.result);evidence.result=state.finished;
 assert.ok(evidence.sideboards.length);assert.ok(evidence.commands.some(c=>c.response==='Yes'&&c.prompt.startsWith('GAME_ASK: Mulligan')));
 assert.ok(evidence.commands.some(c=>c.category==='mana'));assert.ok(evidence.commands.some(c=>c.category==='target'));assert.ok(evidence.commands.some(c=>c.category==='attackers'));assert.deepEqual(evidence.errors,[]);
 await page.getByText(state.finished.result,{exact:false}).first().waitFor();await shot('match-result');
 assert.deepEqual((await get('/decks')).decks.find(d=>d.id===starter.id),starter,'Temporary sideboarding preserves the original saved deck');
 evidence.posts=posts;finished=true;console.log(JSON.stringify({type:'PASS',games:evidence.games.length,commands:evidence.commands.length,result:state.finished.result,callbacks:evidence.capabilities.callbackCount}));
}catch(error){evidence.error=error.message;console.error(error.message);if(page)try{await shot('failure');}catch{}process.exitCode=1;}
finally{
 evidence.finished=new Date().toISOString();evidence.passed=finished;evidence.last=last;
 fs.writeFileSync(path.join(root,'result.json'),JSON.stringify(evidence,null,2)+'\n');fs.writeFileSync('.local/desktop-qa-current.json',JSON.stringify({root,result:path.join(root,'result.json'),passed:finished},null,2)+'\n');
 if(desktop)try{await desktop.evaluate(({app})=>app.exit(0));}catch{}
 await wait(2000);
}
