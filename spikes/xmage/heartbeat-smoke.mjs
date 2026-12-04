import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import '../../scripts/local-client.mjs';
const api='http://127.0.0.1:5274/api/xmage';
const get=async()=>{const r=await fetch(api+'/state');assert.equal(r.status,200);return r.json();};
const first=await get(),start=Date.now();
for(let i=0;i<44;i++){
 await new Promise(r=>setTimeout(r,5000));const s=await get();assert.equal(s.gameId,first.gameId);assert.equal(s.connection,'connected');
 if(i%6===0)console.log('Native heartbeat idle verification remains connected.');
}
const s=await get(),a=s.actions.find(a=>a.id==='boolean:false');assert.ok(a&&s.engine.decision.category==='priority');
const e=s.engine,command={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:a.id,choices:[],engine:{protocolVersion:1,sessionId:e.sessionId,playerId:e.playerId,decisionId:e.decision.id}};
const receipt=await(await fetch(api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)})).json();assert.ok(receipt.accepted);
let changed=false;for(let i=0;i<100;i++){const n=await get();if(n.sequence>receipt.snapshot.sequence&&n.actions.length&&n.engine.decision.id!==e.decision.id){changed=true;break;}await new Promise(r=>setTimeout(r,100));}assert.ok(changed,'Engine still processes decisions after prior expiry window');
writeFileSync('.local/xmage-evidence/m22-heartbeat.json',JSON.stringify({verifiedAt:new Date().toISOString(),gameId:s.gameId,idleMilliseconds:Date.now()-start,connected:true,postIdleActionAuthoritative:true,restored:false},null,2));
console.log('PASS native keepalive beyond 220 seconds and subsequent authoritative engine action.');
