// Summarize completed independent feature checks; never turn an interrupted event into a result.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const readNativeProbe=name=>{const file='.local/m31-'+name+'-probe.log',bytes=fs.readFileSync(file),encoding=bytes[0]===255&&bytes[1]===254?'utf16le':'utf8';return {evidence:file,...JSON.parse(bytes.toString(encoding).replace(/^\uFEFF/,'').trim().split(/\r?\n/).at(-1))};};
const pkg=read('.local/draft-package.json'),build=read('.local/portable-current.json'),runner=read('.local/m31-validation-runner.json');
assert.equal(read('src/desktop/package.json').version,'0.7.0-alpha.1');assert.ok(runner.passed);
assert.equal(build.sha256,pkg.sha256);assert.equal(runner.archiveSha256,pkg.sha256);
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(pkg.archive)).digest('hex'),pkg.sha256);
const proof=name=>{const step=runner.steps.find(s=>s.name===name);assert.equal(step?.exitCode,0,name);assert.ok(step.evidence?.passed,name);const r=step.evidence.result?read(step.evidence.result):step.evidence;assert.ok(r.passed,name);assert.equal(r.archiveSha256,pkg.sha256,name+' artifact');return r;};
for(const step of runner.steps)proof(step.name);
const categories=commands=>{const out={};for(const c of commands)out[c.category]=(out[c.category]??0)+1;return out;};
const eventSummary=r=>{
 assert.ok(r.completeEvent&&r.final?.endedAt);
 return {started:r.started,finished:r.finished,product:r.product,entrants:r.players,
  rounds:new Set(r.final.games.map(g=>g.round)).size,scheduledRounds:r.final.roundCount,
  nativeEventId:r.final.eventId,completeDraft:r.draftComplete??null,completeEvent:true,nativeEndedAt:r.final.endedAt,
  humanExplicitPicks:r.humanExplicitPicks??null,humanNativeSelections:r.humanEngineSelections??null,
  aiSeatPicks:r.aiSeatPicks??null,aiCountEvidence:r.aiCountEvidence??null,
  poolCards:r.initial.pool.reduce((n,c)=>n+c.quantity,0),poolFingerprint:r.initial.poolFingerprint,
  humanMatches:new Set(r.commands.map(c=>c.tableId)).size,humanGames:new Set(r.commands.map(c=>c.gameId)).size,
  allNativeMatches:new Set(r.final.games.map(g=>g.matchId)).size,allNativeGames:new Set(r.final.games.map(g=>g.gameId)).size,
  decisions:r.commands.length,categories:categories(r.commands),sideboards:r.sideboards.length,
  nativeTimeout:r.nativeTimeout??null,passing:r.passLoops??[],nativeInvalidDeck:r.nativeInvalidDeck,
  combatDeselection:r.combatDeselection??null,rejectedDeclarations:r.rejectedDeclarations??[],
  localCopyId:r.localCopy?.id??null,standings:r.final.standings,roundGames:r.final.games,
  publicOpponentCardsOutsideHumanPool:r.opponentCardsOutsideOwnedPool,
  checks:r.checks,shell:r.shell,screenshots:r.screenshots,pageErrors:r.errors};
};
const events=['draft-elimination-four','draft-swiss-eight','cube-swiss-four'].map(name=>eventSummary(proof(name)));
const checks=Object.fromEntries(runner.steps.filter(s=>!['draft-elimination-four','draft-swiss-eight','cube-swiss-four','sealed','constructed-modern','commander'].includes(s.name)).map(s=>{const r=proof(s.name);return [s.name,{passed:r.passed,checks:r.checks,started:r.started,finished:r.finished,evidence:s.evidence.result??null}];}));
const attempts=fs.readdirSync('.local/draft-qa').flatMap(dir=>{const file=path.join('.local/draft-qa',dir,'report.json');if(!fs.existsSync(file))return [];const r=read(file);return [{started:r.started,archiveSha256:r.archiveSha256,product:r.product??null,entrants:r.players??null,passed:r.passed,completeDraft:r.draftComplete??false,completeEvent:r.completeEvent??false,explicitPicks:r.humanExplicitPicks??null,gameplayDecisions:r.commands?.length??0,checks:r.checks,error:r.error??null,pendingGesture:r.pendingGesture??null,inputFailure:r.inputFailure?{posts:r.inputFailure.posts,events:r.inputFailure.dom?.events,trace:r.inputFailure.dom?.trace}:null}];});
const native=read('spikes/xmage/native/pin.json'),nativeChecks=read('.local/xmage-evidence/m26-java-checks.json');assert.ok(nativeChecks.passed);assert.equal(nativeChecks.programs.length,13);
const constructed=proof('constructed-modern'),commander=proof('commander'),upgrade=proof('upgrade');
const frontend=path.join(build.stage,'runtime','frontend');
const buildProof=read('.local/m31-build-validation.json');assert.equal(buildProof.archiveSha256,pkg.sha256);assert.equal(buildProof.dotnet.passed,96);assert.equal(buildProof.frontend.passed,71);assert.equal(buildProof.native.programs,13);
const validationFailures=fs.readdirSync('.local').filter(name=>/^m31-validation-attempt-.*\.json$/.test(name)).flatMap(name=>{const attempt=read(path.join('.local',name));return attempt.steps.filter(s=>s.exitCode!==0).map(s=>{const r=s.evidence?.result?read(s.evidence.result):{};return {runner:name,archiveSha256:attempt.archiveSha256,stage:s.name,error:r.error??s.error,checks:r.checks??[],evidence:s.evidence?.result??null};});});
const evidence={milestone:'M3.1',version:'0.7.0-alpha.1',verifiedAt:new Date().toISOString(),
 validationFailures,
 artifact:{archive:pkg.archive,sha256:pkg.sha256,bytes:build.bytes,executable:pkg.executable,runtimeFiles:build.runtimeFiles,published:false},
 native:{distribution:native.distribution,build:native.distributionBuild,archiveSha256:native.archiveSha256,originalJarCount:Object.keys(native.jars).length,inspectedSourceRevision:native.sourceRevision,binaryGitRevisionVerified:false,unlimitedConstructionCorrection:read(path.join(build.stage,'bridge-classes','limited-runtime-correction.json'))},
 events,totals:{completeDrafts:events.length,completeEvents:events.length,
  explicitHumanPicks:events.reduce((n,r)=>n+r.humanExplicitPicks,0),nativeHumanSelections:events.reduce((n,r)=>n+r.humanNativeSelections,0),
  protocolDerivedAISeatPicks:events.reduce((n,r)=>n+r.aiSeatPicks,0),
  humanMatches:events.reduce((n,r)=>n+r.humanMatches,0),humanGames:events.reduce((n,r)=>n+r.humanGames,0),
  allNativeMatches:events.reduce((n,r)=>n+r.allNativeMatches,0),allNativeGames:events.reduce((n,r)=>n+r.allNativeGames,0),
  gameplayDecisions:events.reduce((n,r)=>n+r.decisions,0)},
 regressions:{sealed:eventSummary(proof('sealed')),constructed:constructed.runs.map(r=>({format:r.format,completeMatch:r.completeMatch,games:r.final?.games?.length??new Set(r.commands.map(c=>c.game)).size,decisions:r.commands.length,categories:categories(r.commands)})),commander:commander.runs.map(r=>({players:r.playerCount,completeGame:r.completeGame,decisions:r.commands.length})),decksPreserved:upgrade.decksPreserved,inventoryRowsPreserved:upgrade.inventoryRowsPreserved},
 checks,attempts,nativeProbes:['draft','cube'].map(readNativeProbe),builds:{executed:buildProof,dotnetTests:96,frontendTests:71,nativeChecks:nativeChecks.programs,angularInitialBytes:fs.readdirSync(frontend).filter(n=>/^(main-.*\.js|styles-.*\.css)$/.test(n)).reduce((n,f)=>n+fs.statSync(path.join(frontend,f)).size,0)},
 limits:['Only offered M10 Draft and Cube Tutor 360 Pauper; not all card/product/seat combinations certified','One human with native computer seats; no remote humans','AI pick totals are protocol-derived, not private per-seat telemetry','Cold app/engine closure cannot resume a cached event','Native sideboard deadlines retain upstream auto-completion','Placeholder artwork; signing, clean VM, human usability and public redistribution remain unvalidated','Separate X-mana callback and user-request dialog gaps remain; unknown decisions pause','No new multi-hour endurance run; no push/publication'],
 nextMajorMilestone:'Graphical overhaul before further major gameplay systems; retain Angular DOM and authoritative state independent of animations'};
