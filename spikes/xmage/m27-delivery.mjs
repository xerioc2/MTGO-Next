// Controlled delivery faults applied only to actual native callbacks in an isolated test profile.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {EngineRun} from './m24-driver.mjs';
import {captureStall} from './m27-watchdog.mjs';
const mode=process.argv[2];assert.ok(['duplicate','delay','late','reorder'].includes(mode));
process.env.MTGONEXT_BROWSER_TRACE='1';
const run=new EngineRun(),api='http://127.0.0.1:5274/api/xmage';let result,error;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const control=async(mode,milliseconds=0)=>{const {token}=JSON.parse(readFileSync('.local/xmage-private/credentials.json','utf8'));const r=await fetch('http://127.0.0.1:5280/test/decision-fault',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({mode,milliseconds})});assert.equal(r.status,200);return r.json();};
try{
 let s=await run.start('m27-'+mode),rubies=0,cast=false,armed=false,paid=false,unknownObserved=false,duplicatePreserved=false,reorderPreserved=false;
 for(let step=0;step<150;step++){
  const d=s.engine.decision,me=s.engine.playerId,pass=s.actions.find(a=>a.id==='boolean:false'),own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));let a;
  if(cast&&paid&&s.stack.length===0&&own.some(c=>c.name==='Goblin Piker')){result={mode,gameId:s.gameId,nativePikerResolved:true,unknownObserved,duplicatePreserved,reorderPreserved,commands:run.commands.length,automaticUncertainActionReplays:0};break;}
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan'))a=pass;
  else if(d.category==='ability'||d.category==='choice')a=s.actions[0];
  else if(d.category==='target')a=s.actions.find(a=>a.id.startsWith('uuid:'))??pass;
  else if(d.category==='mana'){
   assert.ok(own.filter(c=>!c.tapped&&offered(c)).length>=1);
   if(!armed){
    assert.ok(own.filter(c=>!c.tapped&&offered(c)).length>=2,'Multiple native mana sources are offered');
    if(mode==='reorder')await control('hold_view');else await control(mode==='late'?'delay':mode,mode==='late'?20000:mode==='delay'?500:0);
    armed=true;const old=s,chosen=offered(own.find(c=>!c.tapped&&c.name==='Mox Ruby'&&offered(c)));assert.ok(chosen);
    const pending=run.send(s,chosen);
    if(mode==='late'){
     await sleep(16500);const stalled=await(await fetch(api+'/state')).json();assert.equal(stalled.engine.decision.status,'unknown');assert.equal(stalled.actions.length,0);assert.equal(await run.page.locator('button[data-action-id]:not(:disabled)').count(),0);unknownObserved=true;
     const evidence=await captureStall({root:'.local/xmage-evidence/m27-late-watchdog',traceRoot:process.env.MTGONEXT_TEST_TRACE_ROOT??'.local/xmage-evidence/m27-trace',page:run.page,latest:stalled,reason:'controlled delayed native mana callback'});assert.equal(evidence.classification,'controlled_delay_before_normalization');const waits=JSON.parse(readFileSync(evidence.directory+'/native-threads.json','utf8'));assert.ok(waits.processes.some(p=>p.role==='engine'&&p.waitingHumanResponse>0),'Real native wait state was captured without thread names or hidden data');
    }
    s=await pending;assert.notEqual(s.engine.decision.id,old.engine.decision.id);assert.equal(s.engine.decision.category,'mana');assert.ok(s.scenario.includes('Pay {1}'),'Fresh actual native remaining generic payment');
    if(mode==='duplicate'){await sleep(150);const after=await(await fetch(api+'/state')).json();assert.equal(after.engine.decision.id,s.engine.decision.id);duplicatePreserved=true;}
    if(mode==='reorder'){
     let held=await control('inspect');
     if(!held.heldView){a=offered(s.cards.find(c=>c.zone==='battlefield'&&!c.tapped&&c.name==='Mox Ruby'&&offered(c)));s=await run.send(s,a);paid=true;held=await control('inspect');}
     for(let i=0;i<80&&!held.heldView;i++){
      const offeredPass=s.actions.find(a=>a.id==='boolean:false'),next=s.engine.decision.category==='target'?s.actions.find(a=>a.id.startsWith('uuid:')):offeredPass;
      assert.ok(next,'A native priority/cleanup response is offered while waiting for an informational view');s=await run.send(s,next);held=await control('inspect');
     }
     assert.equal(held.heldView,true,'An actual native view was held before releasing it out of order');const decision=s.engine.decision.id;await control('release');await sleep(120);const after=await(await fetch(api+'/state')).json();assert.equal(after.engine.decision.id,decision);assert.equal(after.engine.decision.status,'open');reorderPreserved=true;s=after;
    }
    continue;
   }
   a=s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&c.name==='Mox Ruby'&&offered(c)));paid=true;
  }else if(d.category==='priority'){
   if(rubies<2){a=offered(hand('Mox Ruby'));if(a)rubies++;}
   if(!a&&rubies>=2&&!cast){a=offered(hand('Goblin Piker'));if(a)cast=true;}
   a??=pass;
  }else if(['attackers','blockers','question'].includes(d.category))a=pass;
  assert.ok(a,'Expected explicitly offered response: '+s.scenario);s=await run.send(s,a);
 }
 assert.ok(result?.nativePikerResolved,'Actual two-step native payment completed');if(mode==='late')assert.ok(unknownObserved);if(mode==='duplicate')assert.ok(duplicatePreserved);if(mode==='reorder')assert.ok(reorderPreserved);
 const front=await run.page.evaluate(()=>window.__mtgoDecisionTrace?.());assert.ok(front?.rows.some(r=>r.stage==='frontend.ui_presented'));mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/m27-'+mode+'-frontend.json',JSON.stringify(front,null,2));
 console.log('PASS actual native decision delivery:',mode,'two-step mana, authoritative creature, no uncertain replay.');
}catch(e){error=e;throw e;}finally{await run.finish(result,error);}
