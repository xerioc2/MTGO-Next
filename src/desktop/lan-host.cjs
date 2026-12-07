'use strict';
const os=require('node:os'),path=require('node:path'),{execFileSync,spawn}=require('node:child_process');
const powershell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
let profileCache=[],profileRead=0;
function port(value=5443){if(!Number.isInteger(value)||value<1024||value>65535||[4200,5274,5280,17181,17182].includes(value))throw Error('Choose an integer port from 1024 to 65535, excluding the offline and native engine ports.');return value;}
function privateIP(value){const a=value.split('.').map(Number);return a.length===4&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&(a[0]===10||a[0]===172&&a[1]>=16&&a[1]<=31||a[0]===192&&a[1]===168);}
function interfaces(refresh=false){if(refresh||Date.now()-profileRead>30000){profileRead=Date.now();profileCache=[];try{const text=execFileSync(powershell,['-NoProfile','-Command',"@(Get-NetConnectionProfile | Select-Object InterfaceAlias,@{Name='Profile';Expression={$_.NetworkCategory.ToString()}}) | ConvertTo-Json -Compress"],{encoding:'utf8',windowsHide:true,timeout:5000});const p=JSON.parse(text);profileCache=Array.isArray(p)?p:[p];}catch{}}const profiles=profileCache;
 return Object.entries(os.networkInterfaces()).flatMap(([name,rows])=>rows.filter(a=>a.family==='IPv4'&&!a.internal&&privateIP(a.address)).map(a=>({name,address:a.address,prefix:Number(a.cidr?.split('/')[1]??0),profile:profiles.find(p=>p?.InterfaceAlias===name)?.Profile??'Unknown'}))).filter(a=>a.prefix>=8&&a.prefix<=30);
}
function select(address){const found=interfaces().find(i=>i.address===address);if(!found)throw Error('Select an active private IPv4 network interface.');return found;}
function firewall(script,executable,address,remove,servicePort=5443){const selected=select(address);port(servicePort);if(!remove&&selected.profile!=='Private')throw Error('This interface is '+selected.profile+'. A firewall allowance requires a trusted Private network. No profile or rule was changed.');const literal=s=>"'"+s.replaceAll("'","''")+"'";const args=['-NoProfile','-ExecutionPolicy','Bypass','-File',script,'-GatewayExecutable',executable,'-Address',address,'-Port',String(servicePort),...(remove?['-Remove']:[])];
 // The explicit button requests a narrow Private-profile allowance. UAC remains
 // an OS trust decision; no broad/public rule or network-profile change occurs.
 const command="$p=Start-Process -FilePath "+literal(powershell)+" -ArgumentList "+literal(args.map(a=>'\"'+a.replaceAll('"','')+'\"').join(' '))+" -Verb RunAs -WindowStyle Hidden -Wait -PassThru;exit $p.ExitCode";
 return new Promise((resolve,reject)=>{const child=spawn(powershell,['-NoProfile','-Command',command],{windowsHide:true,stdio:'ignore'});child.on('error',()=>reject(Error('Windows could not request the firewall permission.')));child.on('exit',code=>code===0?resolve():reject(Error('Firewall change was not applied. Only a trusted Private network is eligible; cancellation leaves the firewall unchanged.')));});
}
module.exports={interfaces,select,privateIP,port,firewall};
