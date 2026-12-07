// External desktop QA runner. Direct file descriptors retain native stderr and
// allow the child harness to finalize even when PowerShell treats stderr as errors.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
const requested=process.argv.slice(2),pkg='--package-file=.local/m35-package.json',cases=[
 ['sealed',['spikes/xmage/sealed-player.mjs','--opening',pkg],'.local/sealed-current.json'],
 ['draft',['spikes/xmage/draft-player.mjs','--opening','--players=4',pkg],'.local/draft-current.json'],
 ['cube',['spikes/xmage/draft-player.mjs','--opening','--players=4','--product=cube-pauper-swiss',pkg],'.local/draft-current.json'],
 ['media',['spikes/xmage/m33-media-player.mjs',pkg],'.local/m33-media-current.json'],
 ['upgrade',['spikes/xmage/desktop-upgrade.mjs',pkg],'.local/multiformat-upgrade-current.json'],
 ['normal-launch',['spikes/xmage/desktop-normal-launch.mjs',pkg],'.local/desktop-normal-launch-current.json']
];
for(const [name,args,pointer] of cases){if(requested.length&&!requested.includes(name))continue;const log=path.resolve('.local/m35',name+'-direct.log'),fd=fs.openSync(log,'w');console.log(JSON.stringify({type:'start',name}));let result;try{result=spawnSync(process.execPath,args,{stdio:['ignore',fd,fd],windowsHide:true});}finally{fs.closeSync(fd);}if(fs.existsSync(pointer))fs.copyFileSync(pointer,'.local/m35-'+name+'.json');console.log(JSON.stringify({type:result.status===0?'PASS':'FAIL',name,status:result.status,signal:result.signal,log}));if(result.status!==0){process.exitCode=1;break;}}
