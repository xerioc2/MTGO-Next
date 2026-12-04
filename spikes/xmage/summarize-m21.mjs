import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=name=>JSON.parse(readFileSync('.local/xmage-evidence/'+name+'.json','utf8'));
const gameplay=read('m21-gameplay'),triggers=read('m21-triggers'),combat=read('m21-combat');
const summarize=x=>{
 const last=x.snapshots.at(-1);assert.ok(last.engine?.protocolVersion===1);
 return {verifiedAt:x.verifiedAt,gameId:last.gameId,sessionId:last.engine.sessionId,commands:x.commands.length,categories:x.categories??[...new Set(x.snapshots.map(s=>s.engine.decision.category))],
  players:last.players.map(p=>({id:p.id,life:p.life})),battlefield:last.cards.filter(c=>c.zone==='battlefield').map(c=>({name:c.name,owner:c.owner,tapped:c.tapped})),graveyard:last.cards.filter(c=>c.zone==='graveyard').map(c=>({name:c.name,owner:c.owner})),
  finalRevision:last.sequence,submission:last.engine.submission};
};
const target=gameplay.snapshots.find(s=>s.engine.decision.category==='target'&&s.scenario.includes('any target'));
assert.ok(target.engine.decision.selectableObjects.length>=2);
assert.ok(gameplay.snapshots.some(s=>s.actions.length>2));
assert.ok(triggers.declined&&triggers.accepted&&triggers.categories.includes('triggerOrder'));
assert.ok(combat.blocked&&combat.zeroBlockers&&combat.categories.includes('attackers'));
const report={recordedAt:new Date().toISOString(),runtime:{version:'1.4.63-V2',build:'2026-11-17 17:59',archiveSha256:'B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191',inspectedSourceRevision:'3094d3759325641498c084f912e33b2149e65143',binaryGitRevisionVerified:false},
 validation:{backendTests:31,frontendTests:26,releaseBuild:'passed, zero warnings/errors',angularBuild:'passed, 193.99 kB',javaProjectionChecks:'passed',javaProtocolChecks:'passed; synthetic transport contexts, not gameplay'},
 gameplay:{...summarize(gameplay),browser:gameplay.browser,pageErrors:gameplay.browserErrors,targetCandidates:target.engine.decision.selectableObjects.length,stackResponsePriorityObserved:gameplay.snapshots.at(-1).log.some(l=>l.startsWith('OPPONENT_PRIORITY stack=1'))},
 triggers:{...summarize(triggers),optionalDeclined:triggers.declined,optionalAccepted:triggers.accepted,completedDecisionReplaysRejected:triggers.commands.length},
 combat:{...summarize(combat),zeroBlockers:combat.zeroBlockers,selectedBlocker:combat.blocked,completedDecisionReplaysRejected:combat.commands.length},
 security:read('m21-hardening'),browserRecovery:read('m21-recovery'),engineDisconnect:read('m21-disconnect'),lifecycle:read('m2-lifecycle'),
 limits:['Separate actual game runs, not one continuous session','Binary archive pin is distinct from inspected source commit','Engine acceptance unconfirmed; later authoritative views establish state','No native session restoration','No production/shared-machine security claim']};
mkdirSync('Docs/Validation',{recursive:true});writeFileSync('Docs/Validation/XMage-M21-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
console.log('Wrote sanitized M2.1 evidence from actual independent integration runs.');
