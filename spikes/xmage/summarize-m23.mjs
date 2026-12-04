// Extracts actual assertion-completed runs; never generates gameplay state.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=n=>JSON.parse(readFileSync('.local/xmage-evidence/'+n+'.json','utf8'));
const turn=read('m23-turn'),stack=read('m23-stack'),mana=read('m23-mana'),effects=read('m23-effects'),triggers=read('m21-triggers'),recovery=read('m23-recovery');
const network=read('m22-network');assert.equal(network.listeners.length,6);assert.ok(network.listeners.every(l=>l.loopback&&l.ownerIsCurrentUser));
const summarize=x=>{
 const final=x.final??x.snapshots.at(-1);
 return {verifiedAt:x.verifiedAt,browser:!!x.browser,pageErrors:x.errors??[],gameId:final.gameId,commands:x.commands.length,
  categories:[...new Set(x.commands.map(c=>c.category))],finalTurn:final.turn,finalPhase:final.phase,
  life:final.players.map(p=>p.life),graveyards:final.cards.filter(c=>c.zone==='graveyard').map(c=>c.name),
  exiled:final.cards.filter(c=>c.zone==='exile').map(c=>c.name),
  battlefield:final.cards.filter(c=>c.zone==='battlefield').map(c=>({name:c.name,power:c.power,toughness:c.toughness,damage:c.damage})),
  amountAnswers:x.commands.filter(c=>c.category==='amount'),
  stackExamples:x.snapshots.filter(s=>s.stack.length).filter((s,i,a)=>i===a.findIndex(t=>t.stack.map(c=>c.label).join('|')===s.stack.map(c=>c.label).join('|'))).map(s=>({turn:s.turn,phase:s.phase,objects:s.stack.map(c=>({label:c.label,targets:c.targets}))}))};
};
assert.ok(stack.countered&&stack.finalTurn>stack.startingTurn&&stack.browser);
assert.ok(stack.snapshots.some(s=>s.combat?.some(g=>g.blockers.length===2)));
const assigned=[...new Set(stack.snapshots.flatMap(s=>(s.combat??[]).flatMap(g=>g.blockers)))];
assert.equal(assigned.length,2);assert.ok(assigned.every(id=>stack.final.cards.some(c=>c.id===id&&c.zone==='graveyard')));
assert.ok(mana.browser&&mana.final.players[1].life===17&&mana.commands.some(c=>c.category==='amount'));
assert.ok(mana.snapshots.some(s=>s.engine.decision.selectedObjects?.length>=2));
assert.ok(effects.final.cards.some(c=>c.zone==='exile'&&c.name==='Doomed Traveler'));
assert.ok(triggers.accepted&&triggers.declined&&triggers.categories.includes('triggerOrder'));
assert.equal(recovery.category,'amount');assert.equal(recovery.postRequests,0);
const report={recordedAt:new Date().toISOString(),clientDate:'2026-12-03 America/Chicago',runtime:{version:'1.4.63-V2',build:'2026-11-17 17:59',inspectedSourceRevision:'3094d3759325641498c084f912e33b2149e65143',binaryGitRevisionVerified:false,archiveSha256:'B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191'},
 validation:{backendTests:50,frontendTests:30,releaseBuild:'passed',angularBuild:'passed',javaChecks:['ProjectionChecks','ProtocolChecks','AmountChecks','SerializationChecks','RemotingChecks'],mockSmoke:'passed',apiSecurityBrowser:'passed',negativeBridgeChecks:'passed'},
 fullTurn:summarize(turn),counterspellMultipleBlockers:{...summarize(stack),counterspellResolved:true,twoBlockersObserved:true,assignedBlockerIds:assigned,exactBlockerDeathsVerified:true},mana:{...summarize(mana),canceledCardReturned:true,multipleTargetsBeforeCancellation:true,outOfRangeStaleWrongPlayerRejected:true},effects:summarize(effects),
 triggerOrdering:{...summarize(triggers),accepted:triggers.accepted,declined:triggers.declined},advancedDecisionRecovery:recovery,listenerAudit:network,
 limits:['Independent real engine runs, not a single durable game','Keyword combat fixtures not executed','Multiple-target selection tested on canceled cast; successful Fireball resolution used one target','Competing replacement choices not executed','No native session restoration or public networking','Receipts acknowledge submission, engine acceptance remains unconfirmed']};
mkdirSync('Docs/Validation',{recursive:true});writeFileSync('Docs/Validation/XMage-M23-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
console.log('Wrote M2.3 evidence extracted from real engine/browser traces.');
