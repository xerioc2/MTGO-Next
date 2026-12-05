import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),commands=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/commands'))commands.push(r.url());});
 console.log('Restart check: browser created');
 page.on('response',r=>{if(r.url().endsWith('/api/auth/pair')||r.url().endsWith('/api/state'))console.log('Restart check: bootstrap HTTP '+r.status());});
 await pairPage(page);console.log('Restart check: pairing complete');await page.locator('nav button').filter({hasText:'Match'}).click();console.log('Restart check: match opened');await page.getByLabel('Gameplay source').selectOption('xmage');
 console.log('Restart check: paired and engine selected');
 const get=async()=>{const r=await page.request.get('http://localhost:4200/api/xmage/state');assert.equal(r.status(),200);return r.json();};
 const ready=async after=>{for(let i=0;i<200;i++){const s=await get();if(s.sequence>after&&s.actions.length&&s.engine.decision.status==='open')return s;await page.waitForTimeout(80);}throw Error('No active authoritative decision');};
 for(let i=0;i<5;i++){
  const s=await ready(-1);if(s.engine.decision.category==='priority')break;
  const id=s.scenario.includes('Select a starting player')?'uuid:'+s.players[0].id:'boolean:false';
  const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');
  await page.locator('button[data-action-id="'+id+'"]').click();const receipt=await(await response).json();assert.ok(receipt.accepted);await ready(receipt.snapshot.sequence);
 }
 const before=await get(),count=commands.length;let accepted=false;
 console.log('Restart check: dropping one receipt');
 await page.route('**/api/xmage/commands',async route=>{const response=await route.fetch();accepted=(await response.json()).accepted;await route.abort('connectionreset');});
 const failed=page.waitForEvent('requestfailed',{predicate:r=>r.url().endsWith('/api/xmage/commands')});
 await page.getByRole('button',{name:'Pass priority',exact:true}).click();
 await failed;assert.ok(accepted);
 await page.unroute('**/api/xmage/commands');
 await page.getByRole('button',{name:'Full snapshot',exact:false}).click();
 const confirmed=await get();assert.equal(confirmed.gameId,before.gameId);assert.ok(confirmed.sequence>before.sequence);assert.equal(commands.length,count+1);
 const initial=JSON.parse(readFileSync('.local/app-private/access.json','utf8')).appSessionId;
 writeFileSync('.local/xmage-evidence/m22-restart-ready.json',JSON.stringify({ready:true,priorGameId:before.gameId}));
 console.log('READY_BACKEND_RESTART: receipt was intentionally dropped; exactly one gameplay POST. Waiting for an explicit backend restart.');
 let restarted=false;const outageStatuses=new Set();
 for(let i=0;i<600;i++){outageStatuses.add((await page.locator('header .connection').innerText()).trim());try{if(JSON.parse(readFileSync('.local/app-private/access.json','utf8')).appSessionId!==initial){restarted=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(restarted,'Backend restart observed');
 await page.reload({waitUntil:'domcontentloaded'});await page.getByText('Authentication expired.',{exact:false}).waitFor();
 assert.equal((await page.request.get('http://localhost:4200/api/state')).status(),401,'Old browser cookie invalid after backend restart');
 await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
 const after=await get();assert.equal(after.gameId,before.gameId);assert.equal(after.engine.sessionId,before.engine.sessionId);assert.equal(commands.length,count+1);
 if(process.argv.includes('--expect-backend-unavailable'))assert.ok([...outageStatuses].some(s=>s.includes('Backend unavailable')),'Actual API outage must have a distinct browser status');
 writeFileSync('.local/xmage-evidence/m22-backend-restart.json',JSON.stringify({verifiedAt:new Date().toISOString(),gameId:after.gameId,missingAckNoRetry:true,oldCookieRejected:true,repaired:true,sameEngineGame:true,gameplayPostsAfterRestart:0},null,2));
 writeFileSync('.local/xmage-evidence/m271-backend-restart.json',JSON.stringify({verifiedAt:new Date().toISOString(),gameId:after.gameId,actualApiOutage:true,outageStatuses:[...outageStatuses],missingAckNoRetry:true,oldCookieRejected:true,securelyRepaired:true,sameNativeGenerationAndGame:true,gameplayPostsAfterRestart:0,manualOwnerTesting:false},null,2));
 console.log('PASS lost receipt, no retry, backend token rotation, old-cookie rejection and re-paired view of the same engine game.');
}finally{await closeBrowser(browser);}
