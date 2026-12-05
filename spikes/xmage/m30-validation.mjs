// Bounded feature/regression checks; one owned portable stack at a time. No endurance run.
import fs from 'node:fs';import {spawnSync} from 'node:child_process';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')),pkg=read('.local/sealed-package.json');
for(const name of ['commander','multiformat'])fs.writeFileSync('.local/'+name+'-package.json',JSON.stringify(pkg,null,2)+'\n');
const file='.local/m30-validation-runner.json',prior=fs.existsSync(file)?read(file):null,resume=process.argv.includes('--resume');
if(resume&&prior?.archiveSha256!==pkg.sha256)throw Error('Resume requires the identical portable archive');
if(prior)fs.writeFileSync('.local/m30-validation-attempt-'+prior.started.replaceAll(/[:.]/g,'-')+'.json',JSON.stringify(prior,null,2)+'\n');
const steps=[
 ['sealed-recovery',['spikes/xmage/sealed-recovery.mjs'],'sealed-recovery'],
 ['sealed-m10-two',['spikes/xmage/sealed-player.mjs'],'sealed'],
 ['sealed-m10-four',['spikes/xmage/sealed-player.mjs','--players=4'],'sealed'],
 ['sealed-m15-two',['spikes/xmage/sealed-player.mjs','--product=m15-six'],'sealed'],
 ['constructed',['spikes/xmage/multiformat-player.mjs'],'multiformat'],
 ['commander',['spikes/xmage/commander-player.mjs'],'commander'],
 ['lifecycle',['spikes/xmage/desktop-lifecycle.mjs','--multi-format'],'multiformat-lifecycle'],
 ['commander-recovery',['spikes/xmage/desktop-recovery.mjs','--commander'],'commander-recovery'],
 ['upgrade',['spikes/xmage/desktop-upgrade.mjs'],'multiformat-upgrade'],
 ['ordinary-launch',['spikes/xmage/desktop-normal-launch.mjs'],null]
];
const report={started:new Date().toISOString(),archiveSha256:pkg.sha256,steps:[]};
for(const [name,args,pointer] of steps){
 const earlier=prior?.steps.find(s=>s.name===name);if(resume&&earlier?.exitCode===0&&earlier.evidence?.passed){const result=earlier.evidence.result?read(earlier.evidence.result):earlier.evidence;if(result.passed&&result.archiveSha256===pkg.sha256){report.steps.push({...earlier,reusedFrom:prior.started});console.log(JSON.stringify({type:'reuse-verified-same-archive',name}));continue;}}
 console.log(JSON.stringify({type:'validation-stage',name}));const started=new Date().toISOString();const result=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true});let evidence;
 try{evidence=pointer?read('.local/'+pointer+'-current.json'):read('.local/desktop-normal-launch-current.json');}catch{}
 report.steps.push({name,started,finished:new Date().toISOString(),exitCode:result.status,error:result.error?.message,evidence});fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
}
report.finished=new Date().toISOString();report.passed=report.steps.every(s=>s.exitCode===0&&s.evidence?.passed);fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');if(!report.passed)process.exitCode=1;
