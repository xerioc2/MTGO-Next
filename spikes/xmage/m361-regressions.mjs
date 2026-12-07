import fs from 'node:fs';import {spawnSync} from 'node:child_process';const pkg='--package-file=.local/m361-package.json',requested=process.argv.slice(2),cases=[
 ['offline',['spikes/xmage/m33-player.mjs','Aggro',pkg],'.local/m33-gameplay-current.json'],
 ['commander-local',['spikes/xmage/commander-player.mjs','2','--opening',pkg],'.local/commander-current.json'],
 ['sealed',['spikes/xmage/sealed-player.mjs','--opening',pkg],'.local/sealed-current.json'],
 ['draft',['spikes/xmage/draft-player.mjs','--opening','--players=4',pkg],'.local/draft-current.json'],
 ['cube',['spikes/xmage/draft-player.mjs','--opening','--players=4','--product=cube-pauper-swiss',pkg],'.local/draft-current.json'],
 ['media',['spikes/xmage/m33-media-player.mjs',pkg],'.local/m33-media-current.json'],
 ['upgrade',['spikes/xmage/desktop-upgrade.mjs',pkg],'.local/multiformat-upgrade-current.json'],
 ['ordinary',['spikes/xmage/desktop-normal-launch.mjs',pkg],'.local/desktop-normal-launch-current.json']];
for(const [name,args,pointer]of cases){if(requested.length&&!requested.includes(name))continue;console.log(JSON.stringify({type:'start',name}));const fd=fs.openSync('.local/m361/'+name+'.log','w');let r;try{r=spawnSync(process.execPath,args,{stdio:['ignore',fd,fd],windowsHide:true});}finally{fs.closeSync(fd);}if(fs.existsSync(pointer))fs.copyFileSync(pointer,'.local/m361-'+name+'.json');console.log(JSON.stringify({type:r.status===0?'PASS':'FAIL',name,status:r.status}));if(r.status!==0){process.exitCode=1;break;}}
