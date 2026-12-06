// Promote only completed checks of the exact final ZIP; preserve failed attempts separately.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));const pkg=read('.local/m32-package.json'),build=read('.local/portable-current.json');
assert.equal(pkg.sha256,build.sha256);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(pkg.archive)).digest('hex'),pkg.sha256);
const attempts=fs.readdirSync('.local/m32',{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name.startsWith('validation-')).map(d=>path.join('.local/m32',d.name,'report.json')).filter(fs.existsSync).map(file=>({file,...read(file)}));
const names=['media','modern','commander2','commander4','draft','cube','sealed','security','recovery','sealed-recovery','upgrade','ordinary-launch'],cases={};
for(const name of names){const found=attempts.filter(a=>a.package?.sha256===pkg.sha256).flatMap(a=>a.cases.filter(c=>c.name===name&&c.passed&&c.exit===0).map(c=>({...c,attempt:a.file}))).sort((a,b)=>a.finished.localeCompare(b.finished)).at(-1);assert.ok(found,'Missing final-build check: '+name);const proof=found.evidence.result?read(found.evidence.result):found.evidence;assert.equal(proof.passed,true,name);assert.equal(proof.archiveSha256,pkg.sha256,name+' archive');cases[name]={record:found,proof};}
const modern=cases.modern.proof.runs[0],c2=cases.commander2.proof.runs[0],c4=cases.commander4.proof.runs[0],sealed=cases.sealed.proof,media=cases.media.proof;
assert.ok(modern.completeMatch&&modern.holdPriority?.verified&&modern.holdPriorityTransport?.holdPriority);assert.ok(c2.completeGame&&c4.completeGame&&sealed.completeEvent);
for(const name of ['draft','cube']){const p=cases[name].proof;assert.ok(p.draftComplete&&p.openingOnly&&!p.completeEvent);assert.equal(p.humanExplicitPicks,45);}
const unitLog=file=>{const bytes=fs.readFileSync(file);return bytes.toString(bytes[0]===255&&bytes[1]===254?'utf16le':'utf8').replace(/^\uFEFF/,'');};
assert.match(unitLog('.local/m32/dotnet-final.log'),/Passed:\s+104/);assert.match(unitLog('.local/m32/frontend-final.log'),/84 passed/);const native=read('.local/xmage-evidence/m26-java-checks.json');assert.equal(native.passed,true);assert.equal(native.programs.length,13);
const beforeModern=read(read('.local/m32-before-Modern.json').result),beforeCommander=read(read('.local/m32-before-Commander4.json').result),afterModern=cases.modern.proof.visual,afterCommander=cases.commander4.proof.visual;
for(const v of [afterModern,afterCommander]){assert.equal(v.phase,'after');assert.ok(v.captures.length);assert.ok(v.captures.every(c=>!c.metrics.bodyScroll));}
assert.equal(afterCommander.viewports.length,5);assert.ok(afterCommander.viewports.every(v=>!v.bodyScroll));
const benchmark=read(read('.local/m32-renderer-current.json').result);assert.equal(benchmark.passed,true);assert.ok(benchmark.assets?.length,'Run the final renderer benchmark with source asset hashes');
const assetsDir=path.join(pkg.directory,'resources/runtime/frontend');for(const asset of benchmark.assets)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(assetsDir,asset.file))).digest('hex'),asset.sha256,'Benchmark assets must match the delivered app');
const stats=(rows,key)=>{const values=rows.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b);return {samples:values.length,medianMs:values[Math.floor(values.length*.5)]??null,p95Ms:values[Math.floor(values.length*.95)]??null,maxMs:values.at(-1)??null};};
const perf=v=>({frameSample:v.frameSample,inputToFetch:stats(v.inputMeasurements,'inputToFetchMs'),inputToNextFrame:stats(v.inputMeasurements,'inputToNextFrameMs'),inputToFreshDecision:stats(v.inputMeasurements,'inputToFreshDecisionMs'),inputsDuringMotion:v.inputMeasurements.filter(r=>r.motionGhosts>0).length,electronMemory:v.electronMemory});
for(const v of [afterModern,afterCommander])assert.ok(perf(v).inputToFetch.samples>0&&perf(v).inputToNextFrame.samples>0&&perf(v).inputToFreshDecision.samples>0,'No usable packaged input measurements');
const imageDir='Docs/Images/M32';fs.mkdirSync(imageDir,{recursive:true});const imageCopy=(source,name)=>{assert.ok(fs.existsSync(source),source);const target=path.join(imageDir,name+'.png');fs.copyFileSync(source,target);return 'Images/M32/'+name+'.png';};
const capture=(v,name)=>v.captures.find(c=>c.name===name)?.file;const oldDraft='.local/draft-qa/2026-12-06T01-59-50-868Z',oldSealed='.local/sealed-qa/2026-12-06T02-18-09-924Z';
const pairs=[
 ['Two-player Modern',capture(beforeModern,'modern-two'),capture(afterModern,'modern-two'),'modern'],
 ['Four-player Commander',capture(beforeCommander,'commander-four'),capture(afterCommander,'commander-four'),'commander'],
 ['Large native battlefield',path.join(beforeCommander.root,'large-battlefield.png'),path.join(afterCommander.root,'large-battlefield.png'),'large'],
 ['Stack interaction',capture(beforeModern,'stack-interaction'),capture(afterModern,'stack-interaction'),'stack'],
 ['Target selection',capture(beforeModern,'target-selection'),capture(afterModern,'target-selection'),'target'],
 ['Card inspection',capture(beforeModern,'card-inspection'),capture(afterModern,'card-inspection'),'inspection'],
 ['Draft pack',path.join(oldDraft,'native-first-pack.png'),cases.draft.proof.screenshots.find(s=>s.endsWith('native-first-pack.png')),'draft'],
 ['Sealed construction',path.join(oldSealed,'sealed-deck-construction.png'),sealed.screenshots.find(s=>s.endsWith('sealed-deck-construction.png')),'sealed']
].map(([scene,before,after,id])=>({scene,before:imageCopy(before,'before-'+id),after:imageCopy(after,'after-'+id)}));
const extraImages={stack:imageCopy(capture(afterModern,'stack-inspection'),'stack-inspection'),playmat:imageCopy(media.screenshots.find(s=>s.endsWith('local-playmat-on-table.png')),'custom-playmat'),faces:imageCopy(media.screenshots.find(s=>s.endsWith('printed-face-inspection.png')),'printed-faces'),settings:imageCopy(media.screenshots.find(s=>s.endsWith('table-appearance-settings.png')),'appearance-settings')};
const failures=[];for(const dir of fs.readdirSync('.local/m32',{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name.startsWith('media-'))){const file=path.join('.local/m32',dir.name,'report.json');if(fs.existsSync(file)){const r=read(file);if(!r.passed)failures.push({evidence:file,archiveSha256:r.archiveSha256,error:r.error,completedChecks:r.checks});}}
const summary={milestone:'M3.2',version:'0.8.0-alpha.1',verifiedAt:new Date().toISOString(),artifact:build,native:{version:'1.4.63-V2',sourceRevision:'3094d3759325641498c084f912e33b2149e65143',binaryRevision:'unknown; archive/jars pinned in existing native manifest'},checks:{dotnet:104,frontend:84,nativePrograms:13,packagedFlows:names.length},cases:Object.fromEntries(names.map(name=>{const {record,proof:p}=cases[name];return [name,{evidence:record.evidence.result??record.attempt,passed:true,started:p.started,finished:p.finished,checks:p.checks,completeMatch:p.runs?.[0]?.completeMatch,completeGame:p.runs?.[0]?.completeGame,completeEvent:p.completeEvent,openingOnly:p.openingOnly,decisions:p.commands?.length??p.runs?.[0]?.commands?.length,humanExplicitPicks:p.humanExplicitPicks,nativeSelections:p.humanEngineSelections}];})),gameplay:{modernGames:modern.gameCount,modernDecisions:modern.commands.length,holdPriority:modern.holdPriority,commander2Decisions:c2.commands.length,commander4Decisions:c4.commands.length,sealedGames:new Set(sealed.commands.map(c=>c.gameId)).size,sealedDecisions:sealed.commands.length,categories:[...new Set([modern,...cases.commander2.proof.runs,...cases.commander4.proof.runs,sealed].flatMap(p=>p.commands.map(c=>c.category)))].sort()},geometry:{before:beforeCommander.viewports,after:afterCommander.viewports,maxBeforePermanents:Math.max(...beforeCommander.captures.map(c=>c.publicPermanents)),maxAfterPermanents:Math.max(...afterCommander.captures.map(c=>c.publicPermanents))},performance:{modern:perf(afterModern),commander:perf(afterCommander),synthetic:benchmark},media:{checks:media.checks,gameplayPosts:media.gameplayPosts,externalRequests:media.externalRequests,cacheBefore:media.cacheBefore,cacheAfter:media.cache},preservation:{decks:cases.upgrade.proof.rawDeckRecordsPreserved,inventory:cases.upgrade.proof.inventoryRowsPreserved,preferencesBefore:cases.upgrade.proof.preferencesBefore,preferencesAfter:cases.upgrade.proof.preferencesAfter},screenshots:pairs,extraImages,failedMediaAttempts:failures,attempts:attempts.map(a=>({evidence:a.file,archiveSha256:a.package?.sha256,passed:a.passed,error:a.error})),limits:['Remote artwork disabled; licensing unresolved','Three-player geometry is synthetic only','Different native game states in before/after screenshots','Only representative formats/cards revalidated; historical full Draft/Cube events remain separate','Collection inspector may require scrolling below the deck editor','Dense mixed lanes and enlarged hands may require internal scrolling','Some engine ID changes get entry feedback rather than continuous motion','Input timings are software timestamps, not click-to-photon or human usability results','Clean Windows VM, signing/public redistribution and all-card certification remain unvalidated']};
const pin=read('spikes/xmage/native/pin.json');summary.native.archiveSha256=pin.archiveSha256;summary.native.originalPinnedJars=Object.keys(pin.jars).length;
summary.preservation.developmentDatabaseSha256=crypto.createHash('sha256').update(fs.readFileSync('.local/library.sqlite')).digest('hex');assert.equal(summary.preservation.developmentDatabaseSha256,'c62335c519d6cf73ebe2dcb83ba53eda836e82873ffe84a665767f42e2f8e1e4');
const machine='Docs/Validation/M32-2026-12-05.json';fs.writeFileSync(machine,JSON.stringify(summary,null,2)+'\n');
fs.writeFileSync('Docs/Validation/XMage-Capabilities-M32-2026-12-05.json',JSON.stringify(cases.modern.proof.capabilities,null,2)+'\n');
const round=n=>Number(n?.toFixed(2));const table=rows=>rows.map(v=>`| ${v.zoom?'125% zoom':v.width+'×'+v.height} | ${v.pageHeight} | ${v.bodyScroll?'Yes':'No'} |`).join('\n');
const document=`# M3.2 — Executed visual and gameplay validation

Validated local Windows x64 portable **0.8.0-alpha.1**. ZIP: \`${path.relative(process.cwd(),pkg.archive)}\` (${build.bytes.toLocaleString('en-US')} bytes). SHA-256: \`${pkg.sha256}\`. Extract the complete ZIP and open **MTGO Next.exe**. No developer runtime is required. This unsigned local artifact was not pushed or published.

The [machine evidence](Validation/M32-2026-12-05.json) binds completed checks to that exact archive. Tests ran on the existing Windows workstation, through an extracted path containing spaces and with developer tool paths removed from the child environment. AI automation is not human usability certification or clean-VM testing.

## Before and after

Before images use the validated 0.7.0 artifact; after images use this exact 0.8.0 artifact. Native games have independent draws, boards and outcomes; these are presentation comparisons, not identical-state performance comparisons. Both use original placeholders. No proprietary client graphics were copied.

| Scene | Before | After |
| --- | --- | --- |
${pairs.map(p=>`| ${p.scene} | [View](${p.before}) | [View](${p.after}) |`).join('\n')}

![The new four-player battlefield](${pairs[1].after})

Additional actual-app captures show [stack inspection](${extraImages.stack}), an [imported original playmat](${extraImages.playmat}), [printed-face artwork](${extraImages.faces}) and [appearance settings](${extraImages.settings}).

## Geometry

The old four-player 1920×1080 capture needed ${beforeCommander.viewports[0].pageHeight} px of document height. The new normal and captured large native boards remain inside the viewport; individual lanes, hand and rail can scroll. Largest captured native boards: ${summary.geometry.maxBeforePermanents} before / ${summary.geometry.maxAfterPermanents} after (independent games).

| New four-player viewport | Document height | Whole-page overflow |
| --- | --- | --- |
${table(afterCommander.viewports)}

Three-player geometry also passed the synthetic preview; a three-human/three-seat gameplay workflow is not certified. 125% Electron zoom exercises CSS scaling, not every physical high-DPI configuration.

## Gameplay and regression checks

- **104 .NET tests, 84 frontend tests, 13 native check programs passed.** Production Angular build, two self-contained .NET publishes, Java compilation and Electron packaging passed.
- Modern: complete ${modern.gameCount}-game match / ${modern.commands.length} explicit decisions, including native mana, target, combat, stack and sideboard interaction. Hold priority was sent with an offered play and a subsequent owned native priority decision displayed that spell on the stack. Visible native stack inspection also passed.
- Commander: complete two-player game / ${c2.commands.length} decisions; complete four-player game / ${c4.commands.length} decisions. Elimination, surviving opponents and final native completion remain distinct.
- M10 Draft and Pauper Cube: **45 explicit picks each**, native passing/pick barriers, own 45-card pool, manual construction, native validation, saved local copy and an opening legal play. These short regressions explicitly close the owned event; they do **not** claim a complete 0.8 Draft/Cube tournament. The completed 0.7 events remain [historical evidence](DraftValidation.md).
- M10 Sealed: complete native event, ${summary.gameplay.sealedGames} human games / ${sealed.commands.length} decisions, including Limited sideboarding and authoritative final standings.
- Focused security/lifecycle, live Commander bridge recovery and Sealed recovery passed. The original **${summary.preservation.decks} saved deck records and ${summary.preservation.inventory} inventory rows** were preserved, as were the tested ordinary-profile menu/scale/table settings. Mock replay worked. Ordinary no-QA-argument launch and owned-child shutdown passed.

All player actions came from actual current engine offers. Strategies exist only in external QA scripts; normal Player Mode contains no human action strategy. Existing unavailable callbacks, products, remote play and card-specific limitations remain in the [capability matrix](XMageCapabilityMatrix.md).

## Artwork and playmats

The packaged media flow passed ${media.checks.length} checks: original PNG/JPG/WebP import, invalid SVG rejection, exact-printing image display and credits, separate real two-face printing images, rendered local playmat, fullscreen entry/exit, cold restart, bounded eviction, clearing and reset. It sent **${media.gameplayPosts} native gameplay POSTs** and observed **${media.externalRequests.length} external page requests**. The cache fixture occupied ${round(media.cacheBefore.bytes/1048576)} MiB before applying a 16 MiB limit; the resulting artwork total was ${round(media.cache.filter(e=>e.kind==='artwork').reduce((n,e)=>n+e.bytes,0)/1048576)} MiB. These are original generated QA images, not official artwork. Hidden cached-card suppression and stale asynchronous leases have separate boundary tests. Remote Scryfall remains disabled; see [rights findings](M32CardArtwork.md).

## Responsiveness and memory

DOM measurements use the final shipped frontend assets. Idle synthetic scenes contain 100/250/500 permanents plus seven hand cards. They sample requestAnimationFrame on this uncapped workstation; high idle rates are not a display-FPS promise. The active scene changes 100 objects 20 times/second, moves a visible own object, and accepts 20 trusted inspection clicks. It averaged **${round(benchmark.activeAnimations.fps)} FPS**, with **${round(benchmark.activeAnimations.p95FrameMs)} ms p95 frame spacing**, at most ${benchmark.activeAnimations.maxGhosts} inert ghosts and ${round(benchmark.activeAnimations.heap/1048576)} MiB sampled JS heap. Burst/warm-up latency remains visible in the raw results.

| Idle synthetic permanents | Observed rAF/s | P95 frame spacing | Sampled JS heap |
| --- | --- | --- | --- |
${benchmark.loads.map(v=>`| ${v.permanents} | ${round(v.fps)} | ${round(v.p95FrameMs)} ms | ${round(v.heap/1048576)} MiB |`).join('\n')}

The active frame sample lasts three seconds; the twenty inspection clicks span the longer active-update run. Neither sample is a sustained minimum-frame-rate guarantee.

| Actual packaged input measurement | Modern median / p95 | Commander median / p95 |
| --- | --- | --- |
| Click to fetch initiation | ${round(summary.performance.modern.inputToFetch.medianMs)} / ${round(summary.performance.modern.inputToFetch.p95Ms)} ms | ${round(summary.performance.commander.inputToFetch.medianMs)} / ${round(summary.performance.commander.inputToFetch.p95Ms)} ms |
| Click to next rAF callback | ${round(summary.performance.modern.inputToNextFrame.medianMs)} / ${round(summary.performance.modern.inputToNextFrame.p95Ms)} ms | ${round(summary.performance.commander.inputToNextFrame.medianMs)} / ${round(summary.performance.commander.inputToNextFrame.p95Ms)} ms |
| Click to fresh native decision in DOM | ${round(summary.performance.modern.inputToFreshDecision.medianMs)} / ${round(summary.performance.modern.inputToFreshDecision.p95Ms)} ms | ${round(summary.performance.commander.inputToFreshDecision.medianMs)} / ${round(summary.performance.commander.inputToFreshDecision.p95Ms)} ms |

These software timings include browser/network/engine scheduling; a fresh decision may be a mana/target prompt rather than spell resolution. They are not hardware click-to-photon measurements. Renderer JS heap and [Electron process working/private memory](https://www.electronjs.org/docs/latest/api/structures/memory-info) are recorded separately; neither represents the complete client/engine memory footprint or GPU device allocations. The synthetic high-density scenes do not load a proprietary image archive. Balanced/low effects and reduced motion remain available. The evidence supports retaining Angular DOM; no Canvas/PixiJS production renderer was introduced.

## Failures and limits

Earlier candidates exposed a wrong catalog lookup method, collapsed-host lazy-loading deadlock and a blocked DOM fullscreen request. Corrections use the existing guarded POST, a visible semantic intersection target, and a sender-bound desktop window IPC without relaxing permission handlers. Additional harness failures involved offscreen lazy images, exact source-selector text and cache completion/count assumptions; failed attempts remain in the machine evidence. Earlier M3.0/M3.1 intermittent action-response waits remain unresolved; this milestone does not claim to have fixed their cause.

Some large/mixed lanes and enlarged hands require internal scrolling; the collection inspector can be below the deck editor. Token/emblem images need an actual known printing, some face/phase variants are not gameplay-certified, and object-ID changes cannot always animate continuously. The engine/binary revision uncertainty and existing serialization/security protections remain documented. No new multi-hour soak, official MTGO connection, public server, push or publication occurred.

## Repeatable checks

Use the [desktop build guide](DesktopDelivery.md) to build a local artifact and point \`.local/m32-package.json\` and the existing format package pointers to its extracted executable/archive/SHA. Run \`node spikes/xmage/m32-validation.mjs\` (or named cases), \`node spikes/rendering/m32-preview.mjs\`, the normal .NET/frontend checks and \`scripts/Test-XMageBridge.ps1\`. Finally run \`node scripts/Summarize-M32.mjs\`; it refuses missing, failed or mismatched-archive evidence. QA sources and synthetic endpoints are not packaged.
`;
fs.writeFileSync('Docs/M32VisualValidation.md',document);fs.writeFileSync('.local/m32-summary-current.json',JSON.stringify({machine,document:'Docs/M32VisualValidation.md',archiveSha256:pkg.sha256,passed:true},null,2));console.log(JSON.stringify({passed:true,machine,gameplay:summary.gameplay,checks:summary.checks}));
