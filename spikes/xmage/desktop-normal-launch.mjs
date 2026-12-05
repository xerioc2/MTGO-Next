// External QA: ordinary packaged launch, with no Electron debugging or QA arguments.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
const pkg=JSON.parse(fs.readFileSync('.local/commander-package.json','utf8').replace(/^\uFEFF/,''));
const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];
env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
const ps=code=>execFileSync(shell,['-NoProfile','-Command',code],{encoding:'utf8',windowsHide:true}).trim();
const ports='4200,5274,5280,17181,17182';
const listeners=()=>JSON.parse(ps(`ConvertTo-Json -Compress -InputObject @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in ${ports} } | Select-Object LocalAddress,LocalPort,OwningProcess)`));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
if(fs.existsSync('.local/desktop-normal-launch-current.json')){const prior=JSON.parse(fs.readFileSync('.local/desktop-normal-launch-current.json'));fs.writeFileSync('.local/desktop-normal-launch-attempt-'+prior.started.replaceAll(/[:.]/g,'-')+'.json',JSON.stringify(prior,null,2)+'\n');}
const report={started:new Date().toISOString(),archiveSha256:pkg.sha256,executable:pkg.executable,checks:[]};let child;
try{
 assert.deepEqual(listeners(),[],'No existing local service may be adopted or interrupted');
 child=spawn(pkg.executable,[],{env,windowsHide:true,stdio:'ignore'});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
 const statusFile=path.join(process.env.APPDATA,'MTGO Next','desktop-launch.json');let ready;
 for(let i=0;i<180;i++){
  if(child.exitCode!==null)throw Error('Ordinary application exited before readiness');
  if(fs.existsSync(statusFile)){const status=JSON.parse(fs.readFileSync(statusFile));if(status.at>=report.started&&status.stage==='ready'){ready=status;break;}if(status.at>=report.started&&status.stage==='failed')throw Error(status.message??'Ordinary launch failed');}
  await wait(1000);
 }
 assert.ok(ready,'Ordinary launch must reach readiness');
 const services=listeners();assert.equal(new Set(services.map(s=>s.LocalPort)).size,5);assert.ok(services.every(s=>['127.0.0.1','::1'].includes(s.LocalAddress)));
 const mainPid=services.find(s=>s.LocalPort===4200).OwningProcess;
 const main=JSON.parse(ps(`Get-CimInstance Win32_Process -Filter 'ProcessId=${mainPid}' | Select-Object ExecutablePath,CommandLine | ConvertTo-Json -Compress`));
 assert.equal(main.ExecutablePath.toLowerCase(),pkg.executable.toLowerCase());assert.doesNotMatch(main.CommandLine,/--(inspect|remote-debugging|qa-data-root|assets)/i);
 report.ready=ready;report.mainPid=mainPid;report.qaFlags=false;report.debuggingFlags=false;report.developerToolsInPath=false;
 report.checks.push('Exact extracted EXE launches normally with bundled services, no QA/debugging arguments and no developer tools on child PATH');
 report.checks.push('All five service ports are ready and bound exclusively to loopback');
 const closed=ps(`Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;using System.Text;
public static class CloseOwnedWindow {
 delegate bool WindowCallback(IntPtr window,IntPtr state);
 [DllImport("user32.dll")] static extern bool EnumWindows(WindowCallback callback,IntPtr state);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint process);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window,StringBuilder name,int count);
 [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window,uint message,IntPtr w,IntPtr l);
 public static int Close(uint owner){int count=0;EnumWindows((window,state)=>{uint process;GetWindowThreadProcessId(window,out process);var name=new StringBuilder(128);GetClassName(window,name,name.Capacity);if(process==owner&&name.ToString()=="Chrome_WidgetWin_1"&&PostMessage(window,0x0010,IntPtr.Zero,IntPtr.Zero))count++;return true;},IntPtr.Zero);return count;}
}
'@
[CloseOwnedWindow]::Close(${mainPid})`);
 assert.equal(closed,'1','Exactly one verified owned Electron window receives WM_CLOSE');
 for(let i=0;i<40&&listeners().length;i++)await wait(500);
 assert.deepEqual(listeners(),[],'Normal window close cleans up all owned services');
 report.checks.push('Normal window closure stops the owned backend, bridge and engine without a forced exit');report.passed=true;
}catch(e){report.passed=false;report.error=e.message;console.error(e.stack);process.exitCode=1;}
finally{
 if(child&&child.exitCode===null&&!report.passed){const safe=JSON.parse(ps(`Get-CimInstance Win32_Process -Filter 'ProcessId=${child.pid}' | Select-Object ExecutablePath | ConvertTo-Json -Compress`)||'null');if(safe?.ExecutablePath?.toLowerCase()===pkg.executable.toLowerCase()){ps(`Stop-Process -Id ${child.pid}`);await wait(3000);}}
 report.finished=new Date().toISOString();fs.writeFileSync('.local/desktop-normal-launch-current.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({type:report.passed?'PASS':'FAIL',checks:report.checks.length,normalLaunch:true}));
}
