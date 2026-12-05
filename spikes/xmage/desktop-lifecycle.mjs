// External packaged-app QA. No testing controls are enabled in Player Mode.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const multiFormat=process.argv.includes('--multi-format');
const packageInfo=JSON.parse(fs.readFileSync(multiFormat?'.local/multiformat-package.json':'.local/desktop-test-package.json','utf8').replace(/^\uFEFF/,''));
const previous=JSON.parse(fs.readFileSync(multiFormat?'.local/multiformat-current.json':'.local/desktop-qa-current.json','utf8'));
assert.equal(previous.passed,true,'A desktop full match must pass first');
const prior=JSON.parse(fs.readFileSync(previous.result,'utf8')),root=previous.root;
const imported=multiFormat?{deckId:prior.runs[0].deckId,name:prior.runs[0].name}:{...prior.import,name:'Desktop imported red deck'};
const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];
env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const report={started:new Date().toISOString(),archiveSha256:packageInfo.sha256,checks:[],errors:[]};let desktop,page,posts=0;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(route){const r=await page.request.get('http://localhost:4200/api'+route);assert.ok(r.ok(),route+' returned '+r.status());return r.json();}
async function listening(port){return new Promise(resolve=>{const socket=net.connect(port,'127.0.0.1');socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));socket.setTimeout(500,()=>{socket.destroy();resolve(false);});});}
async function portsClosed(){for(let i=0;i<80;i++){const active=await Promise.all([4200,5274,5280,17181,17182].map(listening));if(active.every(value=>!value))return;await wait(200);}throw Error('Owned services did not release their loopback ports');}
function exited(child){return new Promise((resolve,reject)=>{if(child.exitCode!==null){resolve();return;}const timer=setTimeout(()=>reject(Error('Desktop did not finish its bounded orderly exit')),16000);child.once('exit',()=>{clearTimeout(timer);resolve();});});}
async function start(){
 desktop=await _electron.launch({executablePath:packageInfo.executable,args:['--qa-data-root='+root],env,timeout:220000});page=await desktop.firstWindow();
 await desktop.evaluate(({BrowserWindow})=>{const win=BrowserWindow.getAllWindows()[0];win.webContents.setBackgroundThrottling(false);win.hide();});
 page.on('pageerror',error=>report.errors.push(error.message));page.on('request',request=>{if(request.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(request.url()))posts++;});
 await page.getByLabel('Gameplay source').waitFor({timeout:200000});await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'));
}
try{
 await portsClosed();await start();
 const library=await get('/decks'),saved=library.decks.find(deck=>deck.id===imported.deckId);
 assert.ok(saved,'Imported library deck survives native engine/application restart');assert.equal(saved.name,imported.name);
 assert.equal((await get('/xmage/match')).status,'idle');assert.equal(posts,0);report.checks.push('Saved imported deck persists; fresh engine stays idle without automatic game creation/replay');
 const started=Date.now();while(Date.now()-started<35000){assert.ok(await page.getByText('XMage ready',{exact:false}).count(),'Idle lobby remains ready beyond old SSE timeout');assert.equal((await get('/xmage/match')).status,'idle');await wait(1000);}
 report.checks.push('35-second idle-lobby regression: no false stream error and no game POSTs');
 console.log(JSON.stringify({type:'lifecycle-progress',stage:'idle-and-persistence'}));
 const noAuth=await fetch('http://localhost:4200/api/xmage/capabilities');assert.equal(noAuth.status,401);
 const foreign=await page.request.get('http://localhost:4200/api/xmage/capabilities',{headers:{Origin:'http://untrusted.invalid'}});assert.equal(foreign.status(),403);
 // Undici fetch normalizes Host; send a real hostile Host header using the HTTP client.
 const badHost=await new Promise((resolve,reject)=>{const request=http.get('http://127.0.0.1:4200/api/session',{headers:{Host:'untrusted.invalid'}},response=>{response.resume();resolve(response.statusCode);});request.on('error',reject);});assert.equal(badHost,403);
 const traversal=await page.request.get('http://localhost:4200/..%5cbackend%5cMtgoNext.Host.runtimeconfig.json');assert.equal(traversal.status(),404);
 const privateAccess=await page.request.get('http://localhost:4200/app-private/access.json');assert.equal(privateAccess.status(),404);
 const nativeNoAuth=await fetch('http://127.0.0.1:5280/capabilities');assert.equal(nativeNoAuth.status,401);
 if(multiFormat){
  for(const route of ['/api/cards/status','/api/decks/'+imported.deckId+'/export'])assert.equal((await fetch('http://localhost:4200'+route)).status,401);
  assert.equal((await fetch('http://localhost:4200/api/cards/search',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,401);
  assert.equal((await page.request.post('http://localhost:4200/api/cards/search',{headers:{Origin:'http://untrusted.invalid'},data:{}})).status(),403);
 }
 report.checks.push('Unauthenticated capability reads, foreign Origin/Host, static traversal and private bootstrap URLs rejected');
 const credential=JSON.parse(fs.readFileSync(path.join(root,'xmage-private','credentials.json'),'utf8'));
 for(const route of ['miss-next-decision','decision-fault']){const response=await fetch('http://127.0.0.1:5280/test/'+route,{method:'POST',headers:{Authorization:'Bearer '+credential.token,'Content-Type':'application/json'},body:'{}'});assert.equal(response.status,404,'Fault controls are absent in packaged Player Mode');}
 const diagnostics=await get('/xmage/diagnostics');assert.equal(diagnostics.bridge.decisionTracing,false);report.checks.push('Native test controls return 404 even with owned backend authorization; tracing disabled');
 await page.evaluate(()=>{window.open('http://localhost:4200/');});await wait(100);assert.equal(await desktop.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().length),1);
 const offOrigin=await page.evaluate(async()=>{try{await fetch('http://127.0.0.1:9/');return 'allowed';}catch{return 'blocked';}});assert.equal(offOrigin,'blocked');
 report.checks.push('New windows and off-origin renderer requests blocked');
 const staleCookie=(await page.context().cookies('http://localhost:4200/api/')).find(cookie=>cookie.name==='mtgonext.local');assert.ok(staleCookie);
 // Revoke through a separate native HTTP client so Set-Cookie deletion does not alter the renderer jar.
 const logout=await fetch('http://localhost:4200/api/auth/logout',{method:'POST',headers:{Origin:'http://localhost:4200','Content-Type':'application/json',Cookie:'mtgonext.local='+staleCookie.value},body:'{}'});assert.equal(logout.status,204);
 // Authenticated lobby polling reports the revoked session; a first click can already repair it.
 await page.getByText('Authentication expired.',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Synchronize',exact:true}).click({noWaitAfter:true});await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'));
 assert.equal(await page.evaluate(()=>location.hash),'');
 const cookies=await page.context().cookies('http://localhost:4200/api/');const paired=cookies.find(cookie=>cookie.name==='mtgonext.local');
 assert.ok(paired?.httpOnly);assert.equal(paired.sameSite,'Strict');assert.ok(!(await page.evaluate(()=>document.cookie)).includes('mtgonext.local'));
 assert.equal(posts,0);report.checks.push('Expired pairing repaired through the actual Synchronize button and narrow desktop IPC with zero gameplay replay');
 assert.deepEqual(report.errors,[]);report.screenshots='Gameplay screenshots recorded separately; hidden lifecycle window is not captured';
 const closed=exited(desktop.process());await desktop.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close());await closed;await portsClosed();desktop=null;
 assert.equal(fs.existsSync(path.join(root,'xmage-private','credentials.json')),false,'Owned bridge credential removed on normal close');report.checks.push('Normal window close releases all five fixed ports and removes its own native credential');
 await start();assert.ok((await get('/decks')).decks.some(deck=>deck.id===imported.deckId));assert.equal((await get('/xmage/match')).status,'idle');assert.equal(posts,0);
 await desktop.evaluate(({app})=>{setTimeout(()=>app.exit(0),50);});await portsClosed();desktop=null;
 report.checks.push('A second cold launch preserves the library; forced GUI exit still cleans owned children through parent monitoring');report.passed=true;
 console.log(JSON.stringify({type:'PASS',checks:report.checks.length,gameplayPosts:posts}));
}catch(error){report.passed=false;report.error=error.message;report.failureLocation=error.stack;report.desktopExitCode=desktop?.process()?.exitCode;console.error(error.stack);if(page&&!page.isClosed())report.finalUrl=page.url();process.exitCode=1;}
finally{
 if(desktop)try{await desktop.evaluate(({app})=>app.exit(0));}catch{}
 await portsClosed().catch(error=>report.errors.push(error.message));report.finished=new Date().toISOString();
 const result=path.join(root,'lifecycle-'+report.started.replaceAll(/[:.]/g,'-')+'.json');
 fs.writeFileSync(result,JSON.stringify(report,null,2)+'\n');fs.writeFileSync(multiFormat?'.local/multiformat-lifecycle-current.json':'.local/desktop-lifecycle-current.json',JSON.stringify({root,result,passed:report.passed},null,2)+'\n');
}
