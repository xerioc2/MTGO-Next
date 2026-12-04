// Read-only regression of diagnostics on the preserved real native failure.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {captureStall} from './m27-watchdog.mjs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage();let posts=0;
page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/xmage/commands'))posts++;});
try{
    await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
    const latest=await(await fetch('http://127.0.0.1:5274/api/xmage/state')).json();assert.equal(latest.engine.decision.status,'unknown');
    const result=await captureStall({root:'.local/xmage-evidence/m27-genuine-stall-inspection',traceRoot:'.local/xmage-evidence/m27-trace',page,latest,reason:'Read-only reinspection of preserved actual native priority stall'});
    assert.equal(result.classification,'native_human_wait_without_fresh_viewer_callback');assert.equal(posts,0);
    const data=JSON.parse(readFileSync(result.directory+'/classification.json','utf8'));assert.ok(data.nativeHumanWaits>0);assert.equal(data.automaticCommands,0);
    writeFileSync('.local/xmage-evidence/m27-genuine-stall-inspection.json',JSON.stringify({verifiedAt:new Date().toISOString(),passed:true,...result,gameId:latest.gameId,automaticCommands:posts,rootCause:'unresolved; engine creation versus server/SDK delivery remains unobserved'},null,2)+'\n');
    console.log('PASS read-only native wait/callback-boundary classification; no gameplay command sent.');
}finally{await closeBrowser(browser);}
