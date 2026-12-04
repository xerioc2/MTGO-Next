// Stop the owned test XMage server externally first. No Java process enumeration or termination here.
import assert from 'node:assert/strict';
import '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const api='http://127.0.0.1:5274/api';let s;
for(let i=0;i<300;i++){
 const r=await fetch(api+'/xmage/state');assert.equal(r.status,200);s=await r.json();
 if(s.connection==='disconnected')break;
 await new Promise(r=>setTimeout(r,100));
}
assert.equal(s.connection,'disconnected');assert.equal(s.actions.length,0);assert.equal(s.engine.decision.status,'disconnected');
const e=s.engine;
const r=await fetch(api+'/xmage/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:'boolean:false',choices:[],engine:{protocolVersion:1,sessionId:e.sessionId,playerId:e.playerId,decisionId:e.decision.id}})});
assert.equal(r.status,200);assert.equal((await r.json()).accepted,false);
assert.equal((await fetch(api+'/state')).status,200);
mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/m21-disconnect.json',JSON.stringify({verifiedAt:new Date().toISOString(),gameId:s.gameId,connection:s.connection,actions:s.actions.length,decision:s.engine.decision.status,commandRejected:true,mockAvailable:true,restorationTested:false},null,2));
console.log('PASS actual XMage server disconnect invalidates decisions and rejects commands; mock remains available. Session restoration is not claimed.');
