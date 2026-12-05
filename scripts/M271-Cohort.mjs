// Freeze/verify only known local runtime artifacts and process identities. Never reads secret bytes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,join,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {localFetch} from './local-client.mjs';
const mode=process.argv[2]??'capture';assert.ok(['capture','verify'].includes(mode));
const output=resolve(process.argv[3]??'.local/xmage-evidence/m271-cohort.json');assert.ok(output.startsWith(resolve('.local')+sep));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const active=JSON.parse(readFileSync('.local/xmage-native/active.json','utf8')),pin=JSON.parse(readFileSync('spikes/xmage/native/pin.json','utf8'));
const files=new Set();function tree(path,filter=()=>true){assert.ok(existsSync(path),'Missing artifact directory: '+path);for(const entry of readdirSync(path,{withFileTypes:true})){const p=join(path,entry.name);if(entry.isDirectory())tree(p,filter);else if(filter(p))files.add(resolve(p));}}
tree('src/MtgoNext.Host/bin/Release/net10.0',p=>/\.(dll|json|exe)$/.test(p));tree('src/frontend/dist/client/browser');tree('.local/xmage-classes');tree('.local/xmage-server-classes');tree(active.classes);tree(active.pluginClasses);
for(const file of Object.keys(pin.jars)){const path=join(active.server,file);assert.equal(sha(readFileSync(path)),pin.jars[file],'Pinned native runtime changed');files.add(resolve(path));}
const tracked=execFileSync('git',['ls-files','src','spikes/xmage/bridge','spikes/xmage/native'],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/);
const added=execFileSync('git',['ls-files','--others','--exclude-standard','src','spikes/xmage/bridge','spikes/xmage/native'],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/);
for(const file of [...tracked,...added,'scripts/Run-LocalEngine.ps1','scripts/Native-Diagnostics.ps1','scripts/OwnedProcessJob.cs','scripts/Serve-ValidationClient.mjs','spikes/xmage/RunServer.ps1','spikes/xmage/RunBridge.ps1','spikes/xmage/m26-soak.mjs','spikes/xmage/m27-watchdog.mjs','spikes/xmage/ui-activation.mjs'])if(file)files.add(resolve(file));
const hashes=Object.fromEntries([...files].sort().map(p=>[relative(resolve('.'),p).replaceAll('\\','/'),sha(readFileSync(p))]));
const processScript=`$ErrorActionPreference='Stop';$rows=@();foreach($port in @(5274,5280,17181,4200)){$listener=Get-NetTCPConnection -State Listen -LocalPort $port|Select-Object -First 1;$p=Get-CimInstance Win32_Process -Filter ('ProcessId='+$listener.OwningProcess);$rows+=@{port=$port;pid=$p.ProcessId;parent=$p.ParentProcessId;createdUtc=$p.CreationDate.ToUniversalTime().ToString('O');nativeOverlay=$p.CommandLine.Replace([char]92,[char]47).Contains('.local/xmage-native/builds/')}};ConvertTo-Json -InputObject $rows -Compress`;
const processes=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command',processScript],{encoding:'utf8',windowsHide:true}));
const response=await localFetch('http://127.0.0.1:5274/api/xmage/match');assert.equal(response.status,200);const match=await response.json();
assert.equal(match.enabled,true);assert.ok(processes.find(p=>p.port===5280)?.nativeOverlay&&processes.find(p=>p.port===17181)?.nativeOverlay,'Native diagnostic classes must actually be on both JVM classpaths');
const now={at:new Date().toISOString(),sourceCheckpoint:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).trim(),nativeBuildId:active.buildId,sourceRevision:active.sourceRevision,binaryGitRevisionVerified:false,auditSummary:active.auditSummary,publicGeneration:match.sessionId,processes,hashes};
if(mode==='capture'){
    assert.equal(match.status,'idle','Required cohort must begin in a fresh owned lobby');
    const ownership=readdirSync('.local/engine-runs',{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>join('.local/engine-runs',e.name,'ownership.json')).filter(existsSync).map(p=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''))).find(o=>o.sessionId===match.sessionId);
    assert.ok(ownership?.serverOwned&&!ownership.testControls,'Fresh endurance stack must own its server and have no test controls');
    const flags=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command',`$p=Get-CimInstance Win32_Process -Filter 'ProcessId=${ownership.supervisorPid}';@{noBridgeRecovery=$p.CommandLine.Contains('-DisableBridgeRecovery');nativeDiagnostics=$p.CommandLine.Contains('-NativeDiagnostics')}|ConvertTo-Json -Compress`],{encoding:'utf8',windowsHide:true}));assert.ok(flags.noBridgeRecovery&&flags.nativeDiagnostics);
    now.configuration={testControls:false,automaticBridgeRecovery:false,localOnly:true,...flags};writeFileSync(output,JSON.stringify(now,null,2)+'\n');console.log(JSON.stringify({captured:output,files:files.size,nativeBuildId:active.buildId,publicGeneration:match.sessionId,processes:processes.map(({port,pid})=>({port,pid}))}));
}else{
    const before=JSON.parse(readFileSync(output,'utf8'));const changed=[...new Set([...Object.keys(before.hashes),...Object.keys(hashes)])].filter(p=>before.hashes[p]!==hashes[p]);
    const sameProcesses=before.processes.length===processes.length&&before.processes.every(p=>processes.some(q=>p.port===q.port&&p.pid===q.pid&&p.createdUtc===q.createdUtc));
    const stateResponse=await localFetch('http://127.0.0.1:5274/api/xmage/state');let finalState=null;if(stateResponse.ok){const state=await stateResponse.json();finalState={gameId:state.gameId,sequence:state.sequence,connection:state.connection,decisionStatus:state.engine?.decision?.status,actionCount:state.actions.length,submissionStatus:state.engine?.submission?.status};}
    const result={at:now.at,passed:changed.length===0&&sameProcesses&&before.publicGeneration===match.sessionId&&before.nativeBuildId===active.buildId,changedFiles:changed,sameProcesses,sameGeneration:before.publicGeneration===match.sessionId,finalMatchStatus:match.status,finalGameIds:match.gameIds,finalGameNumber:match.gameNumber,finalState,processes};
    writeFileSync(output.replace(/\.json$/,'.verified.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));assert.equal(result.passed,true,'Runtime cohort changed during measurement');
}
