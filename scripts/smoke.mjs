// Run against the local host and Angular proxy. Leaves replay at its final frame.
import assert from 'node:assert/strict';
import './local-client.mjs';
const base='http://localhost:4200';
const json=async(path,body)=>{
 const response=await fetch(base+'/api'+path,body?{method:'POST',headers:{'Content-Type':'application/json','Origin':base},body:JSON.stringify(body)}:undefined);
 assert.equal(response.status,200,`${path} HTTP status`);return response.json();
};
const page=await fetch(base);assert.equal(page.status,200);assert.match(await page.text(),/mtgo-app/);
const collection=await json('/collection');assert.equal(collection.length,24);
const deck=await json('/deck',{name:'Smoke draft',entries:[{cardId:collection[0].id,quantity:1,sideboard:false}]});assert.equal(deck.entries[0].quantity,1);
const streamController=new AbortController();
const stream=await fetch(base+'/api/events',{signal:streamController.signal});assert.match(stream.headers.get('content-type'),/text\/event-stream/);
const reader=stream.body.getReader();const first=await reader.read();assert.match(new TextDecoder().decode(first.value),/data: /);
await reader.cancel();streamController.abort();
let state=await json('/state');assert.equal(state.sequence,1);
for(let i=0;i<12;i++){
 const action=state.actions[0];
 const command={id:crypto.randomUUID(),gameId:state.gameId,expectedSequence:state.sequence,actionId:action.id,choices:action.choices.slice(0,action.minChoices).map(c=>c.id)};
 const result=await json('/commands',command);assert.equal(result.accepted,true);state=result.snapshot;
 const duplicate=await json('/commands',command);assert.equal(duplicate.snapshot.sequence,state.sequence);
 assert.ok(state.cards.filter(c=>!c.visible).every(c=>c.name===null));
}
assert.equal(state.scenario,'Replay complete');
const forbidden=await fetch(base+'/api/deck',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.com'},body:JSON.stringify(deck)});assert.equal(forbidden.status,403);
console.log('PASS: shell HTTP, proxy, collection, deck save, SSE snapshot, twelve replay transitions, duplicate commands, hidden identities and rejected foreign origin.');
