// Negative HTTP/application tests against an actual idle XMage game. Does not submit a legal game action.
import assert from 'node:assert/strict';
import '../../scripts/local-client.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {request as httpRequest} from 'node:http';
const api='http://127.0.0.1:5274/api/xmage',bridge='http://127.0.0.1:5280';
const credential=JSON.parse(readFileSync('.local/xmage-private/credentials.json','utf8'));
const auth={Authorization:'Bearer '+credential.token};
const s=await(await fetch(api+'/state')).json();assert.equal(s.engine.protocolVersion,1);
assert.ok(s.actions.length&&s.engine.decision.status==='open');
const body={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:s.actions[0].id,choices:[],engine:{protocolVersion:1,sessionId:s.engine.sessionId,playerId:s.engine.playerId,decisionId:s.engine.decision.id}};
const cases={stale:{...body,expectedSequence:s.sequence-1},wrongPlayer:{...body,engine:{...body.engine,playerId:s.players[1].id}},wrongSession:{...body,engine:{...body.engine,sessionId:crypto.randomUUID()}},wrongDecision:{...body,engine:{...body.engine,decisionId:crypto.randomUUID()}},wrongGame:{...body,gameId:crypto.randomUUID()},unsupportedVersion:{...body,engine:{...body.engine,protocolVersion:99}},inventedChoice:{...body,actionId:'invented'},missingContext:{...body,engine:null}};
const rejected={};
for(const [name,command] of Object.entries(cases)){
 const r=await fetch(api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});assert.equal(r.status,200,name);const result=await r.json();assert.equal(result.accepted,false,name);assert.equal(result.snapshot.sequence,s.sequence,name);rejected[name]=true;
}
for(const name of ['wrongPlayer','wrongSession','wrongDecision','unsupportedVersion']){
 const r=await fetch(bridge+'/commands',{method:'POST',headers:{'Content-Type':'application/json',...auth},body:JSON.stringify(cases[name])});assert.equal(r.status,200);assert.equal((await r.json()).accepted,false,'Bridge independently rejects '+name);
}
for(const path of ['/state','/events','/commands','/shutdown','/match','/sideboard','/diagnostics','/recover','/test/miss-next-decision','/test/decision-fault'])for(const credentialHeaders of [{},{Authorization:'Bearer wrong'}]){
 const write=path==='/commands'||path==='/shutdown'||path==='/sideboard'||path==='/recover'||path==='/test/miss-next-decision'||path==='/test/decision-fault';
 const r=await fetch(bridge+path,{method:write?'POST':'GET',headers:{'Content-Type':'application/json',...credentialHeaders},...(write?{body:'{}'}:{})});assert.equal(r.status,401);
}
assert.equal((await fetch(bridge+'/state',{headers:{...auth,Origin:'http://localhost:4200'}})).status,403);
const hostStatus=await new Promise((resolve,reject)=>{const r=httpRequest(bridge+'/state',{headers:{...auth,Host:'evil.invalid:5280'}},response=>{response.resume();resolve(response.statusCode);});r.on('error',reject);r.end();});
assert.equal(hostStatus,403);
assert.equal((await fetch(api+'/state',{headers:{Origin:'http://evil.invalid'}})).status,403);
assert.equal((await fetch(bridge+'/commands',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:' '.repeat(8193)})).status,413);
const publicText=await(await fetch(api+'/state')).text();assert.ok(!publicText.includes(credential.token),'Token absent from public payload');
for(let i=0;i<2;i++){
 const response=await fetch(api+'/events'),reader=response.body.getReader();let text='';
 while(!text.includes('\n\n'))text+=new TextDecoder().decode((await reader.read()).value);
 const state=JSON.parse(text.split('data: ')[1].split('\n')[0]);assert.equal(state.gameId,s.gameId);assert.equal(state.sequence,s.sequence);await reader.cancel();
}
assert.equal((await(await fetch(api+'/state')).json()).sequence,s.sequence,'Negative tests and SSE reconnect never replay a command');
mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/m21-hardening.json',JSON.stringify({verifiedAt:new Date().toISOString(),gameId:s.gameId,sessionId:s.engine.sessionId,rejected,unauthenticatedRoutes:9,wrongCredentialsRejected:true,bridgeOriginRejected:true,hostRejected:true,apiOriginRejected:true,oversizedRejected:true,tokenAbsentFromPayload:true,viewReconnectsWithoutReplay:2},null,2));
console.log('PASS real-session negative decisions, unauthenticated endpoints, origin/host/size boundaries, token redaction and read-only SSE recovery.');
