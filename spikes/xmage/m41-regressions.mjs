import fs from 'node:fs';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';
const pkg=JSON.parse(fs.readFileSync('.local/m41-package.json','utf8')),flag='--package-file=.local/m41-package.json',requested=process.argv.slice(2);
const cases=[
 ['tournaments',['spikes/xmage/m39-tournaments-qa.mjs','--four',flag],'.local/m39-player-current.json'],
 ['offline',['spikes/xmage/m33-player.mjs','Aggro',flag],'.local/m33-gameplay-current.json'],
 ['commander-local',['spikes/xmage/commander-player.mjs','2','--opening',flag],'.local/commander-current.json'],
 ['guest-opening',['spikes/xmage/m362-player.mjs','--ux-opening',flag],'.local/m362-player-current.json'],
 ['sealed',['spikes/xmage/sealed-player.mjs','--opening',flag],'.local/sealed-current.json'],
 ['draft',['spikes/xmage/draft-player.mjs','--opening','--players=4',flag],'.local/draft-current.json'],
 ['cube',['spikes/xmage/draft-player.mjs','--opening','--players=4','--product=cube-pauper-swiss',flag],'.local/draft-current.json'],
 ['media',['spikes/xmage/m33-media-player.mjs',flag],'.local/m33-media-current.json'],
 ['upgrade',['spikes/xmage/desktop-upgrade.mjs',flag],'.local/multiformat-upgrade-current.json'],
 ['ordinary',['spikes/xmage/desktop-normal-launch.mjs',flag],'.local/desktop-normal-launch-current.json']];
for(const[name,args,pointer]of cases){
 if(requested.length&&!requested.includes(name))continue;
 const started=new Date().toISOString(),fd=fs.openSync('.local/m41/'+name+'.log','w'),invocation={started,archiveSha256:pkg.sha256,args};
 console.log(JSON.stringify({type:'start',name}));
 const child=spawn(process.execPath,args,{stdio:['inherit',fd,fd],windowsHide:true});const status=await new Promise((resolve,reject)=>{child.once('exit',(code,signal)=>resolve({code,signal}));child.once('error',reject);});fs.closeSync(fd);
 Object.assign(invocation,status,{finished:new Date().toISOString()});
 try{const p=JSON.parse(fs.readFileSync(pointer,'utf8')),r=p.result?JSON.parse(fs.readFileSync(p.result,'utf8')):p;assert.equal(r.archiveSha256,pkg.sha256);assert.ok(r.started>=started);assert.equal(r.passed,true);assert.equal(status.code,0);fs.copyFileSync(pointer,'.local/m41-'+name+'.json');invocation.passed=true;}
 catch(e){invocation.passed=false;invocation.error=e.message;}
 fs.writeFileSync('.local/m41/'+name+'-invocation.json',JSON.stringify(invocation,null,2));console.log(JSON.stringify({type:invocation.passed?'PASS':'FAIL',name,...status}));if(!invocation.passed){process.exitCode=1;break;}
}
