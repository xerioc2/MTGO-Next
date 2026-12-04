import assert from 'node:assert/strict';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const base=process.argv[2]??'http://127.0.0.1:5274/api/xmage';
const snapshots=[],commands=[];
let browser,page;const browserErrors=[];
if(process.env.XMAGE_BROWSER==='1'){
 await ready(); // The HTTP listener precedes the first native game view during fixture startup.
 const {chromium}=await import('../../.local/xmage-browser/node_modules/playwright/index.mjs');
 browser=await chromium.launch({channel:'chrome',headless:true});
 page=await browser.newPage({viewport:{width:1600,height:1050}});
 page.on('pageerror',e=>browserErrors.push(e.message));
 await pairPage(page);
 await page.locator('nav button').filter({hasText:'Match'}).click();
 await page.getByLabel('Gameplay source').selectOption('xmage');
}
async function state(){const r=await fetch(base+'/state',{signal:AbortSignal.timeout(5000)});assert.equal(r.status,200);return r.json();}
async function ready(after=-1){const end=Date.now()+20000;while(Date.now()<end){const s=await state();if(s.sequence>after&&s.actions.length)return s;if(s.scenario.startsWith('Unsupported'))throw Error(s.scenario);await new Promise(r=>setTimeout(r,80));}throw Error('No supported authoritative decision: '+JSON.stringify(await state()));}
async function send(s,a){
 let body={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:a.id,choices:[],...(s.engine?{engine:{protocolVersion:s.engine.protocolVersion,sessionId:s.engine.sessionId,playerId:s.engine.playerId,decisionId:s.engine.decision.id}}:{})};
 const post=async b=>{const r=await fetch(base+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(5000)});assert.equal(r.status,200);return r.json();};
 let receipt;
 if(page){
   await page.waitForFunction(sequence=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=sequence,s.sequence);
   const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');
   await page.locator('button[data-action-id="'+a.id+'"]').click();
   const r=await response;body=r.request().postDataJSON();receipt=await r.json();
 }else receipt=await post(body);
 assert.equal(receipt.accepted,true,receipt.error);
 assert.deepEqual(await post(body),receipt,'Idempotent receipt');
 assert.equal((await post({...body,actionId:'fabricated'})).accepted,false,'Changed duplicate rejected');
 commands.push({scenario:s.scenario,label:a.label,command:body});return ready(receipt.snapshot.sequence);
}
try{
let s=await ready(),creatureCast=false,boltCast=false,targeted=false;
const game=s.gameId;
for(let step=0;step<240;step++){
 assert.equal(s.gameId,game);assert.equal(s.connection,'connected');
 assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.players[0].id));
 assert.ok(s.cards.filter(c=>!c.visible).every(c=>c.name==null));
 snapshots.push(s);
 if(page){
   await page.waitForFunction(sequence=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=sequence,s.sequence);
   assert.equal(await page.locator('.hand .game-card').count(),s.cards.filter(c=>c.zone==='hand').length,'Angular renders the real hand');
   mkdirSync('.local/xmage-evidence',{recursive:true});
   if(s.stack.length||s.cards.some(c=>c.zone==='battlefield'&&c.name==='Raging Goblin'))await page.screenshot({path:'.local/xmage-evidence/m2-step-'+step+'.png',fullPage:true});
 }
 const offered=c=>s.actions.find(a=>a.id==='uuid:'+c?.id);
 const hand=name=>s.cards.find(c=>c.zone==='hand'&&c.name===name&&offered(c));
 const goblin=s.cards.find(c=>c.zone==='battlefield'&&c.name==='Raging Goblin');
 if(targeted&&s.stack.length===0&&s.cards.some(c=>c.zone==='graveyard'&&c.name==='Raging Goblin')&&s.cards.some(c=>c.zone==='graveyard'&&c.name==='Lightning Bolt'))break;
 let a;
 if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+s.players[0].id);
 else if(s.scenario.startsWith('GAME_ASK: Mulligan')){
   assert.equal(s.cards.filter(c=>c.zone==='hand').length,7,'Engine-dealt opening hand');
   assert.ok(['Mountain','Raging Goblin','Lightning Bolt'].every(n=>s.cards.some(c=>c.zone==='hand'&&c.name===n)),'Random opening hand lacks scenario cards: restart bridge for a new shuffled game');
   a=s.actions.find(a=>a.id==='boolean:false');
 }else if(s.scenario.startsWith('GAME_TARGET:')&&boltCast){a=offered(goblin);if(a)targeted=true;}
 else if(s.scenario.startsWith('GAME_PLAY_MANA:'))a=offered(s.cards.find(c=>c.zone==='battlefield'&&c.name==='Mountain'&&!c.tapped&&offered(c)));
 else if(s.scenario.startsWith('GAME_CHOOSE_ABILITY:')){assert.equal(s.actions.length,1,'Driver only handles a single engine-offered ability');a=s.actions[0];}
 else if(s.scenario.startsWith('GAME_SELECT:')){
   if(!creatureCast&&hand('Mountain'))a=offered(hand('Mountain'));
   else if(!creatureCast&&hand('Raging Goblin')){a=offered(hand('Raging Goblin'));creatureCast=true;}
   else if(goblin&&!boltCast&&hand('Lightning Bolt')&&s.cards.some(c=>c.zone==='battlefield'&&c.name==='Mountain'&&!c.tapped)){
     a=offered(hand('Lightning Bolt'));boltCast=true;
   }
   if(!a)a=s.actions.find(a=>a.id==='boolean:false');
 }
 if(!a)throw Error('Unsupported scenario decision: '+s.scenario+' '+JSON.stringify(s.actions));
 console.log(step,s.turn,s.phase,a.label);s=await send(s,a);
}
assert.ok(creatureCast&&boltCast&&targeted,'Creature, instant and target decisions submitted');
assert.ok(snapshots.some(s=>s.stack.some(c=>c.label==='Raging Goblin')),'Real creature stack');
assert.ok(snapshots.some(s=>s.cards.some(c=>c.zone==='battlefield'&&c.name==='Raging Goblin')),'Resolved creature');
assert.ok(snapshots.some(s=>s.stack.some(c=>c.label==='Lightning Bolt')),'Real instant stack');
const creature=snapshots.flatMap(s=>s.cards).find(c=>c.zone==='battlefield'&&c.name==='Raging Goblin');
assert.ok(snapshots.some(s=>s.stack.some(c=>c.label==='Lightning Bolt'&&c.targets.includes(creature.id))),'Authoritative stack target');
assert.ok(s.cards.some(c=>c.zone==='graveyard'&&c.name==='Raging Goblin')&&s.cards.some(c=>c.zone==='graveyard'&&c.name==='Lightning Bolt')&&s.stack.length===0,'Authoritative damage/death and stack resolution');
assert.ok(s.log.some(l=>l.startsWith('OPPONENT_PRIORITY')),'Other human seat received priority');
assert.ok(s.log.some(l=>l.startsWith('ENGINE ')),'Actual engine log');
assert.ok(s.log.some(l=>l.startsWith('GAME ')&&l.includes('Lightning Bolt')),'Player game-chat log contains actual spell');
assert.ok(s.log.some(l=>l.startsWith('OPPONENT_PRIORITY stack=1')),'Other player received priority with a real spell on the stack');
assert.deepEqual(browserErrors,[]);
if(page){
 assert.equal(await page.locator('.battlefield .game-card').filter({hasText:'Raging Goblin'}).count(),0);
 assert.equal(await page.locator('.stack-item').count(),0);
 await page.waitForFunction(()=>document.querySelector('.game-log')?.textContent?.includes('deals 3 damage'));
 await page.screenshot({path:'.local/xmage-evidence/m2-resolved.png',fullPage:true});
}
mkdirSync('.local/xmage-evidence',{recursive:true});
writeFileSync('.local/xmage-evidence/m2-gameplay.json',JSON.stringify({base,verifiedAt:new Date().toISOString(),browser:browser?.version(),browserErrors,commands,snapshots},null,2));
console.log('PASS real land, mana, creature, priority, targeted instant, resolution, graveyard and engine log via '+base);
}finally{if(browser)await closeBrowser(browser);}
