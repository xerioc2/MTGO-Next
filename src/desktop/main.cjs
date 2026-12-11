'use strict';
const {app,BrowserWindow,Menu,dialog,ipcMain,clipboard}=require('electron');
const {spawn}=require('node:child_process');
const http=require('node:http');const fs=require('node:fs');const fsp=require('node:fs/promises');const path=require('node:path');
if(process.argv.includes('--shared-service')||path.basename(process.execPath).toLowerCase()==='mtgo next server.exe'){require('./server-main.cjs');return;}
const multiplayer=process.argv.includes('--multiplayer')||path.basename(process.execPath).toLowerCase()==='mtgo next multiplayer.exe';
let ORIGIN='http://localhost:4200',apiPort=5274;let window,coordinator,proxy,quitting=false,ready=false,stopping=false,stopped=false;
let switchingHost=false;
const arg=name=>process.argv.find(a=>a.startsWith(name+'='))?.slice(name.length+1);
const qaRoot=arg('--qa-data-root');if(qaRoot&&!path.isAbsolute(qaRoot))throw Error('QA data directory must be absolute');
function noLinks(file){for(let current=path.resolve(file);;){try{if(fs.lstatSync(current).isSymbolicLink())throw Error('Player profile paths cannot contain links');}catch(e){if(e.code!=='ENOENT')throw e;}const parent=path.dirname(current);if(parent===current)break;current=parent;}}
function writeMetadata(file,value){noLinks(file);const temporary=path.join(path.dirname(file),'write-'+require('node:crypto').randomUUID()+'.tmp');fs.writeFileSync(temporary,JSON.stringify(value),{flag:'wx'});fs.renameSync(temporary,file);}
const validProfile=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id);
let profileId=arg('--player-profile'),profileRegistry;
if(multiplayer&&!qaRoot){
 if(profileId&&!validProfile(profileId))throw Error('Invalid player profile');
 const root=path.join(app.getPath('appData'),'MTGO Next Players');noLinks(root);fs.mkdirSync(root,{recursive:true});profileRegistry=path.join(root,'profiles.json');noLinks(profileRegistry);
 let saved;try{saved=JSON.parse(fs.readFileSync(profileRegistry,'utf8'));}catch(e){if(e.code!=='ENOENT')throw Error('Player profile registry is invalid');saved={profiles:[],last:null};}
 // Discover existing profiles too, so concurrent window launches cannot orphan libraries.
 saved.profiles=[...new Set([...(Array.isArray(saved.profiles)?saved.profiles.filter(validProfile):[]),...fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&validProfile(e.name)).map(e=>e.name)])];
 profileId=profileId??(saved.profiles.includes(saved.last)?saved.last:require('node:crypto').randomUUID());if(!saved.profiles.includes(profileId))saved.profiles.push(profileId);saved.last=profileId;writeMetadata(profileRegistry,saved);app.setPath('userData',path.join(root,profileId));
}else if(qaRoot){fs.mkdirSync(qaRoot,{recursive:true});app.setPath('userData',qaRoot);}else app.setPath('userData',path.join(app.getPath('appData'),'MTGO Next'));
const data=app.getPath('userData');fs.mkdirSync(data,{recursive:true});const assets=app.isPackaged?path.join(process.resourcesPath,'runtime'):arg('--assets');
function launchStatus(stage,message){try{fs.writeFileSync(path.join(data,'desktop-launch.json'),JSON.stringify({at:new Date().toISOString(),stage,...(message?{message}:{})})+'\n');}catch{}}
if(!app.requestSingleInstanceLock()){app.quit();return;}
app.on('second-instance',()=>{window?.show();window?.focus();});
function within(base,file){const p=path.resolve(base,file);if(p!==base&&!p.startsWith(base+path.sep))throw Error('Invalid local asset path');return p;}
async function startProxy(){
 const root=path.resolve(assets,'frontend'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
 proxy=http.createServer(async(req,res)=>{
  if(![new URL(ORIGIN).host,'127.0.0.1:'+new URL(ORIGIN).port].includes(req.headers.host)){res.writeHead(403).end();return;}
  if(req.url.startsWith('/api/')){
   const upstream=http.request({hostname:'127.0.0.1',port:apiPort,path:req.url,method:req.method,headers:{...req.headers,host:new URL(ORIGIN).host}},reply=>{res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);reply.on('error',()=>res.destroy());});
   upstream.on('error',()=>{if(res.headersSent)res.destroy();else res.writeHead(503,{'Content-Type':'application/json'}).end('{"code":"backend_unavailable","error":"The local application service is unavailable. Restart MTGO Next."}');});req.on('aborted',()=>upstream.destroy());res.on('close',()=>upstream.destroy());req.pipe(upstream);return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
  try{
   const url=new URL(req.url,ORIGIN);let file=within(root,'.'+decodeURIComponent(url.pathname));if(file===root)file=path.join(root,'index.html');
   const bytes=await fsp.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes);
  }catch{res.writeHead(404).end();}
 });let preferred=4200;
 if(multiplayer){preferred=0;try{const file=path.join(data,'multiplayer-origin.json');noLinks(file);const saved=JSON.parse(fs.readFileSync(file,'utf8'));if(!Number.isInteger(saved.port)||saved.port<1024||saved.port>65535)throw Error('Invalid profile origin');preferred=saved.port;}catch(e){if(e.code!=='ENOENT')throw e;}}
 await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(preferred,'127.0.0.1',resolve);});
 if(multiplayer){const port=proxy.address().port;ORIGIN='http://localhost:'+port;writeMetadata(path.join(data,'multiplayer-origin.json'),{port});}
}
async function apiRequest(route,body,headers={}){
 const access=JSON.parse(await fsp.readFile(path.join(data,'app-private','access.json'),'utf8'));
 return fetch('http://127.0.0.1:'+apiPort+'/api'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+access.automationToken,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(6000)});
}
async function pairAndLoad(){
 const r=await apiRequest('/auth/grant',{});if(!r.ok)throw Error('Local desktop pairing is unavailable. Restart MTGO Next.');const grant=await r.json();
 const cookies=window.webContents.session.cookies,name='mtgonext.local';
 const prior=(await cookies.get({url:ORIGIN+'/api/',name})).find(cookie=>cookie.path==='/api');
 const paired=await apiRequest('/auth/pair',{}, {Origin:ORIGIN,'X-MTGO-Pairing':grant.pairingCode,...(prior&&/^[A-Za-z0-9_-]{43}$/.test(prior.value)?{Cookie:name+'='+prior.value}:{})});
 const value=paired.headers.get('set-cookie')?.match(/^mtgonext\.local=([A-Za-z0-9_-]{43});/i)?.[1];
 if(!paired.ok||!value)throw Error('Local desktop pairing failed. Restart MTGO Next.');
 // Main owns the one-use grant and cookie bootstrap; neither appears in renderer URLs/IPC.
 await cookies.set({url:ORIGIN+'/api/',name,value,path:'/api',httpOnly:true,secure:false,sameSite:'strict'});
 await window.loadURL(ORIGIN+'/');
}
async function isPlaying(){try{const [match,event]=await Promise.all([apiRequest('/xmage/match'),apiRequest('/xmage/limited')]);if(!match.ok||!event.ok)return true;const inactive=['idle','finished','failed','terminated'];return !inactive.includes((await match.json()).status)||!inactive.includes((await event.json()).status);}catch{return true;}}
function launchRuntime(){return new Promise((resolve,reject)=>{
 const exe=path.join(assets,'supervisor','MtgoNext.Desktop.Runtime.exe');coordinator=spawn(exe,['--assets',assets,'--data',data,'--parent',String(process.pid),...(multiplayer?['--client-only','--origin',ORIGIN]:[])],{cwd:assets,windowsHide:true,stdio:['pipe','pipe','pipe']});let pending='';const timer=setTimeout(()=>reject(Error('The local game engine did not finish starting. Restart MTGO Next.')),200000);
 coordinator.stdout.on('data',buffer=>{pending+=buffer.toString('utf8');if(pending.length>65536){reject(Error('Invalid local service response'));return;}let end;while((end=pending.indexOf('\n'))>=0){const line=pending.slice(0,end);pending=pending.slice(end+1);try{const message=JSON.parse(line);if(message.type==='ready'){if(multiplayer){const endpoint=new URL(message.api);if(endpoint.protocol!=='http:'||endpoint.hostname!=='127.0.0.1'||!/^\d+$/.test(endpoint.port)||Number(endpoint.port)<1024)throw Error('Invalid owned backend endpoint');apiPort=Number(endpoint.port);}ready=true;clearTimeout(timer);resolve();}else if(message.type==='error'){clearTimeout(timer);if(!ready)reject(Error(message.message));else fatal(message.message);}}catch{reject(Error('Invalid local service response'));}}});
 coordinator.stdin.on('error',()=>{});coordinator.stderr.on('data',()=>{});coordinator.on('error',()=>{clearTimeout(timer);reject(Error('The bundled application runtime could not start. Extract a fresh copy of MTGO Next.'));});coordinator.on('exit',()=>{clearTimeout(timer);if(!quitting&&!switchingHost){if(!ready)reject(Error('The local game services stopped during startup.'));else fatal('The local game services stopped. No game action was automatically replayed.');}});
 });}
