// External two-human desktop QA. Uses each player's visible controls; never packaged.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const pkg=JSON.parse(fs.readFileSync('.local/m34-package.json','utf8')),root=path.resolve('.local/m34-player-qa',new Date().toISOString().replaceAll(/[:.]/g,'-'));fs.mkdirSync(root,{recursive:true});
const env={...process.env};for(const k of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(k))delete env[k];env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const commanderFour=process.argv.includes('--commander-four'),humanCount=commanderFour?4:2,format=commanderFour?'Commander':'Modern';
const redNames=['Goblin Guide','Monastery Swiftspear','Eidolon of the Great Revel','Lightning Bolt','Lava Spike','Rift Bolt','Skewer the Critics','Searing Blaze','Fireball'];
const lists=['24 Mountain\n'+redNames.map(n=>'4 '+n).join('\n')+'\nSideboard\n15 Mountain','24 Island\n'+['Merfolk of the Pearl Trident','Coral Merfolk','Phantom Warrior','Aether Adept','Air Elemental','Counterspell','Negate','Unsummon','Cancel'].map(n=>'4 '+n).join('\n')+'\nSideboard\n15 Island'];
if(commanderFour){const original=fs.readFileSync('.local/commander-qa/Krenko.txt','utf8').replaceAll('\r\n','\n');lists.splice(0,lists.length,...[null,'Goblin Guide','Raging Goblin','Sol Ring'].map(remove=>remove?original.replace('35 Mountain','36 Mountain').replace('1 '+remove+'\n',''):original));}
const report={started:new Date().toISOString(),archiveSha256:pkg.sha256,checks:[],commands:[],errors:[],screenshots:[],completeMatch:false,spellResponse:false};let service;const players=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
const recoveryMode=process.argv.includes('--recovery');report.recoveryMode=recoveryMode;const faults=recoveryMode?await import('./m34-faults.mjs'):null;
report.commanderFour=commanderFour;report.humanSessions=humanCount;
async function get(p,route){const r=await p.page.request.get(p.origin+'/api'+route);if(r.status()===404)return null;assert.equal(r.status(),200,'Read '+route);const text=await r.text();assert.ok(text.length,'Empty JSON response from '+route);return JSON.parse(text);}
async function shot(p,name){const f=path.join(root,name+'.png');await p.page.screenshot({path:f,fullPage:true});report.screenshots.push(f);}
async function postButton(p,name,route){const receipt=p.page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===route);await p.page.getByRole('button',{name,exact:true}).click();const response=await receipt,data=await response.json();assert.equal(response.status(),200,JSON.stringify(data));assert.notEqual(data.accepted,false,data.error);return data;}
async function launchPlayer(index,previous){const app=await _electron.launch({executablePath:path.join(pkg.directory,'MTGO Next Multiplayer.exe'),args:['--qa-data-root='+path.join(root,'player-'+index)],env,timeout:220000});const page=await app.firstWindow();page.on('pageerror',e=>report.errors.push(e.message));await page.getByRole('heading',{name:'Your table. Real opponents.',exact:true}).waitFor({timeout:180000});const p=previous??{index,posts:0,attempted:new Set(),attacked:new Set()};Object.assign(p,{app,page,origin:new URL(page.url()).origin});page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/xmage/commands')p.posts++;});if(!previous)players.push(p);return p;}
const context={root,pkg,report,players,get,shot,postButton,reopen:p=>launchPlayer(p.index,p)};
async function launchShared(){service=await _electron.launch({executablePath:path.join(pkg.directory,'MTGO Next Server.exe'),args:['--qa-data-root='+path.join(root,'service')],env,timeout:240000});const host=await service.firstWindow();await host.getByText('Private TLS service ready',{exact:true}).waitFor({timeout:220000});return host;}
context.startService=launchShared;context.stopService=async()=>service.evaluate(({app})=>app.exit(0));context.serviceWindow=()=>service.firstWindow();
async function send(p,s,a,amounts=[]){
 assert.ok(a,'No native offered response: '+s.scenario);await p.app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.webContents.setBackgroundThrottling(false);w.showInactive();});
 await p.page.waitForFunction(([id,d])=>document.querySelector('.match-meta')?.getAttribute('data-game-id')===id&&document.querySelector('.decision-controls')?.getAttribute('data-decision-id')===d&&document.querySelector('.decision-controls')?.getAttribute('aria-busy')==='false',[s.gameId,s.engine.decision.id]);
 for(let i=0;i<amounts.length;i++)await p.page.getByLabel('Amount '+(i+1),{exact:true}).fill(String(amounts[i]));
 const route='/api/xmage/commands';const receipt=p.page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===route);
 await p.page.locator('button[data-action-id="'+a.id+'"]').click();const response=await receipt,r=await response.json();assert.equal(r.accepted,true,r.error);report.commands.push({player:p.index,game:s.engine.match?.gameNumber,turn:s.turn,category:s.engine.decision.category,nativeMethod:s.engine.decision.nativeMethod,action:a.label,stack:s.stack.map(x=>x.label)});
 if(p.index===1&&['Play / activate Counterspell','Play / activate Negate','Play / activate Cancel'].includes(a.label)&&s.stack.some(x=>redNames.includes(x.label)))report.spellResponse=true;
 if(report.commands.length%50===0){fs.writeFileSync(path.join(root,'progress.json'),JSON.stringify({commands:report.commands.length,player:p.index,turn:s.turn,game:s.engine.match?.gameNumber}));console.log(JSON.stringify({type:'progress',commands:report.commands.length,player:p.index,turn:s.turn,category:s.engine.decision.category}));}
}
function choose(p,s){const d=s.engine.decision,me=s.engine.playerId,enemy=s.players.find(x=>x.id!==me&&!x.eliminated),pass=s.actions.find(a=>a.id==='boolean:false'),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me),hand=s.cards.filter(c=>c.zone==='hand'&&offered(c));let a,amounts=[];
 if(d.category==='sideboard')a=s.actions.find(a=>a.id==='sideboard');
 else if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
 else if(s.scenario.startsWith('GAME_ASK: Mulligan')){if(commanderFour&&p.index===0&&!p.mulliganTaken){a=s.actions.find(a=>a.id==='boolean:true');p.mulliganTaken=true;report.explicitMulligan=true;}else a=pass;}
 else if(d.category==='priority'){
  const available=hand.filter(c=>!p.attempted.has(s.gameId+':'+s.turn+':'+s.phase+':'+c.id));const counter=p.index===1&&s.stack.some(x=>redNames.includes(x.label))?available.find(c=>['Counterspell','Negate','Cancel'].includes(c.name)):null;
  a=offered(counter)??offered(available.find(c=>c.types.includes('LAND')))??offered(available.find(c=>c.types.includes('CREATURE')))??offered(available.find(c=>!['Counterspell','Negate','Cancel'].includes(c.name)))??pass;if(a?.id.startsWith('uuid:'))p.attempted.add(s.gameId+':'+s.turn+':'+s.phase+':'+a.id.slice(5));
 }else if(d.category==='mana')a=s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&c.types.includes('LAND')&&offered(c)))??s.actions.find(a=>a.id==='boolean:true')??pass;
 else if(d.category==='ability')a=s.actions[0];
 else if(['choice','triggerOrder','pile'].includes(d.category))a=s.actions[0];
 else if(d.category==='target')a=(d.selectedObjects?.length??0)>0&&pass?pass:s.actions.find(a=>s.stack.some(x=>'uuid:'+x.id===a.id))??s.actions.find(a=>a.id==='uuid:'+enemy?.id)??offered(s.cards.find(c=>c.zone==='battlefield'&&c.controller===enemy?.id&&offered(c)))??s.actions.find(a=>a.id.startsWith('uuid:'))??pass;
 else if(d.category==='question')a=s.actions.find(a=>a.id==='boolean:true')??pass;
 else if(d.category==='amount'){amounts=d.amounts.map(x=>x.min);let left=Math.max(0,d.totalMin-amounts.reduce((n,x)=>n+x,0));for(let i=0;i<amounts.length;i++){const add=Math.min(left,d.amounts[i].max-amounts[i]);amounts[i]+=add;left-=add;}assert.equal(left,0);a=s.actions.find(a=>a.id==='amount');}
 else if(d.category==='attackers'){a=s.actions.find(a=>a.id.startsWith('uuid:')&&!p.attacked.has(s.gameId+':'+s.turn+':'+a.id));if(a)p.attacked.add(s.gameId+':'+s.turn+':'+a.id);a??=pass;}
 else if(d.category==='blockers')a=pass;
 else throw Error('Unsupported external QA strategy: '+d.category+' '+s.scenario);return {a,amounts};
}
async function concedeFour(original){
 report.eliminations=[];
 for(const loser of players.slice(0,3)){
  await shot(loser,'commander-player-'+loser.index);await loser.page.locator('.match-management').evaluate(e=>e.open=true);await loser.page.getByLabel('Confirm concession',{exact:true}).check();await postButton(loser,'Concede this game','/api/xmage/match');
  for(let n=0;n<150;n++){
   const views=await Promise.all(players.map(p=>get(p,'/xmage/state'))),actual=views[3];
   if(actual.players.find(x=>x.id===original[loser.index].engine.playerId)?.eliminated){report.eliminations.push({player:loser.index,native:true,explicitConcession:true});break;}
   // Native concession processing may wait for the current other human. Keep
   // driving those humans' current visible controls; never answer for the seat
   // that explicitly requested concession or infer that it has been eliminated.
   for(const p of players.filter(p=>p.index>loser.index)){const s=views[p.index];if(s?.engine?.decision?.status!=='open'||!s.actions.length)continue;const decision=choose(p,s);if(s.engine.decision.category==='priority')decision.a=s.actions.find(a=>a.id==='boolean:false')??decision.a;await send(p,s,decision.a,decision.amounts);break;}
   await wait(150);
  }
  assert.equal(report.eliminations.length,loser.index+1,'Native concession/elimination was not confirmed');
 }
 report.completionBy='Opening play followed by three explicit player UI concessions';
}
try{
 const host=await launchShared();
 if(process.argv.includes('--lobby-lifecycle'))await(await import('./m34-faults.mjs')).serviceLaunchButton(context,host);
 for(let i=0;i<humanCount;i++){
  await host.getByRole('button',{name:'Issue Player Access Code',exact:true}).click();const code=await host.getByLabel('Personal player access code '+(i+1),{exact:true}).inputValue();const p=await launchPlayer(i);await p.page.getByLabel('Multiplayer display name').fill(commanderFour?'Human Commander '+(i+1):i?'Human Blue':'Human Red');await p.page.getByLabel('Player access code').fill(code);await postButton(p,'Connect Multiplayer','/api/multiplayer/connect');await p.page.getByRole('heading',{name:'Choose your saved deck',exact:true}).waitFor({timeout:90000});
  const deckName=commanderFour?'Independent Commander '+(i+1):i?'Independent blue control':'Independent red aggro';p.identity=(await get(p,'/multiplayer')).lobby.identity;await p.page.getByRole('button',{name:'Deckbuilder',exact:true}).click();await p.page.getByText('Import a deck list',{exact:true}).click();await p.page.getByLabel('Import deck name').fill(deckName);await p.page.getByLabel('Import deck format').selectOption(format);await p.page.getByLabel('Import engine deck text').fill(lists[i]);await postButton(p,'Import engine deck','/api/decks/import');p.deck=(await get(p,'/decks')).decks.find(d=>d.name===deckName);assert.ok(p.deck);await p.page.getByRole('button',{name:'Multiplayer',exact:true}).click();await p.page.getByLabel('Multiplayer saved deck').selectOption(p.deck.id);
 }
 assert.notEqual(players[0].origin,players[1].origin);assert.notEqual(players[0].identity.playerId,players[1].identity.playerId);assert.notEqual(players[0].deck.id,players[1].deck.id);report.players=players.map(p=>({origin:p.origin,identity:p.identity,deckId:p.deck.id,deckRevision:p.deck.revision}));report.checks.push('Independent authenticated desktop profiles imported and selected distinct complete decks through the UI');
 for(const key of [p=>p.origin,p=>p.identity.playerId,p=>p.deck.id])assert.equal(new Set(players.map(key)).size,humanCount);
 report.listeners=(await import('./m34-faults.mjs')).listeners(pkg);
 await players[0].page.getByLabel('Private game format').selectOption(format);await players[0].page.getByLabel('Private game player count').selectOption({label:commanderFour?'Four humans · experimental':'Two humans'});await postButton(players[0],'Create Private Game','/api/multiplayer/create');const invite=await players[0].page.getByLabel('Private game invite',{exact:true}).inputValue();for(const p of players.slice(1)){await p.page.getByLabel('Join private game invite',{exact:true}).fill(invite);await postButton(p,'Join Private Game','/api/multiplayer/join');}
 if(process.argv.includes('--lobby-lifecycle'))await(await import('./m34-faults.mjs')).lobbyCycle(context);
 // Synchronize the visible lobby before each new gesture. A stale rejection is
 // definitive and must not be disguised as a successful ready/start operation.
 for(let i=0;i<players.length;i++){const p=players[i];await p.page.waitForFunction(([total,ready])=>{const rows=[...document.querySelectorAll('[data-network-player]')];return rows.length===total&&rows.filter(x=>x.textContent.includes('Ready')&&!x.textContent.includes('Not ready')).length===ready;},[humanCount,i]);await postButton(p,'Ready','/api/multiplayer/control');}
 await players[0].page.waitForFunction(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Start Match');return b&&!b.disabled;});
 await postButton(players[0],'Start Match','/api/multiplayer/control');for(const p of players.slice(1))await p.page.getByRole('button',{name:'Open Battlefield',exact:true}).click();report.checks.push('Private table join, independent native deck submissions and every explicit ready confirmation started one real XMage match');
 let idle=0,priorityRecovered=false,sideboardRecovered=false,conceded=false,quit=false;for(let step=0;step<2400;step++){
  const matches=await Promise.all(players.map(p=>get(p,'/xmage/match')));if(matches.every(m=>m?.status==='finished')){assert.equal(matches[0].result,matches[1].result);report.result=matches[0].result;report.gameCount=matches[0].gameNumber;report.completeMatch=true;break;}
  let acted=false;const views=await Promise.all(players.map(p=>get(p,'/xmage/state')));for(let i=0;i<players.length;i++){const p=players[i],s=views[i];if(!s)continue;assert.equal(s.players[0].id,s.engine.playerId);assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.engine.playerId));for(const other of views.filter(x=>x&&x!==s&&x.gameId===s.gameId)){assert.notEqual(s.engine.playerId,other.engine.playerId);const privateIds=new Set(other.cards.filter(c=>c.zone==='hand').map(c=>c.id));assert.ok(!s.cards.some(c=>privateIds.has(c.id)));report.sharedNativeGame=true;}
   assert.equal(s.players.length,humanCount);assert.ok(s.players.every(x=>x.human),'Every native seat must be human');if(commanderFour&&!report.commanderState)report.commanderState=s.players.map(x=>({playerId:x.id,life:x.life,designations:x.designations,publicCommanderCards:s.cards.filter(c=>c.owner===x.id&&c.zone==='command').map(c=>c.name)}));
   const d=s.engine?.decision;if(['unsupported','failed','unknown','disconnected'].includes(d?.status))throw Error('Native decision paused: '+d.nativeMethod+' '+d.status);if(d?.status!=='open'||!s.actions.length)continue;
   if(commanderFour&&s.turn>=5&&!report.eliminations){await concedeFour(views);acted=true;break;}
   if(recoveryMode&&!priorityRecovered&&d.category==='priority'){await faults.security(context);await faults.priority(context,p,s);priorityRecovered=true;acted=true;break;}
   if(recoveryMode&&priorityRecovered&&!conceded&&report.commands.length>=12){const a=players[0];await a.page.locator('.match-management').evaluate(e=>e.open=true);await a.page.getByLabel('Confirm concession',{exact:true}).check();await postButton(a,'Concede this game','/api/xmage/match');conceded=true;report.checks.push('Explicit player UI concession produced the first native game result');acted=true;break;}
   if(recoveryMode&&sideboardRecovered&&s.engine.match.gameNumber>1&&!quit){await p.page.getByRole('button',{name:'Multiplayer',exact:true}).click();await p.page.getByLabel('I intend to quit this native match').check();await postButton(p,'Quit Match','/api/multiplayer/control');quit=true;report.checks.push('Explicit lobby native match quit submitted once');acted=true;break;}
   const {a,amounts}=choose(p,s);await send(p,s,a,amounts);if(recoveryMode&&!sideboardRecovered&&d.category==='sideboard'){await faults.sideboard(context,p);sideboardRecovered=true;}acted=true;break;}
  if(!acted){if(++idle>900)throw Error('No fresh human decision arrived');await wait(100);}else{idle=0;await wait(150);}
 }
 assert.ok(report.completeMatch,'The bounded human match did not finish');if(!recoveryMode&&!commanderFour)assert.ok(report.spellResponse,'No cross-client counterspell response was demonstrated');for(const p of players){const saved=(await get(p,'/decks')).decks.find(d=>d.id===p.deck.id);assert.equal(saved.revision,p.deck.revision);await shot(p,'player-'+p.index+'-match-result');}report.checks.push(commanderFour?'Four independent human Commander sessions: private hands, opening play and native eliminations/winner after explicit concessions':recoveryMode?'Focused authenticated recovery, human sideboarding, explicit concession/quit and native result completed':'Both humans used current visible legal controls through a complete authoritative best-of-three match, with a cross-client stack response and hidden-hand isolation');if(recoveryMode)await faults.engineLoss(context);assert.deepEqual(report.errors,[]);report.passed=true;console.log(JSON.stringify({type:'PASS',games:report.gameCount,decisions:report.commands.length,spellResponse:report.spellResponse,recoveryMode,commanderFour,root}));
}catch(e){report.passed=false;report.error=e.message;console.error(e.stack);for(const p of players){report['last'+p.index]=await get(p,'/xmage/state').catch(()=>null);await shot(p,'player-'+p.index+'-failure').catch(()=>{});}process.exitCode=1;}
finally{report.finished=new Date().toISOString();fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2));fs.writeFileSync('.local/m34-player-current.json',JSON.stringify({root,result:path.join(root,'report.json'),passed:report.passed}));for(const p of players)try{await p.app.evaluate(({app})=>app.exit(0));}catch{}if(service)try{await service.evaluate(({app})=>app.exit(0));}catch{}await wait(2500);}
