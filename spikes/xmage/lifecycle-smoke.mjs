// Intentionally stops the current isolated bridge. The XMage server and mock application remain running.
import assert from 'node:assert/strict';
import '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
const api='http://127.0.0.1:5274/api',bridge='http://127.0.0.1:5280';
const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(7000)});assert.equal(r.status,200);return r.json();};
const mock=await get(api+'/state'),state=await get(api+'/xmage/state');
const credential=JSON.parse(readFileSync('.local/xmage-private/credentials.json','utf8'));
const authorization={'Authorization':'Bearer '+credential.token};
const engine={protocolVersion:1,sessionId:state.engine.sessionId,playerId:state.engine.playerId,decisionId:state.engine.decision.id};
for(const invalid of [{expectedSequence:state.sequence-1,actionId:state.actions[0]?.id??'missing'}, {expectedSequence:state.sequence,actionId:'fabricated'}]){
 const r=await fetch(api+'/xmage/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),gameId:state.gameId,choices:[],engine,...invalid})});
 assert.equal(r.status,200);assert.equal((await r.json()).accepted,false);
}
assert.equal((await fetch(bridge+'/commands',{method:'POST',headers:{'Content-Type':'application/json','Origin':'http://example.invalid'},body:'{}'})).status,403);
const cancellation=new AbortController();
const stream=await fetch(api+'/xmage/events',{signal:cancellation.signal});assert.equal(stream.status,200);
const reader=stream.body.getReader();assert.ok((await reader.read()).value.length>0);await reader.cancel();cancellation.abort();
for(const path of ['/state','/events','/commands','/shutdown']){
 const write=path==='/commands'||path==='/shutdown';
 for(const headers of [{},{Authorization:'Bearer wrong'}])assert.equal((await fetch(bridge+path,{method:write?'POST':'GET',headers:{'Content-Type':'application/json',...headers},...(write?{body:'{}'}:{})})).status,401);
}
const stop=await fetch(bridge+'/shutdown',{method:'POST',headers:{'Content-Type':'application/json',...authorization},body:'{}'});assert.equal(stop.status,200);
let stopped=false;for(let i=0;i<100;i++){try{await fetch(bridge+'/state',{signal:AbortSignal.timeout(1000)});}catch{stopped=true;break;}await new Promise(r=>setTimeout(r,100));}assert.ok(stopped,'Bridge exits after cleanup');
assert.equal((await fetch(api+'/xmage/state',{signal:AbortSignal.timeout(7000)})).status,503);
for(let i=0;i<50&&existsSync('.local/xmage-private/credentials.json');i++)await new Promise(r=>setTimeout(r,100));
assert.equal(existsSync('.local/xmage-private/credentials.json'),false,'Ephemeral credential removed after orderly exit');
assert.deepEqual(await get(api+'/state'),mock,'Engine lifecycle never advances mock');
await get(api+'/collection');await get(api+'/deck');
mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/m2-lifecycle.json',JSON.stringify({verifiedAt:new Date().toISOString(),gameId:state.gameId,unauthorizedBridgeRequestsRejected:true,staleRejected:true,fabricatedRejected:true,foreignOriginRejected:true,sseCancelled:true,orderlyBridgeExit:true,unavailableStatus:503,mockPreserved:true},null,2));
console.log('PASS stale/fabricated decisions, Origin boundary, SSE cancellation, orderly bridge exit, clear 503 and independent mock/collection/deck.');
