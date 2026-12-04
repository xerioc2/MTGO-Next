import assert from 'node:assert/strict';
import '../../scripts/local-client.mjs';
import{mkdirSync,writeFileSync}from'node:fs';
const base=process.argv[2]??'http://127.0.0.1:5274/api/xmage';
const evidence=[],definiteStaleRejections=[];
async function state(){const r=await fetch(base+'/state',{signal:AbortSignal.timeout(5000)});assert.equal(r.status,200);return r.json()}
async function send(s,a){
 let command,result;
 for(let attempt=0;attempt<4;attempt++){
  command={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:a.id,choices:[],...(s.engine?{engine:{protocolVersion:s.engine.protocolVersion,sessionId:s.engine.sessionId,playerId:s.engine.playerId,decisionId:s.engine.decision.id}}:{})};
  const r=await fetch(base+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command),signal:AbortSignal.timeout(5000)});
  assert.equal(r.status,200);result=await r.json();if(result.accepted)break;
  // Only an explicit, pre-dispatch revision rejection permits a new test-player choice.
  // Transport/unknown failures are never retried, and a changed native decision fails the test.
  assert.equal(result.error,'Stale state revision');const fresh=result.snapshot;
  assert.equal(fresh.gameId,s.gameId);assert.equal(fresh.engine.sessionId,s.engine.sessionId);assert.equal(fresh.engine.playerId,s.engine.playerId);assert.equal(fresh.engine.decision.id,s.engine.decision.id);assert.equal(fresh.engine.decision.status,'open');assert.ok(fresh.actions.some(offered=>offered.id===a.id));assert.ok(fresh.sequence>s.sequence);
  definiteStaleRejections.push({commandId:command.id,sequence:s.sequence,currentSequence:fresh.sequence,decisionId:s.engine.decision.id});s=fresh;
 }
 assert.equal(result.accepted,true,result.error);
 const repeat=await(await fetch(base+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)})).json();assert.deepEqual(repeat,result,'Duplicate command must return the original receipt');
 const changed=await(await fetch(base+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...command,actionId:'changed-payload'})})).json();assert.equal(changed.accepted,false);
 return command;
}
async function wait(predicate){const end=Date.now()+15000;while(Date.now()<end){const s=await state();if(predicate(s))return s;await new Promise(r=>setTimeout(r,100))}throw Error('Timed out waiting for an authoritative callback')}
let s=await state();const initialGame=s.gameId;let landBefore=0,landPlayed=false,passed=false;
for(let step=0;step<40;step++){
 assert.equal(s.gameId,initialGame);
 assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.players[0].id),'Opponent hand must never cross projection boundary');
 assert.ok(s.cards.filter(c=>!c.visible).every(c=>c.name==null));
 evidence.push(s);
 let action;
 if(s.scenario.includes('Select a starting player')) action=s.actions.find(a=>a.id==='uuid:'+s.players[0].id);
 else if(s.scenario.startsWith('GAME_ASK: Mulligan')) action=s.actions.find(a=>a.id==='boolean:false');
 else if(s.scenario.startsWith('GAME_SELECT:')){
   if(!landPlayed){const handLand=s.cards.find(c=>c.zone==='hand'&&c.name==='Mountain'&&s.actions.some(a=>a.id==='uuid:'+c.id));action=handLand?s.actions.find(a=>a.id==='uuid:'+handLand.id):undefined;}
   if(action){landBefore=s.cards.filter(c=>c.zone==='battlefield').length;await send(s,action);s=await wait(n=>n.cards.filter(c=>c.zone==='battlefield').length>landBefore&&n.actions.length>0);landPlayed=true;evidence.push(s);console.log('PASS authoritative land play; battlefield contains '+s.cards.filter(c=>c.zone==='battlefield').map(c=>c.name).join(', '));}
   action=s.actions.find(a=>a.id==='boolean:false');
   if(landPlayed&&action){const previous=s.sequence;const priorities=s.log.filter(l=>l.startsWith('OPPONENT_PRIORITY')).length;await send(s,action);s=await wait(n=>n.sequence>previous&&n.log.filter(l=>l.startsWith('OPPONENT_PRIORITY')).length>priorities&&n.actions.length>0);passed=true;evidence.push(s);break;}
 }else if(s.actions.length===0){s=await wait(n=>n.actions.length>0);continue;}
 if(!action)throw Error('Unsupported test prompt: '+s.scenario);
 const previous=s.sequence;await send(s,action);s=await wait(n=>n.sequence>previous&&n.actions.length>0);
}
assert.ok(landPlayed,'A legal land play must reach authoritative battlefield');assert.ok(passed,'Opponent priority callback must be observed');
assert.ok(evidence.some(n=>n.cards.some(c=>c.zone==='hand'&&c.visible)),'Actual visible hand required');
// Reject fabricated and stale responses without advancing the game.
const bad={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence-100,actionId:'invented',choices:[],...(s.engine?{engine:{protocolVersion:s.engine.protocolVersion,sessionId:s.engine.sessionId,playerId:s.engine.playerId,decisionId:s.engine.decision.id}}:{})};
const rejected=await(await fetch(base+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(bad)})).json();assert.equal(rejected.accepted,false);
mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/engine-connection.json',JSON.stringify({base,verifiedAt:new Date().toISOString(),landPlayed,passed,definiteStaleRejections,automaticUncertainActionReplays:0,snapshots:evidence},null,2));
console.log('PASS local engine game, player-visible hand, legal action, resulting battlefield, opponent priority, hidden projection and stale command rejection.');