fs.writeFileSync('Docs/Validation/Draft-M31-2026-12-05.json',JSON.stringify(evidence,null,2)+'\n');
fs.writeFileSync('Docs/Validation/XMage-Capabilities-M31-2026-12-05.json',JSON.stringify(proof('draft-swiss-eight').capabilities,null,2)+'\n');
const t=evidence.totals;
const rows=events.map(r=>`| ${r.product} | ${r.entrants} | ${r.rounds} | ${r.humanExplicitPicks} / ${r.humanNativeSelections} | ${r.aiSeatPicks} | ${r.humanMatches} / ${r.humanGames} | ${r.allNativeMatches} / ${r.allNativeGames} | ${r.decisions} |`).join('\n');
const regressionRows=evidence.regressions.constructed.map(r=>`| ${r.format} | ${r.games} | ${r.decisions} | Complete representative match |`).join('\n');
const checkRows=Object.entries(checks).map(([name,r])=>`| ${name} | ${r.checks.length} | Passed |`).join('\n');
fs.writeFileSync('Docs/DraftValidation.md',`# M3.1 Draft and Cube validation

Validated local artifact: **MTGO Next 0.7.0-alpha.1, Windows x64 portable**, ${build.bytes.toLocaleString('en-US')} bytes. SHA-256: \`${pkg.sha256}\`.

ZIP: \`${pkg.archive}\`. The exact ZIP was extracted to a path containing spaces and exercised through the packaged Electron/Angular player controls with Node/npm/.NET/JDK development tools removed from the child environment. Nothing was pushed or publicly published. This is AI-driven validation, not a human usability study or clean-Windows-VM certification.

## Completed native drafts and events

| Configuration | Seats | Rounds | Human explicit / native timeout picks | AI seat-picks, derived | Human matches / games | All native matches / games | Gameplay decisions |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows}

This exact artifact completed **${t.completeDrafts} drafts and ${t.completeEvents} resulting tournaments**: ${t.humanMatches} human-controlled matches, ${t.humanGames} human games and ${t.gameplayDecisions} explicit gameplay decisions. All native pairings total ${t.allNativeMatches} matches / ${t.allNativeGames} games. AI-only matches are separate from human-controlled evidence. Native event end times, round records and standings establish completion; a finished draft or match alone does not.

The human made **${t.explicitHumanPicks} explicit picks**, with ${t.nativeHumanSelections} deliberately observed native timeout selection. Each final pool contained 45 native instances. AI seat-pick totals are **protocol-derived**, ${t.protocolDerivedAISeatPicks} across these events: 45 completed native all-seat barriers multiplied by retained computer seats. The SDK does not expose individual opponents' private pick telemetry; these are not independently logged per-seat card choices. Source inspection verifies native computer drafting/deck transfer. Public opponent nonland cards outside the human's entire pool provide independent gameplay corroboration.

Actual controls created the events, inspected real boosters/cards, explicitly selected and confirmed picks and circulated all three packs. Returning physical boosters were verified at pick 9 in the eight-seat pod and pick 5 in four-seat pods; native passing is left/right/left. Reload preserved the live pick and countdown with zero pick replay. Missing Origin, another seat, unoffered UUID, stale revision and retired generation were rejected. A duplicate **known acknowledged** request returned its original receipt without adding a pick; uncertain requests were never retried.

The four-seat elimination case deliberately waited on pack 1/pick 15. No pick POST was sent during that wait. XMage selected the remaining card after its deadline and native buffer; the interface reported the engine selection. The other 44 picks were explicit. Previewing a card does not submit or mark a native timeout preference.

After drafting, empty-deck submission was rejected by the native Limited validator. External QA allocated 23 owned nonlands and 17 permitted basics through visible controls, saved/reloaded, archived a separate local copy and explicitly submitted. Native matches exercised mana, spells, priority, targets, combat, sideboarding and round transitions. No packs, human policies, card rules, pairings, scores or winners were generated by production application code.

## Recovery, data and regressions

| Focused desktop suite | Checks | Result |
| --- | --- | --- |
${checkRows}

Draft recovery stopped only the verified owned bridge while its engine lived. The same event/table/player/draft, pack, booster and picked cards returned with fresh client generation/decision and no pick replay. The conservative displayed deadline did not extend; a stale-generation request was rejected and a fresh deliberate pick worked. Explicit closure reported termination without a fabricated result. That interrupted event is excluded from completion totals.

Cold relaunch preserved the exact separate Limited deck record and its actual UI JSON export. It did not regenerate packs or invent a resumed event. Existing default-profile data remained exact: **${upgrade.decksPreserved} saved decks and ${upgrade.inventoryRowsPreserved} inventory rows**. The mock replay, native catalog and original library remained usable.

The same artifact completed the M10 two-entrant Sealed regression: ${evidence.regressions.sealed.humanMatches} human match / ${evidence.regressions.sealed.humanGames} games / ${evidence.regressions.sealed.decisions} decisions. Construction/game restoration was checked separately. Other historical Sealed products/seat combinations remain documented in [SealedValidation](SealedValidation.md).

| Constructed regression | Games | Decisions | Tier |
| --- | --- | --- | --- |
${regressionRows}

Commander completed ${evidence.regressions.commander.map(r=>r.players+' seats / '+r.decisions+' decisions').join('; ')}. Other constructed formats retain historical complete-match evidence; they were not recertified across every card or deck in this milestone. The ordinary EXE launch used no QA/debugging arguments, required no developer tools, kept all services loopback-only and stopped its owned services on normal closure.

## Builds and independent failures

**96 .NET tests, 71 frontend tests and 13 native check programs passed.** Self-contained Windows backend/supervisor publishing, Java compilation, Angular production build (${evidence.builds.angularInitialBytes.toLocaleString('en-US')} initial bytes), packaging and archive integrity checks passed. The initial sandboxed .NET restore could not reach NuGet; the approved rerun passed. All 86 original native jars and serialization quotas remain unchanged. [Integration](DraftIntegration.md) records the inspected source revision, unchanged distribution pin and preserved one-expression construction guard; the distribution's Git SHA is still unknown.

Two isolated SDK probes first completed M10 eight-seat and Pauper Cube four-seat drafts into native 45-card construction pools. They deliberately stopped before competition and are **not** full-event or final-artifact evidence. An initial probe incorrectly treated setBoosterLoaded's boolean as success; the supported wrapper always returns false around a native void call. Corrected probes passed. Early owned-root removal also exposed upstream SQLite table-history uniqueness and late removed-table exceptions; those native cancellation warnings remain uncorrected and are not concealed by passing gameplay evidence.

An earlier packaged candidate completed the draft/opening path, but its full Swiss attempt stopped on a missing UI action response. That matches intermittent receipt waits already recorded in M3.0. The final candidate's focused checks passed with bounded DOM/request/decision tracing; **no production input-delivery fix is claimed**, and the original cause remains unproven. No uncertain command was replayed. A separate first draft-recovery attempt caught a roughly four-second display-deadline extension. The final bridge preserves a conservative same-pick deadline bound without granting cached authority; native regression and actual recovery now pass. One early launch encountered the previous opening test still awaiting its active-event exit confirmation; external QA now explicitly closes that owned event before quitting. The first cold-export test waited on Playwright's browser-download event, which the Electron flow did not expose; the corrected external test observes the actual Electron DownloadItem and sets only an owned QA save destination. Production export was not changed.

[Machine evidence](Validation/Draft-M31-2026-12-05.json) retains exact event results, categories, counts, public opponent differences, native probes, independent candidates/failures and screenshot/report locations. Failed candidates and interrupted recovery runs are excluded from final completion totals.

## Scope and repeatability

Offered configurations are M10 three-pack Draft Swiss/Elimination and installed **Cube Tutor 360 Pauper Swiss**, four/eight seats, one manual human plus native computers. Only tabled combinations have complete-event evidence. Other products/cubes, arbitrary/custom cube uploads, Cube Sealed, remote humans, cold-engine/API-process event restoration, every-card certification, signing/public redistribution and human usability remain unavailable or unvalidated. New-event setup selections are not durable; review the product/pod selectors again after reload before starting another event. The current owned pod/pick state remains native. Native sideboarding retains its server deadline and auto-completion at expiry. Separate X-mana and user-request-dialog gaps remain; unsupported decisions pause. Placeholder artwork and scroll-heavy pool/results presentation remain. Near-deadline conditional-revision limits of the upstream UUID-only pick RPC are documented in [DraftIntegration](DraftIntegration.md).

Build with scripts/Build-Portable.ps1, extract the complete ZIP, and set .local/draft-package.json to its absolute EXE/archive/SHA. The external spikes/xmage/m31-validation.mjs runs the bounded feature/regression suites serially; --resume reuses only independently passed evidence from the identical archive. scripts/Summarize-Draft.mjs refuses to summarize incomplete or mismatched runs. Run dotnet test, frontend npm.cmd test/build and scripts/Test-XMageBridge.ps1 for source checks. No QA policy is packaged into Player Mode and no multi-hour endurance run was started.

The next major milestone is the **graphical overhaul before further major gameplay systems**: attributed cached Scryfall art, playmats/backgrounds, compact battlefield/Commander layouts, smooth movement/tapping/targeting, improved inspection, adjustable panels/card sizes, reduced motion/performance settings and precise manual priority/stack/phase controls. Retain Angular DOM unless measured limits justify a renderer change.
`);
const progress=`## M3.1 native Draft and Cube - December 5, 2026 (partial Limited scope)

Built and validated **0.7.0-alpha.1 Windows x64 portable**, ${build.bytes.toLocaleString('en-US')} bytes, SHA-256 \`${pkg.sha256}\`, at \`${pkg.archive}\`. Retained Angular DOM, .NET, the local Java/XMage boundary, original jars/serialization correction, security/recovery, mock mode, saved decks, Sealed, Commander and constructed workflows.

Added M10 Booster Draft Swiss/Elimination, installed Cube Tutor 360 Pauper Swiss, four/eight-seat setup, explicit native instance picks, private packs/picks, timers/mandatory native outcomes, live-draft restoration, shared construction/sideboarding/standings and separate durable local deck copies/export. Player Mode contains no human pick or gameplay strategy.

The final artifact completed **${t.completeEvents} Draft/Cube events: ${t.humanMatches} human matches / ${t.humanGames} human games / ${t.gameplayDecisions} explicit gameplay decisions**. Drafting used ${t.explicitHumanPicks} explicit human picks and ${t.nativeHumanSelections} observed native timeout selection; ${t.protocolDerivedAISeatPicks} AI seat-picks are protocol-derived, not private per-seat telemetry. Tested full-event combinations: eight-seat M10 Swiss, four-seat M10 Elimination and four-seat Pauper Cube Swiss. All-native totals were ${t.allNativeMatches} matches / ${t.allNativeGames} games. Probe/opening/interrupted recovery outcomes remain separate.

**96 .NET tests, 71 frontend tests and 13 native programs passed**, plus the bounded draft/archive, Sealed/recovery, Modern, two/four-seat Commander, security/lifecycle, default-profile and ordinary-launch checks. Existing ${upgrade.decksPreserved} saved decks and ${upgrade.inventoryRowsPreserved} inventory rows were preserved. [DraftValidation](DraftValidation.md) and its machine evidence record exact counts, native results, independent failures and artifact identity.

The first live-draft recovery test caught a display timer extension; a same-pick conservative bound fixes it without cached authority or native timing changes. Earlier packaged UI receipt waits remain unexplained; final checks passed with bounded diagnostics and no production input fix or uncertain-action replay is claimed. Upstream early-draft-cancellation warnings remain. Other products/cubes, custom uploads, remote humans, cold-engine/API-process event resume, every-card/clean-VM/signing/public-redistribution and human usability remain unvalidated. Native sideboard deadlines and existing X-mana/request-dialog gaps persist. No new multi-hour soak, push or publication occurred.

**Next major priority: the dedicated graphical overhaul before more major gameplay systems**, including attributed artwork caching, playmats, compact multiplayer/battlefield layouts, smooth interactions, adjustable panels/cards and reduced motion; preserve authoritative state, manual priority and Angular DOM.

`;
const progressPath='Docs/Progress.md',old=fs.readFileSync(progressPath,'utf8').replace(/^## M3\.1 native Draft and Cube[^\n]*\r?\n[\s\S]*?(?=^## |$(?![\s\S]))/m,'');
fs.writeFileSync(progressPath,old.replace(/^# Progress and validation\r?\n/,'# Progress and validation\n\n'+progress));
console.log(JSON.stringify({artifact:evidence.artifact,totals:evidence.totals,regressions:evidence.regressions,checks:Object.fromEntries(Object.entries(checks).map(([name,r])=>[name,r.checks?.length]))},null,2));
