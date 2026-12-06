// Short feature regressions, sequential because each owns the same local service ports.
import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const selected=process.argv.slice(2),root=path.resolve('.local/m32/validation-'+new Date().toISOString().replaceAll(/[:.]/g,'-'));fs.mkdirSync(root,{recursive:true});
const cases=[
 ['media','visual-media-player.mjs',[],'.local/m32-media-current.json'],
 ['modern','multiformat-player.mjs',['Modern'],'.local/multiformat-current.json','after'],
 ['commander2','commander-player.mjs',['2'],'.local/commander-current.json','after'],
 ['commander4','commander-player.mjs',['4'],'.local/commander-current.json','after'],
 ['draft','draft-player.mjs',['--players=4','--opening'],'.local/draft-current.json'],
 ['cube','draft-player.mjs',['--product=cube-pauper-swiss','--players=4','--opening'],'.local/draft-current.json'],
 ['sealed','sealed-player.mjs',[],'.local/sealed-current.json'],
 ['security','desktop-lifecycle.mjs',['--multi-format'],'.local/multiformat-lifecycle-current.json'],
 ['recovery','desktop-recovery.mjs',['--commander'],'.local/commander-recovery-current.json'],
 ['sealed-recovery','sealed-recovery.mjs',[],'.local/sealed-recovery-current.json'],
 ['upgrade','desktop-upgrade.mjs',[],'.local/multiformat-upgrade-current.json'],
 ['ordinary-launch','desktop-normal-launch.mjs',[],'.local/desktop-normal-launch-current.json']
].filter(c=>!selected.length||selected.includes(c[0]));
const report={started:new Date().toISOString(),package:JSON.parse(fs.readFileSync('.local/m32-package.json','utf8')),root,cases:[],passed:false};const write=()=>{fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2));fs.writeFileSync('.local/m32-validation-current.json',JSON.stringify({root,result:path.join(root,'report.json'),passed:report.passed}));};
try{for(const [name,script,args,pointer,phase] of cases){const record={name,started:new Date().toISOString(),log:path.join(root,name+'.log')};report.cases.push(record);write();console.log(JSON.stringify({type:'m32-start',name}));const env={...process.env};if(phase)env.MTGONEXT_VISUAL_PHASE=phase;else delete env.MTGONEXT_VISUAL_PHASE;const log=fs.createWriteStream(record.log);const exit=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['spikes/xmage/'+script,...args],{env,windowsHide:true,stdio:['ignore','pipe','pipe']});child.stdout.on('data',chunk=>{log.write(chunk);process.stdout.write(chunk);});child.stderr.on('data',chunk=>{log.write(chunk);process.stderr.write(chunk);});child.once('error',reject);child.once('exit',resolve);});log.end();record.finished=new Date().toISOString();record.exit=exit;if(fs.existsSync(pointer))record.evidence=JSON.parse(fs.readFileSync(pointer,'utf8').replace(/^\uFEFF/,''));record.passed=exit===0;write();if(exit!==0)throw Error(name+' validation failed; see '+record.log);if(name==='modern'){const proof=JSON.parse(fs.readFileSync(record.evidence.result,'utf8')),run=proof.runs.find(r=>r.format==='Modern');if(!run.holdPriority?.verified||!run.holdPriorityTransport?.holdPriority)throw Error('Native hold priority was not demonstrated');}}
 report.passed=true;console.log(JSON.stringify({type:'m32-PASS',root,cases:report.cases.length}));
}catch(e){report.error=e.stack;process.exitCode=1;console.error(e.stack);}finally{report.finished=new Date().toISOString();write();}
