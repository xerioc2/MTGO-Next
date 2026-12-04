// Read-only certificate/report generation. Never sends a gameplay or recovery command.
import assert from 'node:assert/strict';
import {createReadStream, existsSync, readFileSync, writeFileSync, statSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {resolve, join, relative, sep} from 'node:path';
import {createHash} from 'node:crypto';

const option=(name,fallback)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3)??fallback;
const preview=process.argv.includes('--preview');
const workspace=resolve('.'),local=resolve('.local')+sep;
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const index=read('.local/xmage-evidence/m27-long-run.json'),directory=resolve(index.directory);
assert.ok(directory.startsWith(local),'Evidence must be in the workspace .local directory');
const analysisPath=resolve(option('analysis','.local/xmage-evidence/m27-analysis-final.json'));
const analysis=read(analysisPath),summary=read(join(directory,'summary.json'));
assert.equal(resolve(analysis.directory),directory,'Analysis must describe the required run, not a smoke run');
assert.equal(analysis.summary.started,summary.started);
assert.equal(analysis.summary.finished,summary.finished);
if(!preview)assert.equal(analysis.summary.acceptedDecisions,summary.acceptedDecisions,'Regenerate analysis after collecting the final sample');
if(!preview)assert.ok(summary.finished,'A running test cannot produce a final certificate');
const started=Date.parse(summary.started),finished=summary.finished?Date.parse(summary.finished):Date.now();
const inside=at=>Date.parse(at)>=started&&Date.parse(at)<=finished;
const stats=values=>{
    const rows=values.filter(Number.isFinite).toSorted((a,b)=>a-b),p=q=>rows[Math.max(0,Math.ceil(rows.length*q)-1)]??null;
    return {samples:rows.length,min:rows[0]??null,p50:p(.5),p95:p(.95),p99:p(.99),max:rows.at(-1)??null,first:values.find(Number.isFinite)??null,last:values.findLast(Number.isFinite)??null};
};
async function *rows(file){
    if(!existsSync(file))return;
    const input=createInterface({input:createReadStream(file),crlfDelay:Infinity});
    let previous;
    // A writer may still be appending its last line. Ignore only an incomplete final row.
    for await(const line of input){if(previous){yield JSON.parse(previous);}previous=line.trim()||undefined;}
    if(previous)try{yield JSON.parse(previous);}catch(error){if(!preview)throw error;}
}
async function journal(root,name){
    const result={files:[],rows:0,firstAt:null,lastAt:null,stages:{},signals:{},gc:{}};
    const collections={};
    for(const suffix of ['.3','.2','.1','']){
        const file=join(root,name+'.ndjson'+suffix);if(!existsSync(file))continue;
        result.files.push({name:relative(workspace,file).replaceAll('\\','/'),bytes:statSync(file).size});
        for await(const row of rows(file)){
            if(!inside(row.at))continue;
            assert.match(row.stage,/^[a-z][a-z0-9_.]{0,80}$/);
            result.rows++;result.firstAt??=row.at;result.lastAt=row.at;
            result.stages[row.stage]=(result.stages[row.stage]??0)+1;
            if(row.stage==='engine.log_signal'){
                assert.ok(['native_warning','native_error','callback_queue_warning'].includes(row.status));
                result.signals[row.status]=(result.signals[row.status]??0)+1;
            }
            if(row.stage==='runtime.gc_completed'){
                assert.ok(['young_collection','old_collection_cycle'].includes(row.status));
                (collections[row.status]??=[]).push({at:row.at,duration:row.durationMs,before:row.heapBeforeBytes,after:row.heapAfterBytes});
            }
        }
    }
    for(const [kind,entries] of Object.entries(collections)){
        const buckets=[];
        for(let minute=0;minute*60000<=finished-started;minute+=10){
            const group=entries.filter(e=>{const elapsed=Date.parse(e.at)-started;return elapsed>=minute*60000&&elapsed<(minute+10)*60000;});
            if(group.length)buckets.push({fromMinute:minute,afterBytes:stats(group.map(e=>e.after))});
        }
        result.gc[kind]={durationMs:stats(entries.map(e=>e.duration)),heapBeforeBytes:stats(entries.map(e=>e.before)),heapAfterBytes:stats(entries.map(e=>e.after)),tenMinuteBuckets:buckets};
    }
    result.completeFromMeasurementStart=result.firstAt!==null&&Date.parse(result.firstAt)-started<60000;
    return result;
}
const traceRoot=resolve(option('trace-root',index.traceRoot)),traces={};
assert.ok(traceRoot.startsWith(local),'Archived trace evidence must remain in workspace .local');
for(const name of ['bridge','api','bridge_runtime','engine'])traces[name]=await journal(traceRoot,name);
traces.frontend=await journal(directory,'frontend-trace');
const runtime={bridge:{},api:{}};const generations=new Set(),versions=new Set();
for await(const metric of rows(join(directory,'metrics.ndjson'))){
    if(!inside(metric.at)||!metric.runtime)continue;
    for(const role of ['bridge','api'])for(const key of ['traceErrors','pendingCallbackHandlers','subscriptions','queueDepth','commandQueueDepth','pendingCommands','receipts','receiptCharacters','matchReceipts','retainedLog']){
        const n=metric.runtime[role]?.[key];if(Number.isFinite(n))(runtime[role][key]??=[]).push(n);
    }
    const v=metric.runtime.bridge?.runtimeVersion;if(v)versions.add(v);
    const g=metric.runtime.bridge?.recoveryStage;if(g)generations.add(g);
}
for(const role of ['bridge','api'])for(const key of Object.keys(runtime[role]))runtime[role][key]=stats(runtime[role][key]);
const bootstrap=read('.local/xmage-evidence/m27-required-bootstrap.json'),core=read('.local/xmage-evidence/m27-core-validation.json'),rootCause=read('.local/xmage-evidence/m27-root-cause.json');
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const currentArtifactsMatchFrozen={
    api:digest(core.frozenArtifacts.api.path)===core.frozenArtifacts.api.sha256,
    adapter:digest('src/MtgoNext.Host/bin/Release/net10.0/MtgoNext.XMage.dll')===core.frozenArtifacts.adapter.sha256,
    client:digest(core.frozenArtifacts.client.path)===core.frozenArtifacts.client.sha256
};
// A post-run rebuild can change assembly provenance metadata. Preserve the
// actual hash verification captured after this run and before rebuilding.
const savedVerification=existsSync('.local/xmage-evidence/m27-failed-report.json')?read('.local/xmage-evidence/m27-failed-report.json'):null;
const verifiedAfterThisRun=Boolean(summary.finished&&savedVerification&&resolve(savedVerification.soak.directory)===directory&&savedVerification.soak.summary.finished===summary.finished&&Date.parse(savedVerification.recordedAt)>=finished&&savedVerification.soak.certificateChecks.frozenArtifactsUnchanged===true);
const stableArtifacts=verifiedAfterThisRun?savedVerification.soak.stableArtifacts:currentArtifactsMatchFrozen;
const artifactVerification=verifiedAfterThisRun?{recordedAt:savedVerification.recordedAt,evidence:'.local/xmage-evidence/m27-failed-report.json',scope:'Actual verification after the failed run, before later builds',currentArtifactsMatchFrozen}:{recordedAt:new Date().toISOString(),scope:'Current file hashes',currentArtifactsMatchFrozen};
const elapsedSeconds=(finished-started)/1000;
const checks={
    finished:Boolean(summary.finished),harnessPassed:summary.passed===true,
    measuredAtLeastTwoHours:Boolean(summary.finished)&&elapsedSeconds>=7200,
    multipleCompleteMatches:summary.matches.length>=2,
    minimumGames:summary.games>=index.minimumGames,
    gameCountMatchesNativeResults:analysis.uniqueCompletedGameIds===summary.games,
    commandCountMatchesEvidence:analysis.acceptedCommandRows===summary.acceptedDecisions,
    noGameplayFailure:summary.failures===0,noPageError:summary.pageErrors.length===0,
    noUnsupportedPrompt:summary.unsupported.length===0,noStall:summary.watchdog===null,
    noIntentionalChurn:summary.churn===false&&summary.refreshes===0&&summary.offlineRecoveries===0,
    noAutomaticGameplayReplay:summary.automaticGameplayReplays===0,
    fixedPublicGeneration:summary.publicGeneration===bootstrap.publicGeneration,
    fixedProcessCohort:['api','bridge','engine'].every(role=>analysis.metrics.processes[role].pids.length===1),
    nativeRecoveryNotUsed:generations.size===1&&generations.has('none'),
    diagnosticWritersHealthy:runtime.bridge.traceErrors?.max===0&&runtime.api.traceErrors?.max===0,
    traceEvidencePresent:['bridge','api','bridge_runtime','engine','frontend'].every(role=>traces[role].rows>0),
    boundedJournalFiles:Object.values(traces).every(j=>j.files.length<=4&&j.files.every(f=>f.bytes<=8*1024*1024+65536)),
    noObservedNativeError:(traces.engine.signals.native_error??0)===0&&(traces.bridge_runtime.signals.native_error??0)===0,
    noMetricCollectionError:analysis.metrics.errors.length===0,
    testControlsDisabled:bootstrap.testControlsDisabled===true,
    automaticRecoveryDisabled:bootstrap.configuration.automaticRecovery===false,
    frozenArtifactsUnchanged:Object.values(stableArtifacts).every(Boolean)
};
const nativeCases={};
for(const mode of ['duplicate','delay','late','reorder']){
    const r=read('.local/xmage-evidence/m27-'+mode+'.json');
    nativeCases[mode]={verifiedAt:r.verifiedAt,passed:r.passed,pageErrors:r.pageErrors.length,...r.result};
}
const recovery=read('.local/xmage-evidence/m26-recovery-mana.json');
const fixtures={};
for(const name of ['m23-mana','m24-targets','m24-target-partial','m24-target-all','m24-replace-exile','m24-replace-library','m24-prevent','m24-revise','m24-first','m24-first-double','m24-trample','m24-combo','m24-repeat','m26-modal','m26-phyrexian']){
    const r=read('.local/xmage-evidence/'+name+'.json');
    fixtures[name]={verifiedAt:r.verifiedAt,passed:r.passed??null,browser:r.browser,pageErrors:r.pageErrors?.length??null,errors:r.errors,commands:Array.isArray(r.commands)?r.commands.length:r.commands};
}
const matches={};
for(const mode of ['three','sweep','computer','stress']){
    const r=read('.local/xmage-evidence/m25-'+mode+'.json');
    matches[mode]={started:r.started,finished:r.finished,status:r.result?.status,games:r.result?.gameNumber,gameIds:r.result?.gameIds,commands:Array.isArray(r.commands)?r.commands.length:r.commands,errors:r.errors,maxBattlefield:r.maxBattlefield,maxLog:r.maxLog};
}
const crashRecovery={};
for(const mode of ['priority','target','sideboard'])crashRecovery[mode]=read('.local/xmage-evidence/m26-recovery-'+mode+'.json');
const synchronization={};
for(const mode of ['transition','termination','decision-recovery','decision-recovery-lost-ack','engine-loss'])synchronization[mode]=read('.local/xmage-evidence/m26-'+mode+'.json');
const certificate=Object.values(checks).every(Boolean);
const previous=read('Docs/Validation/XMage-M26-2026-12-04.json').soak.metrics.processes.bridge;
const memoryComparison={
    unit:'bytes',
    priorM26:{privateBytes:previous.resources.privateBytes,heapUsedBytes:previous.resources.heapUsedBytes,heapCommittedBytes:previous.resources.heapCommittedBytes,metaspaceUsedBytes:previous.resources.metaspaceUsedBytes},
    currentM27:analysis.metrics.processes.bridge.resources,
    interpretation:'Separate finite runs with different observers and process histories; allocated/committed/occupied/process private quantities are distinct. GC and match-boundary occupancy are recorded, not a complete reachable-object analysis.'
};
const report={
    recordedAt:new Date().toISOString(),clientDate:'2026-12-04',
    status:preview?'in_progress':rootCause.status==='unresolved'||!certificate?'partially_complete':'complete',
    scope:'Local-only XMage / Angular DOM / .NET, real-game scripted UI workload; no human playtest',
    checkpoint:{baseline:core.baselineCheckpoint,frozenSource:core.frozenSourceCheckpoint},
    runtime:{...bootstrap,inspectedSourceRevision:core.sourceInspection.upstreamRevision,binaryGitRevisionVerified:false,archiveSha256:'B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191',observedNativeVersions:[...versions]},
    rootCause:{...rootCause,preservedLogReview:read('.local/xmage-evidence/m27-native-log-review.json')},
    validation:{...core,nativeDecisionCases:nativeCases,paymentCrashRecovery:recovery,java:read('.local/xmage-evidence/m26-java-checks.json'),fixtures,matches,crashRecovery,synchronization,security:{api:read('.local/xmage-evidence/m22-api.json'),bridge:read('.local/xmage-evidence/m21-hardening.json')},deckValidation:read('.local/xmage-evidence/m25-decks.json'),inputBoundary:existsSync('.local/xmage-evidence/m27-input-boundary.json')?read('.local/xmage-evidence/m27-input-boundary.json'):null},
    soak:{...analysis,elapsedSeconds,certificatePassed:certificate,certificateChecks:checks,stableArtifacts,artifactVerification,inspectedRevisionGaps:existsSync('.local/xmage-evidence/m27-revision-gap-review.json')?read('.local/xmage-evidence/m27-revision-gap-review.json'):existsSync('.local/xmage-evidence/m27-first-required-revision-gaps.json')?read('.local/xmage-evidence/m27-first-required-revision-gaps.json'):null},
    diagnosticResources:runtime,traces,traceDirectory:relative(workspace,traceRoot),memoryComparison,
    postRunChecks:existsSync('.local/xmage-evidence/m27-final-validation.json')?read('.local/xmage-evidence/m27-final-validation.json'):null,
    restoredServices:existsSync('.local/xmage-evidence/m27-normal-services.json')?read('.local/xmage-evidence/m27-normal-services.json'):null,
    listenerAudit:read('.local/xmage-evidence/m22-network.json'),
    subsequentNativeReproduction:existsSync('.local/xmage-evidence/m27-native-stall.json')?read('.local/xmage-evidence/m27-native-stall.json'):null,
    priorRequiredAttempt:existsSync('.local/xmage-evidence/m27-failed-report.json')?(()=>{const r=read('.local/xmage-evidence/m27-failed-report.json');if(resolve(r.soak.directory)===directory)return null;return {directory:r.soak.directory,summary:r.soak.summary,certificatePassed:r.soak.certificatePassed,tracesArchivedAt:'.local/xmage-evidence/m27-first-required-trace',boundary:'Fresh query reached UI; next pointer activation produced no submission; old run remains failed and separate'};})():null,
    limitations:[
        'Original M2.6 missing native mana callback remains unresolved; a subsequent pass is not a correction.',
        'Engine creation timestamps, internal native queue depth and rules-level acknowledgments are unavailable through the verified client contract.',
        'Rotating journals retain only their bounded recent window; stream coalescing and authentication reconnections are not certified lost prompts.',
        'Young-GC occupancy is not a retained-object graph; old-cycle duration is not an individual stop-the-world pause.',
        'No seed was exposed by the verified native interface; ordinary upstream shuffling was used.',
        'Finite local testing of the red starter and separate fixtures does not certify all Magic cards, indefinite stability or human usability.',
        'Engine restart loses a match; anonymous native remoting remains local-only; no public or official MTGO connections were attempted.'
    ]
};
const output=resolve(option('out',preview?'.local/xmage-evidence/m27-report-preview.json':'Docs/Validation/XMage-M27-2026-12-04.json'));
assert.ok(output.startsWith(workspace+sep));
if(preview)assert.ok(output.startsWith(local),'Preview reports must remain untracked local evidence');
writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({output:relative(workspace,output),status:report.status,certificatePassed:certificate,elapsedSeconds,games:summary.games,matches:summary.matches.length,decisions:summary.acceptedDecisions,checks},null,2));
