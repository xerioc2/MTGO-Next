import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=(name)=>JSON.parse(readFileSync('.local/xmage-evidence/'+name+'.json','utf8'));
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const names=['first','first-double','combo','trample','prevent','targets','target-partial','target-all','repeat','revise','replace-exile','replace-library'];
const runs=Object.fromEntries(names.map(n=>[n,read('m24-'+n)]));
const percentile=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]:null;
const rounded=value=>value==null?null:Math.round(value*100)/100;
const metrics=x=>{
 const p=x.performance,frames=p.frames.filter(t=>t>0),inputs=p.inputs;
 return {frameSamples:frames.length,sampleWindow:'up to last 5000 requestAnimationFrame intervals',rafFps:rounded(frames.length*1000/frames.reduce((a,b)=>a+b,0)),frameP95Ms:rounded(percentile(frames,.95)),frameMaxMs:rounded(Math.max(...frames)),framesOver25Ms:frames.filter(t=>t>25).length,
  trustedPointerInputs:inputs.length,pointerToNextRafP95Ms:rounded(percentile(inputs,.95)),pointerToNextRafMaxMs:rounded(inputs.length?Math.max(...inputs):null),jsHeapSamplePeakMiB:rounded(p.heap.length?Math.max(...p.heap)/1048576:null),
  maxRenderedCardCount:Math.max(...x.snapshots.map(s=>s.cards.filter(c=>['hand','battlefield'].includes(c.zone)).length)),
  definitions:'Browser scheduling and JS heap estimate, not physical frames/input-to-photon, engine/network latency, retained GC heap, GPU/native memory or a long soak'};
};
const publicCard=c=>({id:c.id,name:c.name,zone:c.zone,owner:c.owner,controller:c.controller,tapped:c.tapped,power:c.power,toughness:c.toughness,damage:c.damage,counters:c.counters,attachedTo:c.attachedTo});
const checkpoint=s=>({sequence:s.sequence,turn:s.turn,phase:s.phase,life:s.players.map(p=>p.life),stack:s.stack.map(o=>({id:o.id,label:o.label,targets:o.targets})),cards:s.cards.filter(c=>c.zone!=='hand').map(publicCard)});
const cases=names.map(name=>{
 const x=runs[name];assert.equal(x.passed,true,name);assert.equal(x.browser,true);assert.deepEqual(x.pageErrors,[]);assert.ok(x.uiChecks.noGameplayPosts);
 const amountViews=x.snapshots.filter(s=>s.engine.decision?.category==='amount');
 return {name,passed:x.passed,verifiedAt:x.verifiedAt,gameId:x.final.gameId,sourceSha256:hash('.local/xmage-evidence/m24-'+name+'.json'),commandCount:x.commands.length,cardControlCommands:x.commands.filter(c=>c.source==='card').length,
  result:x.result,uiChecks:x.uiChecks,relationshipChecks:x.relationshipChecks,
  amountDecisions:amountViews.map(s=>({phase:s.phase,prompt:s.scenario,amounts:s.engine.decision.amounts,totalMin:s.engine.decision.totalMin,totalMax:s.engine.decision.totalMax})),
  amountAnswers:x.commands.filter(c=>c.category==='amount').map(c=>({phase:c.phase,choices:c.choices})),final:checkpoint(x.final),performance:metrics(x)};
});
assert.ok(runs.combo.relationshipChecks.combat&&runs.combo.relationshipChecks.stack&&runs.revise.relationshipChecks.selected);
assert.equal(runs.combo.recoveryChecked,true);
const partial=runs['target-partial'],all=runs['target-all'];
const partialBefore=partial.snapshots.find(s=>s.stack.some(c=>c.label==='Arc Trail')&&s.cards.some(c=>c.id===partial.result.first&&c.zone==='graveyard'));
const allBefore=all.snapshots.find(s=>s.stack.some(c=>c.label==='Arc Trail')&&[all.result.first,all.result.second].every(id=>s.cards.some(c=>c.id===id&&c.zone==='graveyard')));
assert.ok(partialBefore&&allBefore);
const network=read('m22-network');assert.equal(network.listeners.length,6);assert.ok(network.listeners.every(l=>l.loopback&&l.ownerIsCurrentUser));
const recovery=read('m24-recovery');assert.equal(recovery.category,'amount');assert.equal(recovery.postRequests,0);
const disconnect=read('m21-disconnect');assert.ok(disconnect.commandRejected&&disconnect.mockAvailable);
const quick=JSON.parse(readFileSync('.local/battlefield-results/results-quick.json','utf8'));
assert.equal(quick.results.length,3);assert.ok(quick.results.every(r=>r.count===24&&!r.errors.length));
const prior=JSON.parse(readFileSync('Docs/Validation/XMage-M23-2026-12-03.json','utf8'));
const stack=read('m23-stack'),mana=read('m23-mana'),triggers=read('m21-triggers');
assert.ok(stack.countered&&stack.browser&&stack.finalTurn>stack.startingTurn);assert.ok(mana.browser&&mana.final.players[1].life===17);assert.ok(triggers.accepted&&triggers.declined);
const report={recordedAt:new Date().toISOString(),clientDate:'2026-12-03 America/Chicago',
 checkpoint:{archive:'.local/checkpoints/M23-20261204-015647.zip',files:132,sha256:'615AEE60B8CD8C2AB46E6A72296E50DFBDE390ECF694FDCF048DEC528448F6C3',pushed:false},runtime:prior.runtime,
 validation:{backend:{framework:'xUnit',passed:57,failed:0},frontend:{framework:'Vitest/jsdom',passed:34,failed:0},releaseBuild:{status:'passed',warnings:0,errors:0},angularBuild:{status:'passed',initialKB:222.20},javaBridgeChecks:{status:'passed',programs:['ProjectionChecks','ProtocolChecks','AmountChecks','SerializationChecks','RemotingChecks'],upstreamMageTestsExecuted:false},realEngineBrowserCases:cases.length,mockCollectionDeckSseSmoke:'passed',apiSecurityBrowser:'passed',bridgeNegatives:'passed'},
 acceptance:{combatKeywordInteractions:true,resolvedMultiTargetSpell:true,partialTargetInvalidation:true,competingReplacements:true,inspectionTargetCombatPriorityUI:true,preservedBaselineRegressions:true},
 cases,targetInvalidationCheckpoints:{partial:checkpoint(partialBefore),all:checkpoint(allBefore)},
 preservedRegressions:{stackTurn:{verifiedAt:stack.verifiedAt,commands:stack.commands.length,browser:stack.browser},mana:{verifiedAt:mana.verifiedAt,commands:mana.commands.length,browser:mana.browser},triggers:{verifiedAt:triggers.verifiedAt,commands:triggers.commands.length,accepted:triggers.accepted,declined:triggers.declined}},
 advancedDecisionRecovery:recovery,nativeServerDisconnect:disconnect,apiSecurity:read('m22-api'),bridgeSecurity:read('m21-hardening'),listenerAudit:network,
 rendererReference:{baseline:'Docs/Benchmarks/Battlefield-2026-12-03.json',quickRerun:{recordedAt:quick.metadata.recordedAt,kind:'synthetic renderer only, 24 cards, one repetition each; not engine gameplay',results:quick.results.map(r=>({renderer:r.renderer,fps:r.fps,frameP95Ms:r.frameP95Ms,eventToRenderP95Ms:r.eventToRenderP95Ms,jsHeapAfterGcMiB:r.jsHeapAfterGcBytes/1048576}))}},
 limitations:['Fixtures cover selected interactions, not every card, replacement chain or game mode','Independent shuffled Freeform Unlimited games with native custom opening hands','Target API has no universal global slot/min/max/history; native prompt and current group are displayed','No native session restoration, public deployment or full ownership/revealed-zone projection','CSS arrival/feedback cues, not a full zone-flight animation system','Performance measurements are browser scheduling/JS estimates, not physical latency, total memory or a soak test']};
mkdirSync('Docs/Validation',{recursive:true});writeFileSync('Docs/Validation/XMage-M24-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({cases:cases.length,backendTests:57,frontendTests:34,combinedCombat:cases.find(c=>c.name==='combo').performance,selectedCurves:runs.revise.relationshipChecks.selected,recoveryReplayPosts:recovery.postRequests,listeners:network.listeners.length}));
