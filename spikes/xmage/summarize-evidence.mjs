import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const gameplay=JSON.parse(readFileSync('.local/xmage-evidence/m2-gameplay.json','utf8'));
const lifecycle=JSON.parse(readFileSync('.local/xmage-evidence/m2-lifecycle.json','utf8'));
const first=gameplay.snapshots[0],last=gameplay.snapshots.at(-1);
assert.ok(last.cards.some(c=>c.zone==='graveyard'&&c.name==='Lightning Bolt'));
const checkpoints={
 openingHand:gameplay.snapshots.find(s=>s.scenario.startsWith('GAME_ASK: Mulligan')),
 land:gameplay.snapshots.find(s=>s.cards.some(c=>c.zone==='battlefield'&&c.name==='Mountain')),
 creatureStack:gameplay.snapshots.find(s=>s.stack.some(c=>c.label==='Raging Goblin')),
 creatureResolved:gameplay.snapshots.find(s=>s.cards.some(c=>c.zone==='battlefield'&&c.name==='Raging Goblin')),
 targetedInstant:gameplay.snapshots.find(s=>s.stack.some(c=>c.label==='Lightning Bolt'&&c.targets.length)),
 resolved:last
};
for(const s of Object.values(checkpoints))assert.ok(s);
const record={verifiedAt:gameplay.verifiedAt,gameId:first.gameId,transport:gameplay.base,browser:gameplay.browser,browserErrors:gameplay.browserErrors,
 runtime:{version:'1.4.63-V2',build:'2026-11-17 17:59',archiveSha256:'B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191',inspectedSourceRevision:'3094d3759325641498c084f912e33b2149e65143',runtimeGitRevision:'Not supplied/verified; binary archive is pinned separately'},
 commands:gameplay.commands.map(c=>({sequence:c.command.expectedSequence,decision:c.scenario,response:c.label})),
 checkpoints:Object.fromEntries(Object.entries(checkpoints).map(([name,s])=>[name,{sequence:s.sequence,turn:s.turn,phase:s.phase,ownHandCount:s.cards.filter(c=>c.zone==='hand').length,battlefield:s.cards.filter(c=>c.zone==='battlefield').map(c=>({id:c.id,name:c.name,tapped:c.tapped})),ownGraveyard:s.cards.filter(c=>c.zone==='graveyard'&&c.owner===s.players[0].id).map(c=>c.name),stack:s.stack}])),
 publicEngineLog:last.log.filter(l=>l.startsWith('GAME ')),lifecycle};
mkdirSync('Docs/Validation',{recursive:true});writeFileSync('Docs/Validation/XMage-M2-2026-12-03.json',JSON.stringify(record,null,2)+'\n');
console.log('Wrote sanitized executed M2 acceptance evidence.');