function fatal(message){if(quitting)return;launchStatus('failed',message);dialog.showErrorBox('MTGO Next',message);app.quit();}
app.whenReady().then(async()=>{
 try{
  if(!assets||!path.isAbsolute(assets))throw Error('Bundled application files are unavailable. Extract a fresh copy of MTGO Next.');
  window=new BrowserWindow({title:'MTGO Next',width:1500,height:1000,minWidth:980,minHeight:700,backgroundColor:'#101613',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,devTools:false}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-attach-webview',e=>e.preventDefault());
  window.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith(ORIGIN+'/'))event.preventDefault();});
  window.webContents.session.setPermissionRequestHandler((_,__,callback)=>callback(false));window.webContents.session.setPermissionCheckHandler(()=>false);
  window.webContents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(details,callback)=>callback({cancel:!details.url.startsWith(ORIGIN+'/')}));
  await window.loadFile(path.join(__dirname,'startup.html'));
  ipcMain.handle('desktop:reconnect',async event=>{if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||!event.senderFrame.url.startsWith(ORIGIN+'/'))throw Error('Invalid desktop sender');await pairAndLoad();});
  ipcMain.handle('desktop:fullscreen',event=>{if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||!event.senderFrame.url.startsWith(ORIGIN+'/'))throw Error('Invalid desktop sender');window.setFullScreen(!window.isFullScreen());});
  function newPlayer(id){const args=['--multiplayer','--player-profile='+id,...(qaRoot?['--qa-data-root='+path.join(path.dirname(qaRoot),'player-'+id)]:[])];const child=spawn(process.execPath,args,{detached:true,windowsHide:false,stdio:'ignore'});child.unref();}
  ipcMain.handle('desktop:multiplayer-window',event=>{if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||!event.senderFrame.url.startsWith(ORIGIN+'/'))throw Error('Invalid desktop sender');newPlayer(require('node:crypto').randomUUID());});
  const ownedSender=event=>{if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||!event.senderFrame.url.startsWith(ORIGIN+'/'))throw Error('Invalid desktop sender');};
  ipcMain.handle('desktop:cache-refresh',event=>{ownedSender(event);return require('./cache-notice.cjs').readCacheNotice(data);});
  const broadcasts=new Map();
  ipcMain.handle('desktop:broadcast-window',async(event,eventId,pairId)=>{
   ownedSender(event);if(typeof eventId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(eventId))throw Error('Invalid event identity');
   if(pairId!==undefined&&(typeof pairId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(pairId)))throw Error('Invalid pairing identity');
   const destination=ORIGIN+'/#broadcast='+eventId+(pairId?'&pair='+pairId:'');
   const existing=broadcasts.get(eventId);if(existing&&!existing.isDestroyed()){if(pairId)await existing.loadURL(destination);existing.show();existing.focus();return;}
   const granted=await apiRequest('/auth/broadcast',{competitionId:eventId});if(!granted.ok)throw Error('Sign in with an explicitly authorized tournament broadcaster account. Organizer access grants no private view.');const grant=await granted.json();
   if(!/^[A-Za-z0-9_-]{43}$/.test(grant.cookie))throw Error('Invalid read-only window capability');
   const capture=new BrowserWindow({title:'MTGO Next · Broadcast',width:1700,height:1040,minWidth:1100,minHeight:760,backgroundColor:'#09191e',autoHideMenuBar:true,webPreferences:{partition:'broadcast-'+require('node:crypto').randomUUID(),backgroundThrottling:false,contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,devTools:false}});
   broadcasts.set(eventId,capture);capture.setMenu(null);capture.webContents.setWindowOpenHandler(()=>({action:'deny'}));capture.webContents.on('will-attach-webview',e=>e.preventDefault());capture.webContents.on('will-navigate',(e,url)=>{const base=ORIGIN+'/#broadcast='+eventId;if(url!==base&&(!url.startsWith(base)||!/^&pair=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(url.slice(base.length))))e.preventDefault();});capture.webContents.session.setPermissionRequestHandler((_,__,callback)=>callback(false));capture.webContents.session.setPermissionCheckHandler(()=>false);
   const root='/api/competitions/'+eventId+'/broadcast/';
   capture.webContents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(details,callback)=>{let allowed=false;try{const url=new URL(details.url);allowed=url.origin===ORIGIN&&(url.pathname.startsWith('/api/')?(details.method==='GET'&&(url.pathname===root+'view'||url.pathname.startsWith(root+'view/'))||details.method==='POST'&&url.pathname===root+'control'):details.method==='GET');}catch{}callback({cancel:!allowed});});
   await capture.webContents.session.cookies.set({url:ORIGIN+'/api/',name:'mtgonext.local',value:grant.cookie,path:'/api',httpOnly:true,secure:false,sameSite:'strict'});
   capture.on('closed',()=>{broadcasts.delete(eventId);void apiRequest('/auth/broadcast/close',{cookie:grant.cookie}).catch(()=>{});});
   await capture.loadURL(destination);
  });
  ipcMain.handle('desktop:host',async event=>{ownedSender(event);if(switchingHost)return;if(!multiplayer&&await isPlaying()){const answer=await dialog.showMessageBox(window,{type:'warning',title:'Switch to hosting?',message:'Hosting stops this local engine and ends its active game or event. Saved decks and preferences are preserved.',buttons:['Keep playing','End local play and host'],defaultId:0,cancelId:0});if(answer.response!==1)return;}switchingHost=true;try{if(!multiplayer&&coordinator?.exitCode===null){await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('The owned local engine did not stop.')),15000);coordinator.once('exit',()=>{clearTimeout(timeout);resolve();});coordinator.stdin.end('stop\n');});stopped=true;ready=false;}const child=spawn(path.join(path.dirname(process.execPath),'MTGO Next Server.exe'),[...(qaRoot?['--qa-data-root='+path.join(path.dirname(qaRoot),'hosted-service')]:[])],{detached:true,windowsHide:false,stdio:'ignore'});child.unref();if(!multiplayer){quitting=true;app.quit();}}finally{switchingHost=false;}});
  ipcMain.handle('desktop:offline',event=>{ownedSender(event);const child=spawn(path.join(path.dirname(process.execPath),'MTGO Next.exe'),[...(qaRoot?['--qa-data-root='+path.join(path.dirname(qaRoot),'offline-player')]:[])],{detached:true,windowsHide:false,stdio:'ignore'});child.unref();});
  ipcMain.handle('desktop:copy-private-code',(event,value)=>{if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||!event.senderFrame.url.startsWith(ORIGIN+'/')||typeof value!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value))throw Error('Invalid private invitation');clipboard.writeText(value);});
  const profiles=profileRegistry?JSON.parse(fs.readFileSync(profileRegistry,'utf8')).profiles:[];
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'MTGO Next',submenu:[{label:'Reconnect',click:()=>{if(ready)pairAndLoad().catch(e=>fatal(e.message));}},{type:'separator'},{role:'quit',label:'Exit'}]},{label:'Players',submenu:[{label:'New multiplayer player',click:()=>newPlayer(require('node:crypto').randomUUID())},...profiles.map((id,index)=>({label:'Open player profile '+(index+1),click:()=>newPlayer(id)}))]},{label:'View',submenu:[{role:'togglefullscreen'},{role:'resetzoom'},{role:'zoomin'},{role:'zoomout'}]}]));
  window.on('close',event=>{if(quitting)return;event.preventDefault();void(async()=>{const active=ready&&await isPlaying();if(active){const result=await dialog.showMessageBox(window,{type:'question',buttons:['Keep playing',multiplayer?'Disconnect this player window':'Exit and end local game'],defaultId:0,cancelId:0,title:'Leave this table?',message:multiplayer?'This closes only your player window. The private service keeps the match and its native clocks running. Reopen this player profile to reconnect.':'Closing MTGO Next stops your local engine. Active games and Sealed events cannot be resumed after the engine exits.'});if(result.response===0)return;}quitting=true;app.quit();})();});
  launchStatus('starting');await startProxy();await launchRuntime();await pairAndLoad();launchStatus('ready');
 }catch(error){fatal(error.code==='EADDRINUSE'?'Another local application is using port 4200. Close the other MTGO Next session before launching.':error.message);}
});
app.on('before-quit',event=>{
 if(!quitting&&window){event.preventDefault();window.close();return;}
 if(!stopped&&coordinator&&coordinator.exitCode===null){
  event.preventDefault();if(stopping)return;stopping=true;proxy?.close();
  const finish=()=>{if(stopped)return;stopped=true;clearTimeout(deadline);app.quit();};
  const deadline=setTimeout(finish,10000);coordinator.once('exit',finish);
  if(coordinator.stdin.writable&&!coordinator.stdin.destroyed)coordinator.stdin.end('stop\n');
  return;
 }
 proxy?.close();
});
app.on('window-all-closed',()=>{quitting=true;app.quit();});
module.exports={within};
