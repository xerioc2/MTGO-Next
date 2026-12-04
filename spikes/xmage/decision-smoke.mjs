// Additional real-engine integration scenarios. Select a matching launcher -Scenario first.
import assert from 'node:assert/strict';
import '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const mode=process.argv[2];assert.ok(['triggers','combat'].includes(mode));
const api='http://127.0.0.1:5274/api/xmage',snapshots=[],commands=[],categories=new Set();
async function ready(after=-1){for(let i=0;i<250;i++){
 const r=await fetch(api+'/state');assert.equal(r.status,200);const s=await r.json();
 if(s.engine?.decision?.status==='unsupported')throw Error(s.scenario);
 if(s.sequence>after&&s.actions.length&&s.engine.decision.status==='open')return s;
 await new Promise(r=>setTimeout(r,80));
}throw Error('Engine did not offer a supported decision');}
async function send(s,a){
 const e=s.engine;
 const command={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:a.id,choices:[],engine:{protocolVersion:1,sessionId:e.sessionId,playerId:e.playerId,decisionId:e.decision.id}};
 const r=await fetch(api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});assert.equal(r.status,200);
 const result=await r.json();assert.equal(result.accepted,true,result.error);assert.equal(result.snapshot.engine.submission.status,'queued');assert.equal(result.snapshot.engine.submission.engineAcceptance,'unconfirmed');
 commands.push({category:e.decision.category,prompt:s.scenario,response:a.label,decisionId:e.decision.id,sequence:s.sequence});
 console.log(s.turn,s.phase,e.decision.category,a.label);
 const next=await ready(result.snapshot.sequence);
 const duplicateDecision=await(await fetch(api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...command,id:crypto.randomUUID(),expectedSequence:next.sequence})})).json();
 assert.equal(duplicateDecision.accepted,false,'Completed decision cannot be resubmitted under a new command ID');
 assert.match(duplicateDecision.error,/decision/i);
 return duplicateDecision.snapshot;
}
let s=await ready(),declined=0,accepted=0,blocked=false,zeroBlockers=false,blockLife,finished=false;
for(let i=0;i<180;i++){
 snapshots.push(s);const e=s.engine,d=e.decision;categories.add(d.category);
 assert.equal(e.playerId,s.players[0].id);assert.equal(d.revision,s.sequence);
 assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===e.playerId));
 const offered=c=>c?s.actions.find(a=>a.id==='uuid:'+c.id):undefined;
 const own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===e.playerId);
 const hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));
 const pass=s.actions.find(a=>a.id==='boolean:false');let a;
 if(mode==='triggers'&&declined&&accepted&&s.stack.length===0&&s.players[0].life>20&&d.category==='priority'){finished=true;break;}
 if(mode==='combat'&&blocked&&s.cards.filter(c=>c.zone==='graveyard'&&c.name==='Raging Goblin').length>=2){assert.equal(s.players[0].life,blockLife);finished=true;break;}
 if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+e.playerId);
 else if(s.scenario.startsWith('GAME_ASK: Mulligan')){assert.equal(s.cards.filter(c=>c.zone==='hand').length,7);a=pass;}
 else if(d.category==='mana')a=offered(own.find(c=>!c.tapped&&c.name===(mode==='triggers'?'Plains':'Mountain')&&offered(c)));
 else if(d.category==='triggerOrder'||d.category==='ability')a=s.actions[0];
 else if(d.category==='question'&&mode==='triggers'){
   assert.ok(/gain|Soul|trigger/i.test(s.scenario),'Known optional trigger prompt');
   if(!declined){a=pass;declined++;}else{a=s.actions.find(a=>a.id==='boolean:true');accepted++;}
 }else if(d.category==='blockers'&&mode==='combat'){
   if(!zeroBlockers){a=pass;zeroBlockers=true;}
   else if(!blocked){a=offered(own.find(c=>c.name==='Raging Goblin'&&offered(c)));if(a){blocked=true;blockLife=s.players[0].life;}}
   if(!a)a=pass;
 }else if(d.category==='attackers')a=pass; // Explicit zero attackers; engine validates the declaration.
 else if(d.category==='target'&&mode==='combat')a=s.actions.find(a=>a.id.startsWith('uuid:')); // Only engine-offered attacker/defender pair.
 else if(d.category==='priority'){
   const land=mode==='triggers'?'Plains':'Mountain';
   if(hand(land))a=offered(hand(land));
   if(!a&&mode==='triggers'){
     const wardens=own.filter(c=>c.name==='Soul Warden').length,attendants=own.filter(c=>c.name==="Soul's Attendant").length;
     // Attendant first gives optional triggers on both later Wardens, before a tiny test deck can empty in either seat.
     const name=!attendants?"Soul's Attendant":'Soul Warden';
     a=offered(hand(name));
   }
   if(!a&&mode==='combat'&&!own.some(c=>c.name==='Raging Goblin'))a=offered(hand('Raging Goblin'));
   if(!a)a=pass;
 }
 if(!a)throw Error('Unsupported test decision '+s.scenario+' '+JSON.stringify(s.actions));
 s=await send(s,a);
}
assert.ok(finished,'Real scenario completed');
if(mode==='triggers'){assert.ok(categories.has('triggerOrder'),'Engine asked to order distinct triggers');assert.ok(declined&&accepted,'Optional trigger accepted and declined');assert.ok(commands.some(c=>c.category==='mana'&&c.prompt.includes('{W}')),'White mana payment');}
else{assert.ok(categories.has('attackers')&&categories.has('blockers')&&zeroBlockers,'Zero attackers, zero blockers and a real blocker decision');}
mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/m21-'+mode+'.json',JSON.stringify({verifiedAt:new Date().toISOString(),gameId:s.gameId,categories:[...categories],declined,accepted,blocked,zeroBlockers,commands,snapshots},null,2));
console.log('PASS actual XMage '+mode+' decisions, engine state, ownership and queued/callback distinction.');
