// Inspect retained metadata only; never connects to an API or sends a game command.
import assert from 'node:assert/strict';
import {createReadStream,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {resolve,join,sep} from 'node:path';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const index=read('.local/xmage-evidence/m27-long-run.json'),directory=resolve(index.directory),trace=resolve(process.argv.find(a=>a.startsWith('--trace-root='))?.slice(13)??index.traceRoot),local=resolve('.local')+sep;
assert.ok(directory.startsWith(local)&&trace.startsWith(local));
const summary=read(join(directory,'summary.json')),generation=summary.publicGeneration;
async function *journal(root,name){
    for(const suffix of ['.3','.2','.1','']){
        const file=join(root,name+'.ndjson'+suffix);if(!existsSync(file))continue;
        const input=createInterface({input:createReadStream(file),crlfDelay:Infinity});let previous;
        for await(const line of input){if(previous)yield JSON.parse(previous);previous=line.trim()||undefined;}
        if(previous)try{yield JSON.parse(previous);}catch(error){if(summary.finished)throw error;}
    }
}
const snapshots=new Map();
for await(const row of journal(trace,'bridge'))if(row.stage==='bridge.snapshot_assigned'&&row.sessionId===generation)snapshots.set(row.revision,{revision:row.revision,status:row.status,actions:row.count,decisionId:row.decisionId});
assert.ok(snapshots.size,'No matching bridge metadata; pass --trace-root= to the archived run before updating observations');
const output='.local/xmage-evidence/m27-revision-gap-review.json',existing=existsSync(output)?read(output):null;
if(existing?.publicGeneration)assert.equal(existing.publicGeneration,generation,'Preserve prior-run observations separately; never combine generations');
if(existing?.directory)assert.equal(resolve(existing.directory),directory,'Never combine independent endurance runs');
const observations=new Map((existing?.observations??[]).map(r=>[r.at+':'+r.before+':'+r.after,r]));
let previous;
for await(const row of journal(directory,'frontend-trace')){
    if(row.stage!=='frontend.sse_received'||row.sessionId!==generation)continue;
    if(previous&&row.revision>previous.revision+1){
        const key=row.at+':'+previous.revision+':'+row.revision;
        if(!observations.has(key))observations.set(key,{before:previous.revision,after:row.revision,at:row.at});
    }
    previous=row;
}
for(const gap of observations.values()){
    const skipped=[];for(let revision=gap.before+1;revision<gap.after;revision++)if(snapshots.has(revision))skipped.push(snapshots.get(revision));
    if(skipped.length===gap.after-gap.before-1){
        gap.skipped=skipped;gap.delivered=snapshots.has(gap.after)?[snapshots.get(gap.after)]:[];
        gap.classification=skipped.every(r=>r.status==='submitted'&&r.actions===0)?'intermediate_submitted_snapshot_coalesced':'unclassified';
    }
    gap.classification??='unclassified';
    const nextOpen=[...snapshots.values()].find(r=>r.revision>gap.before&&r.status==='open'&&r.decisionId!==gap.skipped?.[0]?.decisionId);
    if(nextOpen)gap.nextOpen={revision:nextOpen.revision,decisionId:nextOpen.decisionId,actions:nextOpen.actions};
}
const results=[...observations.values()].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
const report={reviewedAt:new Date().toISOString(),directory:index.directory,publicGeneration:generation,observations:results,observedSkippedRevisions:results.reduce((n,r)=>n+r.after-r.before-1,0),summarySkippedRevisions:summary.revisionGaps,limitations:'Only preserved metadata can classify a gap; an unclassified or rotated-away row is not asserted to be safe. No action is submitted.'};
writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({output,gaps:results.length,skippedRevisions:report.observedSkippedRevisions,summarySkippedRevisions:summary.revisionGaps,unclassified:results.filter(r=>r.classification==='unclassified').length},null,2));
