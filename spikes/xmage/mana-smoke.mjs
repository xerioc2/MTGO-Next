import assert from 'node:assert/strict';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const api='http://127.0.0.1:5274/api/xmage',snapshots=[],commands=[];
let browser,page;const errors=[];
if(process.env.XMAGE_BROWSER==='1'){
 await ready(); // A listening bridge can still be waiting for its first native game callback.
 const {chromium}=await import('../../.local/xmage-browser/node_modules/playwright/index.mjs');
 browser=await chromium.launch({channel:'chrome',headless:true});page=await browser.newPage({viewport:{width:1600,height:1100}});
 page.on('pageerror',e=>errors.push(e.message));await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
}
async function ready(after=-1){for(let i=0;i<300;i++){
 const r=await fetch(api+'/state');if(r.status===503){await new Promise(r=>setTimeout(r,100));continue;}assert.equal(r.status,200);const s=await r.json();
 if(s.engine.decision?.status==='unsupported'||s.engine.decision?.status==='failed')throw Error(s.scenario);
 if(s.sequence>after&&s.engine.decision?.status==='open'&&s.actions.length)return s;
 await new Promise(r=>setTimeout(r,80));
}throw Error('No engine decision');}
async function post(s,a,choices=[]){const e=s.engine;return(await fetch(api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:a.id,choices,engine:{protocolVersion:1,sessionId:e.sessionId,playerId:e.playerId,decisionId:e.decision.id}})})).json();}
async function send(s,a,choices=[]){
 assert.ok(a,s.scenario+' '+JSON.stringify(s.actions));let receipt;
 if(page){
  await page.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=n,s.sequence);
  for(let i=0;i<choices.length;i++)await page.getByLabel('Amount '+(i+1),{exact:true}).fill(choices[i]);
  const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');await page.locator('button[data-action-id="'+a.id+'"]').click();receipt=await(await response).json();
 }else receipt=await post(s,a,choices);
 assert.equal(receipt.accepted,true,receipt.error);commands.push({prompt:s.scenario,category:s.engine.decision.category,response:a.label,choices});console.log(s.engine.decision.category,a.label,choices.join(','));return ready(receipt.snapshot.sequence);
}
try{
 let s=await ready(),lotus=false,color=false,reef=false,bears=false,recruit=false,cancelCast=false,canceled=false,fireball=false,x=false,target=false,invalidRejected=false,canceledCardId;
 for(let i=0;i<150;i++){
  snapshots.push(s);const e=s.engine,d=e.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.owner===e.playerId);
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));
  const pass=s.actions.find(a=>a.id==='boolean:false');let a,values=[];
  if(x&&target&&s.stack.length===0&&s.players[1].life===17){assert.ok(canceled&&color&&bears&&recruit&&reef&&invalidRejected);break;}
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+e.playerId);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan')){assert.equal(s.cards.filter(c=>c.zone==='hand').length,30);a=pass;}
  else if(d.category==='choice'){
   a=s.actions.find(a=>/white/i.test(a.label))??s.actions[0];color=true;
  }else if(d.category==='ability'){
   if(lotus&&!color)a=s.actions.find(a=>/Add three|three mana/i.test(a.label))??s.actions[0];
   else if(reef)a=s.actions.find(a=>/Add.*\{U\}/i.test(a.label))??s.actions[0];
   else a=s.actions[0];
  }else if(d.category==='amount'){
   a=s.actions.find(a=>a.id==='amount');values=[cancelCast&&!canceled?'9':'3'];
   if(!invalidRejected){
    execFileSync(process.execPath,['spikes/xmage/recovery-browser.mjs'],{env:{...process.env,XMAGE_RECOVERY_EVIDENCE:'m23'},stdio:'inherit',timeout:45000});
    const bad=await post(s,a,['2147483648']);assert.equal(bad.accepted,false);invalidRejected=true;
    assert.equal((await post({...s,sequence:s.sequence-1},a,['3'])).accepted,false,'Stale amount rejected');
    assert.equal((await post({...s,engine:{...s.engine,playerId:s.players[1].id}},a,['3'])).accepted,false,'Wrong player amount rejected');
   }
   if(canceled)x=true;
  }else if(d.category==='target'){
   a=s.actions.find(a=>a.id==='uuid:'+s.players[1].id);
   if(!a&&!canceled){const bear=own.find(c=>c.name==='Grizzly Bears');if(bear&&!d.selectedObjects?.includes(bear.id))a=offered(bear);}
   a??=pass;if(canceled&&a?.id.startsWith('uuid:'))target=true;
  }else if(d.category==='mana'){
   if(cancelCast&&!canceled){a=pass;canceled=true;}
   else a=offered(own.find(c=>!c.tapped&&s.scenario.includes('{G}')&&c.name==='Mox Emerald'&&offered(c)))??offered(own.find(c=>!c.tapped&&s.scenario.includes('{R}')&&c.name==='Mox Ruby'&&offered(c)))??s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&offered(c)));
  }else if(d.category==='priority'){
   for(const n of ['Mox Ruby','Mox Emerald','Mox Pearl','Black Lotus']){
    const required=n==='Mox Ruby'?3:1;if(own.filter(c=>c.name===n).length<required&&!lotus){a=offered(hand(n));if(a)break;}
   }
   if(!a&&!lotus&&own.some(c=>c.name==='Black Lotus')){a=offered(own.find(c=>c.name==='Black Lotus'));if(a)lotus=true;}
   if(!a&&color&&!reef){a=offered(hand('Shivan Reef'));if(!a){a=offered(own.find(c=>c.name==='Shivan Reef'&&!c.tapped));if(a)reef=true;}}
   if(!a&&reef&&!bears){a=offered(hand('Grizzly Bears'));if(a)bears=true;}
   if(!a&&bears&&own.some(c=>c.name==='Grizzly Bears')&&!recruit){a=offered(hand('Boros Recruit'));if(a)recruit=true;}
   if(!a&&recruit&&own.some(c=>c.name==='Boros Recruit')&&!cancelCast){const c=hand('Fireball');a=offered(c);if(a){cancelCast=true;canceledCardId=c.id;}}
   if(!a&&canceled&&!fireball&&s.stack.length===0){assert.ok(s.cards.some(c=>c.id===canceledCardId&&c.zone==='hand'),'Exact canceled card returned to authoritative hand');a=offered(hand('Fireball'));if(a)fireball=true;}
   a??=pass;
  }else if(d.category==='attackers')a=pass;
  s=await send(s,a,values);
 }
 assert.ok(x&&target&&s.players[1].life===17,'XMage resolved X=3 Fireball');assert.equal(errors.length,0);
 assert.ok(snapshots.some(s=>s.engine.decision.selectedObjects?.length>=2),'Native multi-target selection before canceling the first cast');
 mkdirSync('.local/xmage-evidence',{recursive:true});if(page)await page.screenshot({path:'.local/xmage-evidence/m23-mana.png',fullPage:true});
 writeFileSync('.local/xmage-evidence/m23-mana.json',JSON.stringify({verifiedAt:new Date().toISOString(),browser:!!page,errors,commands,snapshots,final:s},null,2));
 console.log('PASS actual mana choices, generic/colored/hybrid, X, canceled payment and bounded rejection.');
}finally{if(browser)await closeBrowser(browser);}
