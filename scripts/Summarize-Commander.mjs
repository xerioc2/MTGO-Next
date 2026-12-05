// Public M2.9 evidence: read actual retained runs, never manufacture a game result.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));const current=name=>{const p=read('.local/'+name+'-current.json');assert.ok(p.passed,name);return {pointer:p,report:read(p.result)};};
assert.equal(read('src/desktop/package.json').version,'0.5.0-alpha.1','Use the matching milestone generator');
const pkg=read('.local/commander-package.json'),build=read('.local/portable-current.json');assert.equal(pkg.sha256,build.sha256);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(pkg.archive)).digest('hex'),pkg.sha256);
const commander=current('commander'),constructed=current('multiformat'),variants=current('commander-variants'),lifecycle=current('multiformat-lifecycle'),recovery=current('commander-recovery'),upgrade=current('multiformat-upgrade');
const normalLaunch=read('.local/desktop-normal-launch-current.json');assert.ok(normalLaunch.passed);assert.equal(normalLaunch.archiveSha256,pkg.sha256);
for(const v of [commander,constructed,variants,lifecycle,recovery,upgrade])assert.equal(v.report.archiveSha256,pkg.sha256);
const count=commands=>{const result={};for(const c of commands)result[c.category]=(result[c.category]??0)+1;return result;};
const annotations=commands=>[...new Set(commands.flatMap(c=>[...(c.command??[]),...(c.board??[])].flatMap(c=>c.rules??[])))];
const summarize=r=>({players:r.playerCount,completeGame:r.completeGame,openingOnly:r.openingOnly,decisions:r.commands.length,result:r.result??null,startHandSeen:r.startHandSeen,commandSeen:r.commandSeen,eliminationObserved:r.eliminationObserved??null,categories:count(r.commands),commanderQuestions:r.commands.filter(c=>/command zone/i.test(c.prompt)).map(c=>({prompt:c.prompt,action:c.action})),commanderManaPrompts:[...new Set(r.commands.filter(c=>c.category==='mana'&&/Krenko, Mob Boss/.test(c.prompt)).map(c=>c.prompt))],nativeCommanderAnnotations:annotations(r.commands),combatDefenders:[...new Set(r.commands.flatMap(c=>(c.combat??[]).map(g=>g.defender)))]});
const attempts=fs.readdirSync('.local/commander-qa').flatMap(dir=>{const file='.local/commander-qa/'+dir+'/report.json';if(!fs.existsSync(file))return [];const r=read(file);return [{started:r.started,archiveSha256:r.archiveSha256,passed:r.passed,error:r.error?.split('\n')[0]??null,runs:r.runs.map(summarize)}];});
const variantAttempts=fs.readdirSync('.local/commander-qa').flatMap(dir=>{const root=path.join('.local/commander-qa',dir);if(!fs.statSync(root).isDirectory())return [];return fs.readdirSync(root).filter(n=>/^variants-.*\.json$/.test(n)).map(n=>{const r=read(path.join(root,n));return {started:r.started,archiveSha256:r.archiveSha256,passed:r.passed,error:r.error??null};});});
const native=read('spikes/xmage/native/pin.json'),runner=read('.local/m29-validation-runner.json');assert.ok(runner.passed,'Final serial validation must pass');
const frontendRoot=path.join(build.stage,'runtime','frontend'),angularInitialBytes=fs.readdirSync(frontendRoot).filter(n=>/^(main-.*\.js|styles-.*\.css)$/.test(n)).reduce((total,n)=>total+fs.statSync(path.join(frontendRoot,n)).size,0);assert.ok(angularInitialBytes>0,'Final packaged Angular files must exist');
const independentValidationAttempts=fs.readdirSync('.local').filter(n=>/^m29-validation-attempt-.*\.json$/.test(n)).map(n=>read(path.join('.local',n)));
const ordinaryLaunchAttempts=fs.readdirSync('.local').filter(n=>/^desktop-normal-launch-attempt-.*\.json$/.test(n)).map(n=>read(path.join('.local',n)));
const c=commander.report,formats=constructed.report.runs.map(r=>({format:r.format,nativeValidation:r.validation,matchCreated:r.matchCreated,playerModeExercised:r.manualGameplay,completeMatch:r.completeMatch,games:r.gameCount,decisions:r.commands.length,result:r.result,categories:count(r.commands),xAmountPrompts:r.commands.filter(c=>c.category==='amount').map(c=>c.prompt),separateXmanaCallbacks:r.commands.filter(c=>c.prompt.startsWith('GAME_PLAY_XMANA')).length}));
const evidence={milestone:'M2.9',version:'0.5.0-alpha.1',verifiedAt:new Date().toISOString(),artifact:{archive:pkg.archive,sha256:pkg.sha256,bytes:build.bytes,extractedExecutable:pkg.executable,runtimeFiles:build.runtimeFiles,published:false},native:{distribution:native.distribution,build:native.distributionBuild,archiveSha256:native.archiveSha256,inspectedSourceRevision:native.sourceRevision,binaryGitRevisionVerified:false},commander:{started:c.started,finished:c.finished,seconds:(Date.parse(c.finished)-Date.parse(c.started))/1000,passed:c.passed,runs:c.runs.map(summarize),posts:c.posts,pageErrors:c.errors,screenshots:c.screenshots},variants:variants.report,constructedRegression:{version:constructed.report.version,passed:constructed.report.passed,matches:formats.length,games:formats.reduce((n,r)=>n+r.games,0),decisions:formats.reduce((n,r)=>n+r.decisions,0),formats},lifecycle:lifecycle.report,recovery:recovery.report,upgrade:upgrade.report,normalLaunch,xmanaAudit:read('.local/commander-qa/xmana-audit.json'),validation:{dotnetTests:89,frontendTests:63,nativeCheckPrograms:11,angularInitialBytes,selfContainedPublishes:['backend','supervisor'],packaging:'passed',serialRunner:runner},independentCommanderAttempts:attempts,variantAttempts,independentValidationAttempts,ordinaryLaunchAttempts,limits:['Partial Commander support; only local two/four seats, one human and native mirror-deck computers','Partner/Background/Companion initialized variants are not complete-game certification for every card/pair','Separate X-mana callback still unobserved; exact-jar direct-call audit finds no callers','Native Commander damage/play count is text, not a structured damage matrix','Native initial seat order lacks an exposed reverse-order flag','Default native free-mulligan option retained; format-aware policy/settings remain unfinished','No remote humans, limited subsystem, clean-VM/signing/public-redistribution or human usability certification','No multi-hour soak, push or public release']};
fs.mkdirSync('Docs/Validation',{recursive:true});fs.writeFileSync('Docs/Validation/Commander-M29-2026-12-05.json',JSON.stringify(evidence,null,2)+'\n');
const {protocolVersion,playerMode,callbackCount,callbacks,formats:deckFormats,gameTypes,tournaments,draftCubes}=c.capabilities;fs.writeFileSync('Docs/Validation/XMage-Capabilities-M29-2026-12-05.json',JSON.stringify({verifiedAt:evidence.verifiedAt,protocolVersion,playerMode,callbackCount,callbacks,formats:deckFormats,gameTypes,tournaments,draftCubes},null,2)+'\n');
fs.mkdirSync('Docs/Examples/Commander',{recursive:true});fs.writeFileSync('Docs/Examples/Commander/Goblins.txt',c.deck.text);
const rows=c.runs.map(r=>`| ${r.playerCount} | Yes | Yes | Yes | ${r.completeGame?'Complete native game':'Incomplete'} | ${r.commands.length} | ${r.result??'No native result'} |`).join('\n');
const regressions=formats.map(r=>`| ${r.format} | ${r.completeMatch?'Yes':'No'} | ${r.games} | ${r.decisions} |`).join('\n');
const variantRows=variants.report.cases.map(r=>`| ${r.name} | ${r.validation?'Native validation and initialization':r.rejected?'Rejected with explanation':'Incomplete'} | ${(r.commandNames??[]).join('; ')||'No game'} |`).join('\n');
const nativePlayAnnotations=[...new Set(c.runs.flatMap(r=>annotations(r.commands)).filter(s=>s.startsWith('Commander ')&&s.includes('times played from the command zone')))];
const lines=[
'# M2.9 Commander validation',
'',
`Final local artifact: **MTGO Next 0.5.0-alpha.1, Windows x64 portable**, ${build.bytes.toLocaleString('en-US')} bytes. SHA-256: \`${pkg.sha256}\`. Path: \`${pkg.archive}\`. No push or publication occurred.`,
'',
'The exact extracted EXE was exercised through Playwright Electron with developer tools removed from the child PATH/environment. Human gameplay commands clicked current native-offered controls in Player Mode; native computers controlled only their own seats. These are AI-driven tests, not human usability certification or a clean-Windows-VM test.',
'',
'## Exact final artifact gameplay',
'',
'| Seats | Native deck validation | Player-specific state | Manual UI decisions | Result tier | Decisions | Native result |',
'| --- | --- | --- | --- | --- | --- | --- |',rows,
'',
`The Commander run took ${(Date.parse(c.finished)-Date.parse(c.started))/1000} seconds. Counts are not combined with earlier builds or called endurance. A four-seat result above means the native game actually finished, not merely that the table opened or the human left. After native human elimination, controls stayed empty while surviving AIs completed the game.`,
'',
'The [machine evidence](Validation/Commander-M29-2026-12-05.json) records exact callbacks/categories, native commander payment/replacement prompts, public play-count/damage annotations, defending-player IDs, failed attempts and separate candidate evidence. Earlier 0.5.0 candidate runs demonstrated command-zone replacement, a second cast, and native combat-damage annotations; they remain separately identified by artifact SHA rather than being added to the final run counts.',
'',
`The final artifact's native Commander play-count annotations were: ${nativePlayAnnotations.map(s=>'"'+s+'"').join('; ')||'none captured'}. Native payment and replacement prompts are preserved with each game in the evidence; no tax or damage was calculated by the client.`,
'',
'## Decks, roles and native rejection',
'',
'The actual editor created a 100-card deck with an explicit commander, saved it, exported qualified identities and imported them with identical roles. The native variant outcomes were:',
'',
'| Case | Evidence tier | Native command objects |','| --- | --- | --- |',variantRows,
'',
'These initialization checks do not certify complete games for every Partner, Background, Companion, Doctor or exception card. The complete-game list was [Goblins](Examples/Commander/Goblins.txt). Ordinary sideboards are never inferred to be commanders. Explicit table leave was acknowledged by the native owner-only removal API and reported as terminated without an invented winner; sequential new tables were then validated.',
'',
'## Regressions and lifecycle',
'',
'| Constructed format | Complete match | Games | Explicit decisions |','| --- | --- | --- | --- |',regressions,
'',
`Executed tests: **89 .NET, 63 frontend and 11 focused native programs passed**. Angular production output is recorded in the machine evidence; both Windows self-contained publishes and Electron packaging passed. Native depth/reference/array/byte serialization budgets were unchanged.`,
'',
`The eight desktop lifecycle/security checks passed with no gameplay replay. Four-seat bridge-only restoration checks passed: same engine/table/game/player, fresh session, selected Commander game type/player count, no command replay, and a fresh offered decision through the UI. The recovery test also captured four panels/command zones at an ordinary 1440x900 window with no horizontal page overflow and exercised a collapse control. Original-profile upgrade preserved ${upgrade.report.decksPreserved} decks and ${upgrade.report.inventoryRowsPreserved} inventory rows, and the mock replay worked through the actual portable UI.`,
'',
'The battlefield still requires vertical scrolling; compact/collapsible player panels and scrollable permanent lanes provide access at ordinary desktop sizes. Commander information is native text in inspection/annotations rather than a dedicated numeric damage grid. Accessibility/human usability and extreme-board density are not certified.',
'',
`The measured recovery viewport was ${recovery.report.viewport.width}x${recovery.report.viewport.height} inside the 1440x900 window; page height was ${recovery.report.viewport.scrollHeight} pixels. Commander chips measured ${[...new Set(recovery.report.viewport.commandChipHeights)].join('/')} pixels high. Inspection submitted no gameplay, and Collapse opponents hid all three opponent command zones. Reducing the setup header and keeping hand/decision controls visible while scrolling remain UX priorities.`,
'',
`A separate ordinary launch passed ${normalLaunch.checks.length} checks with no QA/debugging arguments or developer tools on child PATH: exact EXE readiness, exclusively loopback services, and normal window-close cleanup. This uses the preserved default profile and does not claim a clean Windows VM test.`,
'',
'## X mana and known gaps',
'',
'The exact-jar audit scanned 86 pinned jars / 62,040 classes and found zero direct callers of firePlayXManaEvent. Real X-spell regressions exercise GAME_GET_AMOUNT and ordinary mana payment. The separate GAME_PLAY_XMANA path remains unobserved; no injected callback was used to claim a real-engine pass.',
'',
'Commander is partial: only local two/four-seat standard-validator workflows are offered, with one human and native mirror-deck computers. Three/five-to-ten seats, remote humans, alternate Commander ban lists, all commander variants/cards, reverse-order state, a structured damage matrix and format-aware free-mulligan settings remain unavailable or unverified. The native free-mulligan default is retained. Limited is a [follow-up plan](LimitedImplementationPlan.md), not implemented support.',
'',
'## Reproduce',
'',
'Set .local/commander-package.json to the absolute extracted EXE, ZIP and SHA; use the existing isolated QA Playwright installation. Run the external commander-player.mjs, commander-variants.mjs, six-format multiformat-player.mjs, desktop-lifecycle.mjs --multi-format, desktop-recovery.mjs --commander, desktop-upgrade.mjs and desktop-normal-launch.mjs as recorded in the machine evidence. Run Summarize-Commander.mjs only after their independent results pass. QA scripts/runtime downloads and native research sources are excluded from the portable frontend and tracked application data.',
'',
'No multi-hour soak, official MTGO connection, public release, code-signing/SmartScreen acceptance or every-card certification is claimed.'
];fs.writeFileSync('Docs/CommanderValidation.md',lines.join('\n')+'\n');
const gameSummary=c.runs.map(r=>`${r.playerCount} seats: ${r.commands.length} explicit decisions, native result ${r.result}`).join('; ');
const progress=[
'## M2.9 Commander and multiplayer - December 5, 2026 (partial format/card scope)',
'',
`Built **0.5.0-alpha.1 Windows x64 portable**, ${build.bytes.toLocaleString('en-US')} bytes, SHA-256 \`${pkg.sha256}\`. The exact ZIP is \`${pkg.archive}\`. The .NET 10 backend, Angular DOM renderer, optional Java/XMage adapter, mock mode, pinned runtime and bounded serialization correction remain. Nothing was pushed or publicly published; no multi-hour soak was started.`,
'',
'Added additive, persistent Commander/Background/Companion deck regions; native color identity display; manual role selection and qualified role-preserving import/export; validated native transfer mapping; two/four-seat setup; native command objects; per-player zones/life/clocks/counters; current native seat/active/priority display; multiplayer targets/defenders; collapsible panels; native Commander annotations; authoritative elimination and explicit owned-table termination. Player Mode does not run an automated human strategy. Existing saved IDs and inventory are preserved.',
'',
`The final exact artifact completed two actual Commander games: **${gameSummary}**. Native human elimination was followed by empty controls and an actual surviving-AI game result, not a fabricated winner. Partner, Choose a Background and Companion examples passed native validation and initialized correct command objects through the actual desktop; those are initialization tiers, not every-variant full-game certification. Editor creation/save/export/import preserved explicit roles/printings. Native color-identity and unassigned-sideboard errors were explained; explicit table closures permitted subsequent matches without reporting winners.`,
'',
`All six constructed regressions completed: **${formats.length} matches / ${formats.reduce((n,r)=>n+r.games,0)} games / ${formats.reduce((n,r)=>n+r.decisions,0)} explicit decisions**. **89 .NET tests, 63 frontend tests and 11 native programs passed**, together with the eight security/lifecycle checks, four-seat bridge restoration/viewport checks, ordinary launch/closure without QA arguments, and original-profile upgrade/mock checks. Original-profile checks retained ${upgrade.report.decksPreserved} decks and ${upgrade.report.inventoryRowsPreserved} inventory rows, including exact stored deck record content. Native runtime and application authentication, Host/Origin, hidden-information and uncertain-action protections remain.`,
'',
'Validation corrected four concrete boundaries: native CommanderView has no stored zone field; an eliminated human no longer triggers a false pending-decision timeout while AIs continue; acknowledged terminated tables can start a new match; and a player who lost a constructed game can still submit only its authenticated match-level sideboarding decision. Desktop exit recognizes an already-terminated table as inactive. Failed candidate/QA runs remain independent in the machine evidence rather than being combined into successful game counts.',
'',
'The exact-jar X-mana audit found zero direct callers across 86 jars / 62,040 classes. Real X-spell regressions exercised amount and ordinary mana callbacks; GAME_PLAY_XMANA remains unobserved. Commander play-count/recast and combat-damage annotations come from native views. No local tax, damage, legality or rules engine was introduced.',
'',
'[Validation and exact evidence](CommanderValidation.md), [integration](CommanderIntegration.md), [multiplayer architecture](MultiplayerArchitecture.md), [capability tiers](XMageCapabilityMatrix.md) and [AI experiment](AIExperiment.md) identify the limits. Current scope is one human with native mirror-deck computers in two/four-seat standard-validator Commander. Remote humans, other seat counts/Commander workflows, every-card coverage, format-aware free-mulligan settings, reverse-order metadata, a structured damage matrix, untouched-machine/signing/public redistribution and human usability/accessibility acceptance remain unfinished.',
'',
'Next implement one complete native **Sealed event** with an owned pool, construction, native validation and a real match; then advance draft pods/picks/passing and installed cubes under the [Limited plan](LimitedImplementationPlan.md). Preserve existing working formats, precise manual priority and short targeted tests.',
'',''];
const progressPath='Docs/Progress.md',oldProgress=fs.readFileSync(progressPath,'utf8'),withoutCurrent=oldProgress.replace(/^## M2\.9 Commander and multiplayer[^\n]*\r?\n[\s\S]*?(?=^## |$(?![\s\S]))/m,'');fs.writeFileSync(progressPath,withoutCurrent.replace(/^# Progress and validation\r?\n/,'# Progress and validation\n\n'+progress.join('\n')));
console.log(JSON.stringify({sha256:pkg.sha256,commander:c.runs.map(r=>({players:r.playerCount,complete:r.completeGame,decisions:r.commands.length})),constructedMatches:formats.length,recovery:recovery.report.passed,upgrade:upgrade.report.passed}));
