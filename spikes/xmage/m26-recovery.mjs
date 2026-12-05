import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {activateOfferedAction} from './ui-activation.mjs';
const api='http://127.0.0.1:5274/api',mode=process.argv[2]??'priority',b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:1600,height:1050}});
const get=async path=>{const r=await fetch(api+path);return r.ok?r.json():null;};const delay=ms=>new Promise(r=>setTimeout(r,ms));let posts=0,definiteStaleRejections=0;
p.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/xmage/commands'))posts++;});
async function ready(){for(let i=0;i<400;i++){const s=await get('/xmage/state');if(s?.engine?.decision?.status==='open'&&s.actions.length)return s;await delay(60);}throw Error('No current native decision');}
async function action(s,id){
 for(let selection=0;selection<4;selection++){
  assert.ok(s.actions.some(a=>a.id===id),'Choose only a currently offered native response');
  const response=p.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');response.catch(()=>{});let activation;
  for(let i=0;i<100;i++){activation=await activateOfferedAction(p,{actionId:id,session:s.engine.sessionId,game:s.gameId,decision:s.engine.decision.id,sequence:s.sequence});if(activation.started)break;await delay(60);}
  assert.ok(activation?.started,'No fetch began; decision/controls changed before activation');const receipt=await(await response).json();
  if(receipt.accepted)return ready();
  // A definite revision rejection occurs before native enqueue. This is a new AI
  // selection from a fresh view, never a repeat after a started/uncertain native action.
  assert.equal(receipt.accepted,false);assert.equal(receipt.error,'Stale state revision');assert.equal(receipt.snapshot.engine.decision.id,s.engine.decision.id);assert.equal(receipt.snapshot.engine.decision.status,'open');
  definiteStaleRejections++;s=await ready();
 }throw Error('Definite stale-state rejection bound exceeded');
}
try{
 await pairPage(p);await p.locator('nav button').filter({hasText:'Match'}).click();await p.getByLabel('Gameplay source').selectOption('xmage');
 let match=await get('/xmage/match');if(['idle','failed','finished'].includes(match.status)){
  await p.locator('.match-lifecycle > details').first().evaluate(el=>el.open=true);const deck=(await get('/decks')).decks.find(d=>d.name==='Modern red starter');await p.getByLabel('Saved deck',{exact:true}).selectOption(deck.id);await p.getByLabel('Local opponent',{exact:true}).selectOption('practice');await p.getByRole('button',{name:'Validate deck and start match',exact:true}).click();
 }
 let s=await ready(),declaredSpell,manaContext;for(let i=0;i<8&&s.engine.decision.category!=='priority';i++)s=await action(s,s.scenario.includes('Select a starting player')?'uuid:'+s.engine.playerId:'boolean:false');
 assert.equal(s.engine.decision.category,'priority');
 if(mode==='sideboard'){await p.getByLabel('Confirm concession',{exact:true}).check();await p.getByRole('button',{name:'Concede this game',exact:true}).click();s=await ready();assert.equal(s.engine.decision.category,'sideboard');}
 if(mode==='target'){
  for(let step=0;step<160;step++){
   const d=s.engine.decision;if(d.category==='target'&&declaredSpell&&!s.scenario.includes('starting player'))break;
   let a=s.actions.find(a=>a.id==='boolean:false'),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId);
   if(d.category==='priority'){const hand=s.cards.filter(c=>c.zone==='hand'&&offered(c)),land=hand.find(c=>c.types?.includes('LAND')),spell=hand.find(c=>c.types?.includes('INSTANT')||c.types?.includes('SORCERY'));a=offered(land)??offered(spell)??a;if(a?.id==='uuid:'+spell?.id)declaredSpell={id:spell.id,name:spell.name};}
   else if(d.category==='mana')a=offered(own.find(c=>!c.tapped&&c.types?.includes('LAND')&&offered(c)))??s.actions.find(a=>a.id.startsWith('mana:'))??a;
   else if(d.category==='choice'||d.category==='ability')a=s.actions[0];
   else if(d.category==='target')a=s.actions.find(a=>a.id.startsWith('uuid:'))??a;
   assert.ok(a,s.scenario);s=await action(s,a.id);
  }assert.equal(s.engine.decision.category,'target');
 }
 if(mode==='mana'){
  for(let step=0;step<900;step++){
   const d=s.engine.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),lands=own.filter(c=>!c.tapped&&c.types?.includes('LAND')&&offered(c));let a=s.actions.find(a=>a.id==='boolean:false');
   if(d.category==='mana'&&s.scenario.includes('{R}')&&/\{[1-9]/.test(s.scenario)&&lands.length>=2){const before=s.scenario;s=await action(s,offered(lands[0]).id);assert.equal(s.engine.decision.category,'mana');assert.notEqual(s.scenario,before);manaContext={originalPrompt:before,remainingPrompt:s.scenario,offeredSources:lands.length,firstPaymentExecuted:true};break;}
   if(d.category==='priority'){const hand=s.cards.filter(c=>c.zone==='hand'&&offered(c));a=offered(hand.find(c=>c.types?.includes('LAND')))??offered(hand.find(c=>['Goblin Piker','Hill Giant','Volcanic Hammer','Lava Axe'].includes(c.name)))??a;if(a?.id.startsWith('uuid:')){const card=hand.find(c=>'uuid:'+c.id===a.id);if(card&&!card.types?.includes('LAND'))declaredSpell={id:card.id,name:card.name};}}
   else if(d.category==='target')a=s.actions.find(a=>a.id==='uuid:'+s.players.find(p=>p.id!==s.engine.playerId).id)??s.actions.find(a=>a.id.startsWith('uuid:'))??a;
   else if(d.category==='mana')a=s.actions.find(a=>a.id.startsWith('mana:'))??offered(lands[0])??a;
   else if(d.category==='choice'||d.category==='ability')a=s.actions[0];
   assert.ok(a,s.scenario);s=await action(s,a.id);
  }assert.ok(manaContext,'A real colored payment completed before crash during the remaining generic cost');
 }
 const before=s,postCount=posts,oldCommand={id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:s.actions[0].id,choices:[],engine:{protocolVersion:1,sessionId:s.engine.sessionId,playerId:s.engine.playerId,decisionId:s.engine.decision.id}};
 const owned=readdirSync('.local/engine-runs').map(d=>'.local/engine-runs/'+d).find(d=>{try{const o=JSON.parse(readFileSync(d+'/ownership.json','utf8'));return o.sessionId===s.engine.sessionId&&o.testControls;}catch{return false;}});assert.ok(owned,'Owned test supervisor required');
 let activeReloadRefused=false;
 if(process.argv.includes('--verify-reload-guard')){writeFileSync(owned+'/control','reload');await delay(1200);const still=await get('/xmage/match');assert.equal(still?.sessionId,before.engine.sessionId,'Test reload must preserve the active bridge');assert.equal(still?.tableId,before.engine.match.tableId);activeReloadRefused=true;}
 writeFileSync(owned+'/control','bridge');let restored;
 for(let i=0;i<500;i++){const m=await get('/xmage/match');if(m&&m.sessionId!==before.engine.sessionId&&m.recovery?.stage==='restored'){restored=m;break;}await delay(100);}assert.ok(restored,'Native bridge restoration completed');
 assert.equal(restored.tableId,before.engine.match.tableId);assert.equal(restored.recovery.fromSessionId,before.engine.sessionId);assert.equal(restored.viewerPlayerId,before.engine.playerId);
 await p.getByText('Session restored from the engine.',{exact:false}).waitFor({timeout:20000});assert.equal(posts,postCount,'No automatic gameplay replay');
 let sideboardNegativeChecks=[];
 if(mode==='sideboard'){
  assert.equal(restored.status,'sideboarding');assert.notEqual(restored.sideboardDecisionId,before.engine.decision.id);await p.getByLabel('Recovered sideboard',{exact:true}).waitFor();
  const decision={id:crypto.randomUUID(),protocolVersion:1,sessionId:restored.sessionId,tableId:restored.tableId,playerId:restored.viewerPlayerId,decisionId:restored.sideboardDecisionId,expectedRevision:restored.revision,choices:restored.sideboard.map(row=>row.id+':'+row.main)};
  for(const [name,change]of Object.entries({oldGeneration:{sessionId:before.engine.sessionId},oldDecision:{decisionId:before.engine.decision.id},wrongPlayer:{playerId:crypto.randomUUID()},wrongTable:{tableId:crypto.randomUUID()},staleRevision:{expectedRevision:restored.revision-1},wrongVersion:{protocolVersion:2}})){
   const r=await fetch(api+'/xmage/sideboard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...decision,...change,id:crypto.randomUUID()})});assert.equal(r.status,200,name);assert.equal((await r.json()).accepted,false,name);sideboardNegativeChecks.push(name);
  }
  const credential=JSON.parse(readFileSync('.local/xmage-private/credentials.json','utf8'));
  for(const change of [{protocolVersion:1.5},{expectedRevision:restored.revision+.5}]){
   const r=await fetch('http://127.0.0.1:5280/sideboard',{method:'POST',headers:{Authorization:'Bearer '+credential.token,'Content-Type':'application/json'},body:JSON.stringify({...decision,...change,id:crypto.randomUUID()})});assert.equal(r.status,400,'Fractional context must not be truncated');sideboardNegativeChecks.push('fractional-'+Object.keys(change)[0]);
  }
  mkdirSync('.local/xmage-evidence',{recursive:true});await p.screenshot({path:'.local/xmage-evidence/m26-recovered-sideboard.png',fullPage:true});
  await p.getByRole('button',{name:'Confirm sideboard',exact:true}).click();s=await ready();assert.equal(s.engine.match.gameNumber,2);
 }else{
  s=await ready();assert.equal(s.gameId,before.gameId);assert.notEqual(s.engine.decision.id,before.engine.decision.id);
  if(process.argv.includes('--verify-late-start')){
   const decision=s.engine.decision.id,traceRoot=process.env.MTGONEXT_TEST_TRACE_ROOT??'.local/xmage-evidence/m27-trace';let preserved;
   for(let i=0;i<80;i++){
    const events=readFileSync(traceRoot+'/bridge.ndjson','utf8').trim().split('\n').filter(Boolean).map(JSON.parse).filter(r=>r.sessionId===s.engine.sessionId);
    preserved=events.find(r=>r.stage==='native.start_preserved');if(preserved){assert.ok(events.some(r=>r.stage==='test.start_held'),'Actual native startup callback was deliberately delayed');break;}await delay(75);
   }
   assert.ok(preserved,'Delayed actual START_GAME preserved a fresh native query');const after=await ready();assert.equal(after.engine.decision.id,decision,'Startup metadata must not replace or clear the fresh ticket');assert.equal(after.engine.match.status,'playing');s=after;
  }
  if((mode==='target'||mode==='mana')&&s.engine.decision.category!==before.engine.decision.category){assert.equal(s.engine.decision.category,'priority');assert.ok(s.cards.some(c=>c.id===declaredSpell.id&&c.zone==='hand'),'Native reconnect canceled the announcement and returned the exact spell to hand');}else assert.equal(s.engine.decision.category,before.engine.decision.category);
  const rejected=await(await fetch(api+'/xmage/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(oldCommand)})).json();assert.equal(rejected.accepted,false);
  let id=mode==='target'&&s.engine.decision.category==='target'?s.actions.find(a=>a.id==='uuid:'+s.players.find(p=>p.id!==s.engine.playerId).id)?.id:s.actions.find(a=>a.id==='boolean:false')?.id;
  if(mode==='mana'&&s.engine.decision.category==='mana'){manaContext.restoredPrompt=s.scenario;id=s.actions.find(a=>a.id.startsWith('mana:'))?.id??s.actions.find(a=>a.id.startsWith('uuid:')&&s.cards.some(c=>a.id==='uuid:'+c.id&&c.zone==='battlefield'&&!c.tapped&&c.types?.includes('LAND')))?.id;}
  assert.ok(id);await action(s,id);
 }
 mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/m26-recovery-'+mode+'.json',JSON.stringify({verifiedAt:new Date().toISOString(),mode,originalGame:before.gameId,restoredGame:s.gameId,tablePreserved:true,playerPreserved:true,newPublicGeneration:true,newDecision:true,oldCommandsRejected:true,automaticGameplayReplays:0,definiteStaleRejections,postRecoveryAction:true,originalCategory:before.engine.decision.category,restoredCategory:s.engine.decision.category,declaredSpell,manaContext,recovery:restored.recovery,activeReloadRefused,sideboardNegativeChecks},null,2));
 console.log('PASS actual bridge-process recovery:',mode,'same native match/player, new decision generation, no gameplay replay.');
}catch(error){mkdirSync('.local/xmage-evidence',{recursive:true});await p.screenshot({path:'.local/xmage-evidence/m26-recovery-'+mode+'-failure.png',fullPage:true});throw error;}
finally{await closeBrowser(b);}
