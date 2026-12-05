// AI-only secure-pairing browser regressions. No gameplay commands are issued.
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const baseline=process.argv.includes('--baseline'),browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1600,height:1050}});
let gameplayPosts=0;const errors=[];page.on('request',r=>{if(r.method()==='POST'&&/\/api\/(xmage\/)?commands$/.test(r.url()))gameplayPosts++;});page.on('pageerror',e=>errors.push(e.message));
mkdirSync('.local/xmage-evidence',{recursive:true});
try{
    await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();
    await page.route('**/api/decks',route=>route.abort('connectionreset'));
    await page.getByLabel('Gameplay source').selectOption('xmage');
    await page.getByRole('alert').waitFor();
    const status=(await page.locator('header .connection').innerText()).trim(),error=(await page.getByRole('alert').innerText()).trim();
    if(baseline){assert.match(status,/XMage ready/);assert.match(error,/Failed to fetch/);}
    else{assert.doesNotMatch(status,/XMage ready|XMage connected/);assert.match(error,/local API|network|Backend/i);}
    assert.equal(gameplayPosts,0);assert.deepEqual(errors,[]);
    await page.screenshot({path:'.local/xmage-evidence/m271-browser-'+(baseline?'baseline':'fixed')+'.png',fullPage:true});
    const report={at:new Date().toISOString(),baseline,reproducedStaleReady:baseline,status,error,gameplayPosts,pageErrors:errors,originalScreenshotTransportCause:'Not recoverable from screenshot alone; catalog fetch failure reproduces the visible contradiction'};
    writeFileSync('.local/xmage-evidence/m271-browser-'+(baseline?'baseline':'fixed')+'.json',JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify(report,null,2));
    if(process.argv.includes('--all')){
      const cases=[{name:'failed_catalog_fetch',status,controlled:true}],origin='http://localhost:4200';
      const health=async label=>{await page.locator('header .connection').filter({hasText:label}).waitFor();assert.equal(await page.locator('button[data-action-id]:not(:disabled)').count(),0);assert.equal(await page.locator('header .connection').evaluate(el=>el.classList.contains('offline')),label!=='XMage ready','Only a healthy, fully loaded native lobby may use the ready color');return (await page.locator('header .connection').innerText()).trim();};
      const choose=mode=>page.getByLabel('Gameplay source').selectOption(mode);
      await page.unroute('**/api/decks');await page.getByRole('alert').getByRole('button',{name:'Synchronize',exact:true}).click();
      await health('XMage ready');assert.equal(await page.getByRole('alert').count(),0);cases.push({name:'read_only_bootstrap_recovered',controlled:false});
      await page.context().setOffline(true);await choose('mock');await health('Backend unavailable');assert.match(await page.getByRole('alert').innerText(),/network is offline/i);
      await page.context().setOffline(false);await page.getByRole('alert').getByRole('button',{name:'Synchronize',exact:true}).click();await health('XMage ready');cases.push({name:'browser_offline_and_reconnect',controlled:true});
      await choose('mock');await page.route('**/api/xmage/state',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({code:'engine_unavailable',error:'XMage engine unavailable. Start the local engine and synchronize.'})}));
      await choose('xmage');await health('Engine unavailable');assert.match(await page.getByRole('alert').innerText(),/engine unavailable/i);await page.unroute('**/api/xmage/state');await choose('xmage');await health('XMage ready');cases.push({name:'typed_engine_unavailable',controlled:true});
      // Revoke an actual issued cookie, then restore its stale browser value. Do not log cookie bytes.
      const cookies=await page.context().cookies(origin+'/api/state');const logout=await page.context().request.post(origin+'/api/auth/logout',{headers:{Origin:origin},data:{}});assert.equal(logout.status(),204);await page.context().addCookies(cookies);
      await choose('mock');await health('Authentication expired');const expired=await page.request.get(origin+'/api/state');assert.equal(expired.status(),401);assert.equal((await expired.json()).code,'authentication_expired');cases.push({name:'revoked_actual_browser_session',controlled:false});
      await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await choose('xmage');await health('XMage ready');cases.push({name:'secure_repair',controlled:false});
      const info=await(await page.request.get(origin+'/api/xmage/match')).json();assert.equal(info.status,'idle','Health suite requires the owned idle lobby');
      await choose('mock');await page.route('**/api/xmage/match',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...info,status:'disconnected'})}));
      await choose('xmage');await health('Session disconnected');assert.equal(await page.getByRole('button',{name:'Validate deck and start match',exact:true}).and(page.locator('button:not(:disabled)')).count(),0);await page.unroute('**/api/xmage/match');cases.push({name:'disconnected_session_projection',controlled:true,scope:'UI-only fault; no engine state fabricated as gameplay'});
      const unpaired=await browser.newContext(),unpairedPage=await unpaired.newPage();try{
        await unpairedPage.goto(origin);await unpairedPage.locator('header .connection').filter({hasText:'Browser pairing required'}).waitFor();const response=await unpairedPage.request.get(origin+'/api/state');assert.equal(response.status(),401);assert.equal((await response.json()).code,'pairing_required');assert.equal(await unpairedPage.locator('button[data-action-id]:not(:disabled)').count(),0);cases.push({name:'unpaired_browser',controlled:false});
      }finally{await unpaired.close();}
      assert.equal(gameplayPosts,0);assert.deepEqual(errors,[]);writeFileSync('.local/xmage-evidence/m271-browser-health-all.json',JSON.stringify({at:new Date().toISOString(),browser:browser.version(),passed:true,cases,gameplayPosts,pageErrors:errors,manualOwnerTesting:false},null,2)+'\n');console.log('PASS browser failed fetch, read-only retry, offline recovery, typed engine fault, actual revoked cookie, secure re-pair, disconnected projection and missing pairing; zero gameplay POSTs.');
    }
}finally{await closeBrowser(browser);}
