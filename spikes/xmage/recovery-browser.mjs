import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();const errors=[],posts=[];let interrupted=false;
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&!r.url().endsWith('/api/auth/pair'))posts.push(r.url());});
 await page.route('**/api/xmage/events',route=>{interrupted=true;return route.abort('connectionreset');});
 await pairPage(page);
 await page.locator('nav button').filter({hasText:'Match'}).click();
 const before=await(await page.request.get('http://localhost:4200/api/xmage/state')).json();
 await page.getByLabel('Gameplay source').selectOption('xmage');
 await page.getByText('State stream interrupted. Controls are paused',{exact:false}).waitFor();assert.ok(interrupted);
 assert.match(await page.locator('header .connection').innerText(),/Synchronization required/);
 assert.equal(await page.locator('button[data-action-id]:not(:disabled)').count(),0);
 await page.unroute('**/api/xmage/events');
 await page.getByText('XMage connected',{exact:false}).waitFor({timeout:20000});
 if(before.engine.decision?.category==='amount'){
  await page.getByLabel('Amount 1',{exact:true}).waitFor();
  assert.equal(await page.locator('button[data-action-id="amount"]').isDisabled(),true,'An empty amount stays disabled after reconnect');
 }else await page.locator('button[data-action-id]:not(:disabled)').first().waitFor();
 await page.getByRole('button',{name:'Full snapshot',exact:false}).click();
 const after=await(await page.request.get('http://localhost:4200/api/xmage/state')).json();
 assert.equal(after.gameId,before.gameId);assert.equal(after.engine.sessionId,before.engine.sessionId);assert.equal(after.engine.decision.id,before.engine.decision.id);
 assert.deepEqual(after.cards,before.cards);assert.deepEqual(posts,[],'Stream recovery and synchronize do not replay any command');assert.deepEqual(errors,[]);
 const evidenceName=['m23','m24'].includes(process.env.XMAGE_RECOVERY_EVIDENCE)?process.env.XMAGE_RECOVERY_EVIDENCE:'m21';
 mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/'+evidenceName+'-recovery.json',JSON.stringify({verifiedAt:new Date().toISOString(),browser:browser.version(),sessionId:after.engine.sessionId,category:after.engine.decision.category,interrupted,recovered:true,decisionPreserved:true,postRequests:posts.length,pageErrors:errors},null,2));
 console.log('PASS Chrome: interrupted SSE disables actions, reconnect and full snapshot recover the same decision without command replay.');
}finally{await closeBrowser(browser);}
