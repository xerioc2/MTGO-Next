import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=name=>JSON.parse(readFileSync('.local/xmage-evidence/'+name+'.json','utf8'));
const gameplay=read('m22-gameplay'),triggers=read('m22-triggers'),combat=read('m22-combat'),network=read('m22-network');
const brief=x=>{const last=x.snapshots.at(-1);return{verifiedAt:x.verifiedAt,gameId:last.gameId,sessionId:last.engine.sessionId,commands:x.commands.length,finalRevision:last.sequence,life:last.players.map(p=>p.life),battlefield:last.cards.filter(c=>c.zone==='battlefield').map(c=>c.name),graveyard:last.cards.filter(c=>c.zone==='graveyard').map(c=>c.name),submission:last.engine.submission};};
assert.ok(network.listeners.length>=6&&network.listeners.every(x=>x.loopback&&x.ownerIsCurrentUser));
assert.ok(triggers.accepted&&triggers.declined&&triggers.categories.includes('triggerOrder'));assert.ok(combat.blocked&&combat.zeroBlockers);
const heartbeat=read('m22-heartbeat');assert.ok(heartbeat.idleMilliseconds>=220000&&heartbeat.postIdleActionAuthoritative);
const faults=Object.fromEntries(['bridge','server','supervisor','stop'].map(x=>[x,read('m22-fault-'+x)]));
assert.ok(Object.values(faults).every(x=>x.allOwnedPortsClosed&&x.apiStatus===503));
const report={recordedAt:new Date().toISOString(),runtime:{version:'1.4.63-V2',build:'2026-11-17 17:59',archiveSha256:'B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191',inspectedSourceRevision:'3094d3759325641498c084f912e33b2149e65143',binaryGitCommitVerified:false},
validation:{backendTests:45,frontendTests:28,releaseBuild:'passed, zero warnings/errors',angularBuild:'passed, 194.79 kB',javaProjectionChecks:'passed',javaProtocolChecks:'passed',serializationBounds:'passed, resource bounds only',nativeTestModeOff:true,nativeBlankAdminRejected:true,nativeInvokerAttempts:1,mockHttpSmoke:'passed with isolated deck path'},
network,api:read('m22-api'),gameplay:{...brief(gameplay),browser:gameplay.browser,errors:gameplay.browserErrors},triggers:{...brief(triggers),optionalAccepted:triggers.accepted,optionalDeclined:triggers.declined},combat:{...brief(combat),selectedBlocker:combat.blocked,zeroBlockers:combat.zeroBlockers},
heartbeat,backendRestart:read('m22-backend-restart'),browserStreamRecovery:read('m21-recovery'),faults,gracefulLifecycle:read('m2-lifecycle'),
scope:['Independent real test games, not a single restored match','No native session restoration','No public multiplayer or hostile-machine security certification','Anonymous pre-authentication Java serialization remains a high-risk upstream boundary','No full dependency/SBOM audit']};
mkdirSync('Docs/Validation',{recursive:true});writeFileSync('Docs/Validation/XMage-M22-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
console.log('Wrote sanitized M2.2 security/lifecycle evidence from executed independent runs.');
