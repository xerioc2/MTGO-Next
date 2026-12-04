import assert from 'node:assert/strict';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const api='http://127.0.0.1:5274/api/xmage', snapshots=[], commands=[];
const mode=process.argv[2]??'advanced';assert.ok(['advanced','stack'].includes(mode));
let page,browser;const errors=[];
if(process.env.XMAGE_BROWSER==='1'){
 await ready(); // Bind the browser after the fixture has an authoritative decision.
 const {chromium}=await import('../../.local/xmage-browser/node_modules/playwright/index.mjs');
 browser=await chromium.launch({channel:'chrome',headless:true});page=await browser.newPage({viewport:{width:1600,height:1100}});
 page.on('pageerror',e=>errors.push(e.message));await pairPage(page);
 await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
}
async function ready(after=-1){
 for(let i=0;i<250;i++){
  const r=await fetch(api+'/state');assert.equal(r.status,200);const s=await r.json();
  if(s.engine?.decision?.status==='unsupported'||s.engine?.decision?.status==='failed')throw Error(s.scenario);
  if(s.sequence>after&&s.engine?.decision?.status==='open'&&s.actions.length)return s;
  await new Promise(r=>setTimeout(r,80));
 }throw Error('No engine decision');
}
async function send(s,a,choices=[]){
 assert.ok(a,'Required engine-offered action: '+s.scenario);
 const e=s.engine;let receipt;
 const body={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:a.id,choices,engine:{protocolVersion:1,sessionId:e.sessionId,playerId:e.playerId,decisionId:e.decision.id}};
 if(page){
  await page.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=n,s.sequence);
  if(a.id==='amount')for(let i=0;i<choices.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(choices[i]);
  const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');
  await page.locator('button[data-action-id="'+a.id+'"]').click();receipt=await(await response).json();
 }else receipt=await(await fetch(api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
 assert.equal(receipt.accepted,true,receipt.error);commands.push({turn:s.turn,phase:s.phase,prompt:s.scenario,category:e.decision.category,response:a.label,choices});
 console.log(s.turn,s.phase,e.decision.category,a.label,choices.join(','));return ready(receipt.snapshot.sequence);
}
try{
 let s=await ready(),cast=false,attacked=false,growth=false,shock=false,bolt=false,ended=false,targetId,startingTurn,countered=false,blockerIds=[];
 for(let i=0;i<220;i++){
  snapshots.push(s);const e=s.engine,d=e.decision,me=e.playerId,them=s.players[1].id;
  assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===me));
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id);
  const own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me);
  const hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));
  const pass=s.actions.find(a=>a.id==='boolean:false');let a,values=[];
  if(ended&&s.turn>startingTurn&&s.activePlayer===them){break;}
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+them);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan')){assert.equal(s.cards.filter(c=>c.zone==='hand').length,26);a=pass;}
  else if(d.category==='mana'){
   const green=s.scenario.includes('{G}');
   a=offered(own.find(c=>!c.tapped&&c.name===(green?'Mox Emerald':'Mox Ruby')&&offered(c)))??offered(own.find(c=>!c.tapped&&c.name==='Mountain'&&offered(c)));
  }else if(d.category==='target'){
   if(s.scenario.includes('discard'))a=s.actions.find(a=>a.id.startsWith('uuid:'));
   else if(targetId)a=s.actions.find(a=>a.id==='uuid:'+targetId)??pass;
   else a=s.actions.find(a=>a.id.startsWith('uuid:'))??pass;
  }else if(d.category==='attackers'){
   if(!attacked){const c=own.find(c=>c.name==='Raging Goblin'&&offered(c));a=offered(c);if(a){attacked=true;targetId=c.id;}}
   a??=pass;
  }else if(d.category==='blockers')a=pass;
  else if(d.category==='choice'||d.category==='ability'||d.category==='triggerOrder')a=s.actions[0];
  else if(d.category==='amount'){
   if(mode==='stack'){
    assert.equal(d.amounts.length,2);assert.equal(d.totalMin,4);assert.equal(d.totalMax,4);
    values=['2','2'];a=s.actions.find(a=>a.id==='amount');
   }else{
   // Explicit test intent only. Engine-supplied distribution constraints remain authoritative.
   const amounts=d.amounts;values=amounts.map(v=>String(v.min));let remaining=d.totalMin-values.reduce((n,v)=>n+Number(v),0);
   for(let j=0;j<values.length;j++){const add=Math.min(remaining,amounts[j].max-Number(values[j]));values[j]=String(Number(values[j])+add);remaining-=add;}
   assert.equal(remaining,0);a=s.actions.find(a=>a.id==='amount');
   }
  }else if(d.category==='priority'){
   if(mode==='stack'&&!countered&&cast&&s.stack.length===0&&s.cards.some(c=>c.owner===me&&c.zone==='graveyard'&&c.name==='Raging Goblin')){
    assert.ok(s.cards.some(c=>c.owner===them&&c.zone==='graveyard'&&c.name==='Counterspell'),'Actual opponent counter resolved');countered=true;cast=false;
   }
   if(!cast&&s.activePlayer===me){
    startingTurn=s.turn;
    if(own.filter(c=>c.name==='Mox Ruby').length<3)a=offered(hand('Mox Ruby'));
    if(!a&&!own.some(c=>c.name==='Mox Emerald'))a=offered(hand('Mox Emerald'));
    if(!a&&!own.some(c=>c.name==='Mountain'))a=offered(hand('Mountain'));
    if(!a&&own.filter(c=>c.name==='Mox Ruby').length>=3){a=offered(hand('Raging Goblin'));if(a)cast=true;}
   }
   if(attacked&&!growth&&s.combat?.some(g=>g.blocked&&g.blockers.length)){
    a=offered(hand('Giant Growth'));if(a){growth=true;blockerIds=s.combat.flatMap(g=>g.blockers);}
   }
   if(growth&&s.phase==='Postcombat Main'&&s.stack.length===0&&!shock){
    const c=own.find(c=>c.id===targetId);assert.ok(c,'Engine kept the boosted attacker alive');
    assert.ok(blockerIds.length);for(const id of blockerIds)assert.ok(s.cards.some(c=>c.zone==='graveyard'&&c.id===id),'Engine killed the actual assigned blocker '+id);
    a=offered(hand('Shock'));if(a)shock=true;
   }else if(shock&&!bolt&&s.stack.some(c=>c.label==='Shock')){
    a=offered(hand('Lightning Bolt'));if(a)bolt=true;
   }
   if(bolt&&s.stack.length===0){
    assert.ok(s.cards.some(c=>c.id===targetId&&c.zone==='graveyard'),'Target died before Shock resolved');
    assert.ok(s.cards.some(c=>c.zone==='graveyard'&&c.name==='Shock'),'Engine moved invalidated spell to graveyard');ended=true;
   }
   a??=pass;
  }
  s=await send(s,a,values);
 }
 assert.ok(cast&&attacked&&growth&&shock&&bolt&&ended&&s.turn>startingTurn,'Complete real-engine turn');
 if(mode==='stack'){assert.ok(countered);assert.ok(snapshots.some(s=>s.combat?.some(g=>g.blockers.length===2)),'Native multiple blockers');}
 assert.equal(errors.length,0,errors.join('\n'));
 mkdirSync('.local/xmage-evidence',{recursive:true});
 if(page)await page.screenshot({path:'.local/xmage-evidence/m23-'+mode+'.png',fullPage:true});
 writeFileSync('.local/xmage-evidence/m23-'+(mode==='advanced'?'turn':mode)+'.json',JSON.stringify({verifiedAt:new Date().toISOString(),browser:!!page,errors,countered,gameId:s.gameId,startingTurn,finalTurn:s.turn,commands,snapshots,final:s},null,2));
 console.log('PASS actual XMage full turn: casting, combat trick, responding, targeting, invalidation, cleanup.');
}finally{if(browser)await closeBrowser(browser);}
