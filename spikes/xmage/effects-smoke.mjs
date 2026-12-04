import assert from 'node:assert/strict';
import '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const api='http://127.0.0.1:5274/api/xmage',snapshots=[],commands=[];
async function ready(after=-1){for(let i=0;i<300;i++){
 const r=await fetch(api+'/state');if(r.status===503){await new Promise(r=>setTimeout(r,100));continue;}assert.equal(r.status,200);const s=await r.json();
 if(['unsupported','failed'].includes(s.engine.decision?.status))throw Error(s.scenario);
 if(s.sequence>after&&s.engine.decision?.status==='open'&&s.actions.length)return s;await new Promise(r=>setTimeout(r,80));
}throw Error('No engine decision');}
async function send(s,a){assert.ok(a,s.scenario);const e=s.engine;
 const result=await(await fetch(api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:a.id,choices:[],engine:{protocolVersion:1,sessionId:e.sessionId,playerId:e.playerId,decisionId:e.decision.id}})})).json();
 assert.equal(result.accepted,true,result.error);commands.push({prompt:s.scenario,category:e.decision.category,response:a.label});console.log(e.decision.category,a.label);return ready(result.snapshot.sequence);
}
let s=await ready(),traveler1=false,shock1=false,death=false,rip=false,traveler2=false,shock2=false,targetId,done=false;
for(let i=0;i<140;i++){
 snapshots.push(s);const me=s.engine.playerId,d=s.engine.decision,own=s.cards.filter(c=>c.owner===me&&c.zone==='battlefield');
 const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));
 const pass=s.actions.find(a=>a.id==='boolean:false');let a;
 if(shock2&&s.stack.length===0&&s.cards.some(c=>c.id===targetId&&c.zone==='exile')){
  assert.equal(own.filter(c=>c.name==='Spirit Token').length,1,'Replacement prevents the second death trigger');
  assert.ok(s.cards.filter(c=>c.zone==='graveyard').length===0,'Rest in Peace replaces subsequent graveyard transitions');done=true;break;
 }
 if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
 else if(s.scenario.startsWith('GAME_ASK: Mulligan'))a=pass;
 else if(d.category==='mana')a=offered(own.find(c=>!c.tapped&&c.name===(s.scenario.includes('{R}')?'Mox Ruby':'Mox Pearl')&&offered(c)))??offered(own.find(c=>!c.tapped&&c.name==='Plains'&&offered(c)));
 else if(d.category==='target')a=s.actions.find(a=>a.id==='uuid:'+targetId)??pass;
 else if(d.category==='ability'||d.category==='triggerOrder')a=s.actions[0];
 else if(d.category==='priority'){
  if(!traveler1){
   if(own.filter(c=>c.name==='Mox Pearl').length<3)a=offered(hand('Mox Pearl'));
   if(!a&&own.filter(c=>c.name==='Mox Ruby').length<2)a=offered(hand('Mox Ruby'));
   if(!a&&!own.some(c=>c.name==='Plains'))a=offered(hand('Plains'));
   if(!a&&own.filter(c=>c.name==='Mox Pearl').length>=3){a=offered(hand('Doomed Traveler'));if(a)traveler1=true;}
  }
  if(!a&&traveler1&&!shock1){const c=own.find(c=>c.name==='Doomed Traveler');if(c){targetId=c.id;a=offered(hand('Shock'));if(a)shock1=true;}}
  if(shock1&&!death&&own.some(c=>c.name==='Spirit Token')){assert.ok(s.cards.some(c=>c.id===targetId&&c.zone==='graveyard'));death=true;}
  if(!a&&death&&!rip){a=offered(hand('Rest in Peace'));if(a)rip=true;}
  if(!a&&rip&&!traveler2&&s.stack.length===0&&own.some(c=>c.name==='Rest in Peace')){
   assert.ok(s.cards.some(c=>c.id===targetId&&c.zone==='exile'),'ETB trigger exiled the graveyard');a=offered(hand('Doomed Traveler'));if(a)traveler2=true;
  }
  if(!a&&traveler2&&!shock2){const c=own.find(c=>c.name==='Doomed Traveler');if(c){targetId=c.id;a=offered(hand('Shock'));if(a)shock2=true;}}
  a??=pass;
 }else if(d.category==='attackers')a=pass;
 s=await send(s,a);
}
assert.ok(done&&death&&rip,'Real death, ETB and replacement effects');mkdirSync('.local/xmage-evidence',{recursive:true});
writeFileSync('.local/xmage-evidence/m23-effects.json',JSON.stringify({verifiedAt:new Date().toISOString(),commands,snapshots,final:s},null,2));
console.log('PASS actual death trigger, token, ETB exile, replacement and suppressed second death trigger.');
