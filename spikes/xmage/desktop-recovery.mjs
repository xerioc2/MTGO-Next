// Short external QA: restore one owned non-Modern game after a bridge-only crash.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const commander=process.argv.includes('--commander'),format=commander?'Commander':'Pioneer';
const pkg=JSON.parse(fs.readFileSync(commander?'.local/commander-package.json':'.local/multiformat-package.json','utf8').replace(/^\uFEFF/,'')),prior=JSON.parse(fs.readFileSync(commander?'.local/commander-current.json':'.local/multiformat-current.json','utf8'));
assert.ok(prior.passed);const proof=JSON.parse(fs.readFileSync(prior.result)),deck=commander?{...proof.deck,deckId:proof.deck.id}:proof.runs.find(run=>run.format==='Pioneer');assert.ok(commander?proof.passed:deck?.completeMatch);
const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const report={started:new Date().toISOString(),archiveSha256:pkg.sha256,format,checks:[],errors:[]};let app,page,posts=0;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(route){const r=await page.request.get('http://localhost:4200/api'+route);assert.ok(r.ok(),route);return r.json();}
async function ready(after=-1){for(let i=0;i<500;i++){let s;try{s=await get('/xmage/state');}catch{await wait(100);continue;}if(s.sequence>after&&s.engine?.decision?.status==='open'&&s.actions.length)return s;await wait(100);}throw Error('No current native decision');}
async function click(s,id){await page.waitForFunction(seq=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=seq,s.sequence);const reply=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');await page.locator('button[data-action-id="'+id+'"]').click();const result=await(await reply).json();assert.equal(result.accepted,true,result.error);return ready(result.snapshot.sequence);}
try{
 app=await _electron.launch({executablePath:pkg.executable,args:['--qa-data-root='+prior.root],env,timeout:220000});page=await app.firstWindow();
 await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.webContents.setBackgroundThrottling(false);w.hide();});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(r.url()))posts++;});
 await page.getByLabel('Gameplay source').waitFor({timeout:200000});await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'));
 await page.locator('.match-lifecycle > details').filter({has:page.getByText('Deck library and new match',{exact:true})}).evaluate(e=>e.open=true);
 await page.getByLabel('Saved deck',{exact:true}).selectOption(deck.deckId);await page.getByLabel('Match format',{exact:true}).selectOption(format);await page.getByLabel('Local opponent',{exact:true}).selectOption('computer');
 if(commander)await page.getByLabel('Player count',{exact:true}).selectOption('4');await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();let s=await ready(),played=false;
 for(let i=0;i<20&&!played;i++){
  const me=s.engine.playerId;let action;
  if(s.scenario.includes('Select a starting player'))action=s.actions.find(a=>a.id==='uuid:'+me);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan'))action=s.actions.find(a=>a.id==='boolean:false');
  else if(s.engine.decision.category==='priority'){const land=s.cards.find(c=>c.owner===me&&c.zone==='hand'&&c.types?.includes('LAND')&&s.actions.some(a=>a.id==='uuid:'+c.id));if(land){action=s.actions.find(a=>a.id==='uuid:'+land.id);played=true;}else action=s.actions.find(a=>a.id==='boolean:false');}
  else action=s.actions.find(a=>a.id==='boolean:false');
  assert.ok(action);s=await click(s,action.id);
 }
 assert.ok(played);const before={game:s.gameId,table:s.engine.match.tableId,player:s.engine.playerId,session:s.engine.sessionId,posts};
 report.checks.push('Imported '+format+' deck starts and plays an engine-offered land through Player Mode');
 // Verify the bridge listener belongs to this exact packaged Java/coordinator/main-process tree.
 const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
 const mainPid=await app.evaluate(()=>process.pid);
 const inspect=`$ErrorActionPreference='Stop';$bridgePort=Get-NetTCPConnection -LocalPort 5280 -State Listen;$bridge=Get-CimInstance Win32_Process -Filter ('ProcessId='+$bridgePort.OwningProcess);$owner=Get-CimInstance Win32_Process -Filter ('ProcessId='+$bridge.ParentProcessId);`;
 report.processProof=JSON.parse(execFileSync(shell,['-NoProfile','-Command',inspect+'@{bridgeName=$bridge.Name;coordinator=$owner.Name;coordinatorParent=$owner.ParentProcessId;bridgeMarker=($bridge.CommandLine -match "HeadlessBridge")}|ConvertTo-Json -Compress'],{encoding:'utf8',windowsHide:true}));report.processProof.expectedMain=mainPid;
 const script=inspect+`if($bridge.CommandLine -notmatch 'HeadlessBridge' -or $owner.Name -ne 'MtgoNext.Desktop.Runtime.exe' -or $owner.ParentProcessId -ne ${mainPid}){throw 'Refusing to stop an unowned bridge'};$engine=Get-NetTCPConnection -LocalPort 17181 -State Listen;@{bridge=$bridge.ProcessId;engine=$engine.OwningProcess}|ConvertTo-Json -Compress;Stop-Process -Id $bridge.ProcessId -Force`;
 const native=JSON.parse(execFileSync(shell,['-NoProfile','-Command',script],{encoding:'utf8',windowsHide:true}));
 let recovered;for(let i=0;i<600;i++){try{const m=await get('/xmage/match');if(m.recovery?.stage==='restored'&&m.sessionId!==before.session){recovered=m;break;}}catch{}await wait(100);}
 assert.ok(recovered,'Bounded owned bridge restoration');assert.equal(recovered.tableId,before.table);assert.equal(recovered.format,format);
 await page.waitForFunction(()=>document.body.textContent.includes('Session restored from the engine.'));
 s=await ready();assert.equal(s.gameId,before.game);assert.equal(s.engine.playerId,before.player);assert.notEqual(s.engine.sessionId,before.session);assert.equal(posts,before.posts,'Recovery never replays player commands');
 const enginePid=Number(execFileSync(shell,['-NoProfile','-Command','(Get-NetTCPConnection -LocalPort 17181 -State Listen).OwningProcess'],{encoding:'utf8',windowsHide:true}).trim());assert.equal(enginePid,native.engine);
 report.checks.push('Same native engine/table/game/player restored with a fresh session and the selected native format; zero replay submissions');
 if(commander){
  const foreign=s.players.find(p=>p.id!==s.engine.playerId);const action=s.actions[0];
  for(const engine of [{protocolVersion:1,sessionId:before.session,playerId:before.player,decisionId:s.engine.decision.id},{protocolVersion:1,sessionId:s.engine.sessionId,playerId:foreign.id,decisionId:s.engine.decision.id}]){
   const response=await page.request.post('http://localhost:4200/api/xmage/commands',{headers:{Origin:'http://localhost:4200'},data:{id:crypto.randomUUID(),gameId:s.gameId,expectedSequence:s.sequence,actionId:action.id,choices:[],engine}});assert.equal(response.status(),200);assert.equal((await response.json()).accepted,false);
  }
  report.checks.push('Intentional stale-session and other-seat command attempts are rejected by the actual protected API before native gameplay; no uncertain action is replayed');
 }
 s=await click(s,s.actions.find(a=>a.id==='boolean:false')?.id??s.actions[0].id);report.checks.push('A fresh engine-offered decision works through the restored desktop session');
 if(commander){
  await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setSize(1440,900);w.showInactive();});await wait(150);
  const inspectPosts=posts;await page.getByRole('button',{name:'Inspect commander Krenko, Mob Boss',exact:true}).first().click();await page.getByRole('region',{name:'Card inspection',exact:true}).waitFor();assert.equal(posts,inspectPosts,'Inspection must not submit gameplay');await page.getByLabel('Close card inspection',{exact:true}).click();
  await page.evaluate(()=>scrollTo(0,0));
  report.viewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,playerPanels:document.querySelectorAll('.battlefield').length,commandZones:document.querySelectorAll('.command-zone').length,commandChipHeights:[...document.querySelectorAll('.commander-chip')].map(e=>Math.round(e.getBoundingClientRect().height)),order:[...document.querySelectorAll('.seat-order-bar b')].map(e=>e.textContent)}));
  assert.ok(report.viewport.scrollWidth<=report.viewport.width+1);assert.equal(report.viewport.playerPanels,4);assert.equal(report.viewport.commandZones,4);
  const shot=path.join(prior.root,'four-player-recovery-desktop.png');await page.screenshot({path:shot,fullPage:true});report.screenshot=shot;
  const viewportShot=path.join(prior.root,'four-player-recovery-viewport.png');await page.screenshot({path:viewportShot});report.viewportScreenshot=viewportShot;
  while(await page.getByRole('button',{name:/^Collapse XMage computer /}).count())await page.getByRole('button',{name:/^Collapse XMage computer /}).first().click();await page.waitForFunction(()=>document.querySelectorAll('.command-zone').length===1);assert.equal(await page.locator('.command-zone').count(),1,'Collapsing opponents also hides their command zones');await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].hide());report.checks.push('Four-seat 1440x900 desktop has compact command chips, working inspection, native-order panels and opponent collapse without horizontal page overflow');
 }
 if(!await page.locator('.match-management').evaluate(e=>e.open))await page.locator('.match-management > summary').click();await page.getByLabel('Confirm concession',{exact:true}).check();await page.getByRole('button',{name:'Leave this match',exact:true}).click();await page.waitForFunction(()=>!document.body.textContent.includes('playing · Game'));
 assert.deepEqual(report.errors,[]);report.before={...before,posts:undefined};report.recovered={table:recovered.tableId,format:recovered.format,status:recovered.status};report.passed=true;
 console.log(JSON.stringify({type:'PASS',format:report.format,checks:report.checks.length}));
}catch(e){report.passed=false;report.error=e.message;console.error(e.stack);process.exitCode=1;}
finally{
 if(app)try{await app.evaluate(({app},passed)=>{setTimeout(()=>passed?app.quit():app.exit(0),50);},report.passed);await wait(4000);}catch{}
 report.finished=new Date().toISOString();const result=path.join(prior.root,'recovery-'+report.started.replaceAll(/[:.]/g,'-')+'.json');fs.writeFileSync(result,JSON.stringify(report,null,2)+'\n');fs.writeFileSync(commander?'.local/commander-recovery-current.json':'.local/multiformat-recovery-current.json',JSON.stringify({passed:report.passed,result},null,2)+'\n');
}
