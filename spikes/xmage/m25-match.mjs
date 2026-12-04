// Real browser automation. Strategy selects only actions offered by the authoritative engine.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const api='http://127.0.0.1:5274/api', mode=process.argv[2]??'sweep';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:1050}});
const evidence={mode,started:new Date().toISOString(),commands:[],games:[],sideboards:[],errors:[],maxBattlefield:0,maxLog:0,logTruncated:false,events:0};
let latest,failed,postCount=0;
await page.addInitScript(()=>{
 const Native=window.EventSource;window.EventSource=class extends Native{constructor(...args){super(...args);this.addEventListener('message',()=>{window.__m25Events=(window.__m25Events??0)+1;});}};
 const p=window.__m25={frames:[],heap:[],inputs:[]};let last=performance.now();function frame(t){p.frames.push(t-last);if(p.frames.length>5000)p.frames.shift();last=t;requestAnimationFrame(frame);}requestAnimationFrame(frame);
 document.addEventListener('pointerdown',()=>{const t=performance.now();requestAnimationFrame(()=>p.inputs.push(performance.now()-t));});setInterval(()=>{if(performance.memory)p.heap.push(performance.memory.usedJSHeapSize);},1000);
});
page.on('pageerror',e=>evidence.errors.push(e.message));
page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/xmage/commands'))postCount++;});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function get(path){const r=await fetch(api+path);return r.ok?r.json():null;}
async function shot(label){mkdirSync('.local/xmage-evidence',{recursive:true});await page.screenshot({path:'.local/xmage-evidence/m25-'+mode+'-'+label+'.png',fullPage:true});}
async function ready(after=-1){
 for(let i=0;i<600;i++){
  const m=await get('/xmage/match');if(m?.error&&m.status==='failed')throw Error(m.error);
  if(m?.status==='finished')return {finished:m};
  const s=await get('/xmage/state');if(s){latest=s;evidence.maxBattlefield=Math.max(evidence.maxBattlefield,s.cards.filter(c=>c.zone==='battlefield').length);
   evidence.maxLog=Math.max(evidence.maxLog,s.log.length);evidence.logTruncated ||=s.log.some(l=>l.startsWith('Adapter:')&&l.includes('omitted'));
   assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.engine.playerId),'Opponent hand identities must be absent');
   if(['unsupported','failed','disconnected','unknown'].includes(s.engine?.decision?.status))throw Error(s.scenario+' '+s.engine.decision.status);
   if(s.sequence>after&&s.engine?.decision?.status==='open'&&s.actions.length)return s;
  }await wait(60);
 }throw Error('No open decision: '+latest?.scenario+' '+latest?.engine?.decision?.status);
}
async function send(s,a,sideboard=false,values=[]){
 assert.ok(a,'No offered response: '+s.scenario);
 await page.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=n,s.sequence);
 if(a.id==='amount')for(let i=0;i<values.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(values[i]);
 const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');
 await page.locator('button[data-action-id="'+a.id+'"]').click();
 const r=await response,j=await r.json();assert.equal(j.accepted,true,j.error);
 evidence.commands.push({game:s.engine.match.gameNumber,turn:s.turn,phase:s.phase,category:s.engine.decision.category,prompt:s.scenario,response:a.label,choices:r.request().postDataJSON().choices,hand:s.cards.filter(c=>c.zone==='hand').length,life:s.players.map(p=>p.life),sequence:s.sequence});
 if(sideboard)await shot('sideboard-submitted');
 if(evidence.commands.length%25===0)console.log('progress',evidence.commands.length,'game',s.engine.match.gameNumber,'turn',s.turn,s.phase,s.players.map(p=>p.life),s.scenario);
 return ready(j.snapshot.sequence);
}
try{
 await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
 const initialMatch=await get('/xmage/match');
 assert.ok(['idle','failed','finished'].includes(initialMatch.status),'Existing match must be explicitly finished or terminated before this test');
 evidence.initialSession=initialMatch.sessionId;evidence.previousTable=initialMatch.tableId;
 if(!['playing','sideboarding'].includes(initialMatch.status)){
 await page.locator('.match-lifecycle > details').first().evaluate(el=>el.open=true);
 await page.getByLabel('Saved deck',{exact:true}).waitFor();
 const decks=await get('/decks');const saved=decks.decks.find(d=>d.name==='Modern red starter');assert.ok(saved);await page.getByLabel('Saved deck',{exact:true}).selectOption(saved.id);
 if(mode==='stress'){
  await page.getByText('Save or import a library deck',{exact:true}).click();await page.getByLabel('Library deck name',{exact:true}).fill('M25 land stress');await page.getByLabel('Deck list',{exact:true}).fill('60 Mountain');
  const imported=page.waitForResponse(r=>r.url().endsWith('/api/decks/import'));await page.getByRole('button',{name:'Import as a new saved deck',exact:true}).click();assert.equal((await imported).status(),200);
 }
 await page.getByLabel('Local opponent',{exact:true}).selectOption(mode==='computer'?'computer':'practice');
 const start=page.waitForResponse(r=>r.url().endsWith('/api/xmage/match')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();
 const startResponse=await start;assert.equal((await startResponse.json()).accepted,true);
 }
 let s=await ready(),mulligan=false,conceded=false,currentGame,selectedAttackers=new Set(),sideboardGames=new Set();
 for(let step=0;step<2400&&!s.finished;step++){
  const m=s.engine.match,d=s.engine.decision,me=s.engine.playerId,enemy=s.players.find(p=>p.id!==me),pass=s.actions.find(a=>a.id==='boolean:false');
  if(currentGame!==s.gameId){currentGame=s.gameId;selectedAttackers.clear();evidence.games.push({gameId:s.gameId,number:m.gameNumber});await shot('game-'+m.gameNumber);console.log('GAME',m.gameNumber,s.scenario);}
  if(m.gameNumber===2&&s.turn>=3&&!evidence.recovery){
   evidence.performanceBeforeRefresh=await page.evaluate(()=>window.__m25);evidence.eventsBeforeRefresh=await page.evaluate(()=>window.__m25Events??0);
   const game=s.gameId,before=postCount;await page.context().setOffline(true);await wait(1200);await page.context().setOffline(false);await page.getByRole('button',{name:'Full snapshot',exact:false}).click();
   await page.reload({waitUntil:'domcontentloaded'});await page.getByLabel('Gameplay source').waitFor();await page.waitForFunction(id=>document.querySelector('.match-meta')?.textContent?.includes('Snapshot #'),game);
   assert.equal(postCount,before,'Offline/refresh must not replay a gameplay command');const recovered=await get('/xmage/state');assert.equal(recovered.gameId,game);evidence.recovery={browserRefresh:true,temporaryOffline:true,replayed:0,gameId:game};s=await ready();continue;
  }
  if(m.status==='playing'&&((mode==='three'&&m.gameNumber===1&&!conceded&&s.scenario.startsWith('GAME_ASK: Mulligan'))||(mode==='stress'&&((m.gameNumber===1&&ownBoardCount(s)>=36)||(m.gameNumber===2&&s.scenario.startsWith('GAME_ASK: Mulligan')))))){
   if(mode==='stress')await shot('large-battlefield');await page.getByLabel('Confirm concession',{exact:true}).check();const r=page.waitForResponse(r=>r.url().endsWith('/api/xmage/match')&&r.request().method()==='POST');await page.getByRole('button',{name:'Concede this game',exact:true}).click();assert.equal((await(await r).json()).accepted,true);conceded=true;s=await ready(s.sequence);continue;
  }
  let a,values=[];
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me);
  if(d.category==='sideboard'){
   await page.getByLabel('Sideboard editor',{exact:true}).waitFor();
   if(!sideboardGames.has(m.gameNumber)){
    const out=m.sideboard.find(r=>r.name==='Hill Giant'),into=m.sideboard.find(r=>r.name==='Goblin Balloon Brigade');
    if(out?.main&&into?.side){await page.getByLabel('Mainboard Hill Giant',{exact:true}).fill(String(out.main-1));await page.getByLabel('Mainboard Goblin Balloon Brigade',{exact:true}).fill(String(into.main+1));}
    sideboardGames.add(m.gameNumber);await shot('sideboard-'+m.gameNumber);
    evidence.sideboards.push({afterGame:m.gameNumber,rows:m.sideboard});
   }a=s.actions.find(a=>a.id==='sideboard');
  }else if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan')){a=mode==='sweep'&&!mulligan?s.actions.find(a=>a.id==='boolean:true'):pass;mulligan=true;}
  else if(d.category==='ability'||d.category==='choice'||d.category==='triggerOrder')a=s.actions[0];
  else if(d.category==='mana')a=s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&c.types?.includes('LAND')&&offered(c)))??pass;
  else if(d.category==='target')a=s.actions.find(a=>a.id==='uuid:'+enemy.id)??s.actions.find(a=>a.id.startsWith('uuid:'))??pass;
  else if(d.category==='question')a=pass;
  else if(d.category==='amount'){
   values=d.amounts.map(row=>row.min);let remaining=Math.max(0,d.totalMin-values.reduce((n,v)=>n+v,0));
   for(let i=0;i<values.length;i++){const add=Math.min(remaining,d.amounts[i].max-values[i]);values[i]+=add;remaining-=add;}
   assert.equal(remaining,0,'Engine-supplied amount bounds must be feasible');
   assert.ok(values.reduce((n,v)=>n+v,0)<=d.totalMax,'Amount vector stays within native total bounds');
   values=values.map(String);a=s.actions.find(a=>a.id==='amount');
  }
  else if(d.category==='attackers'){
   a=s.actions.find(a=>a.id.startsWith('uuid:')&&!selectedAttackers.has(a.id));if(a)selectedAttackers.add(a.id);a??=pass;
  }else if(d.category==='blockers')a=pass;
  else if(d.category==='priority'){
   if(!s.phase.includes('Attack'))selectedAttackers.clear();
   const hand=s.cards.filter(c=>c.zone==='hand'&&offered(c));
   a=offered(hand.find(c=>c.types?.includes('LAND')));
   a??=offered(hand.find(c=>c.types?.includes('CREATURE')));
   a??=offered(hand.find(c=>!['Shatter'].includes(c.name)&&c.types?.some(t=>t==='INSTANT'||t==='SORCERY')));
   a??=pass;
  }else throw Error('Unhandled actual decision '+d.category+' '+s.scenario);
  s=await send(s,a,d.category==='sideboard',values);
 }
 assert.ok(s.finished,'Match did not finish within action bound');evidence.result=s.finished;
 if(mode==='stress'){assert.ok(evidence.maxBattlefield>=36,'Actual native battlefield stress reached 36 lands');assert.ok(evidence.logTruncated,'Single-match log reached the visible bounded-history marker');}
 if(mode==='computer')assert.ok([2,3].includes(s.finished.gameNumber));else assert.equal(s.finished.gameNumber,mode==='three'?3:2);assert.ok(s.finished.result);assert.deepEqual(evidence.errors,[]);
 await page.getByText(s.finished.result,{exact:false}).first().waitFor();await shot('match-result');
 evidence.performance=await page.evaluate(()=>window.__m25??null);evidence.events=await page.evaluate(()=>window.__m25Events??0);evidence.posts=postCount;
 console.log('PASS',s.finished.result,'games',s.finished.gameNumber,'UI actions',evidence.commands.length);
}catch(e){failed=e;evidence.error=e.message;console.error(e);try{await shot('failure');}catch{}}
finally{evidence.finished=new Date().toISOString();evidence.last=latest;mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/m25-'+mode+'.json',JSON.stringify(evidence,null,2));await closeBrowser(browser);}
if(failed)process.exitCode=1;
function ownBoardCount(s){return s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId).length;}
