// Uses a project-local helper and installed Chrome; never downloads a browser.
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:1050}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await pairPage(page);
 await page.locator('nav button').filter({hasText:'Match'}).click();
 await page.getByLabel('Gameplay source').selectOption('xmage');
 await page.getByText('XMage connected',{exact:false}).waitFor();
 await page.locator('.hand .game-card').first().waitFor();
 await page.locator('.battlefield .game-card').filter({hasText:'Mountain'}).first().waitFor();
 const state=await(await page.request.get('http://localhost:4200/api/xmage/state')).json();
 assert.ok(state.cards.filter(c=>c.zone==='hand').every(c=>c.owner===state.players[0].id));
 assert.ok(await page.locator('.hand .game-card').count()>0);
 assert.ok((await page.locator('.battlefield').textContent()).includes('Mountain'));
 assert.deepEqual(errors,[]);
 const before=state.sequence;
 await page.getByRole('button',{name:'Pass priority',exact:true}).click();
 // Observe the next server callback through Angular's SSE stream, not an optimistic local state change.
 await page.waitForFunction(sequence=>{const text=document.querySelector('.match-meta')?.textContent??'';const n=Number(text.match(/Snapshot #(\d+)/)?.[1]);return n>sequence+1&&document.querySelectorAll('.match-controls button:not(:disabled)').length>0},before);
 mkdirSync('.local/xmage-evidence',{recursive:true});
 await page.screenshot({path:'.local/xmage-evidence/match.png',fullPage:true});
 writeFileSync('.local/xmage-evidence/browser.json',JSON.stringify({browser:browser.version(),viewport:{width:1600,height:1050},handCards:await page.locator('.hand .game-card').count(),battlefieldCards:await page.locator('.battlefield .game-card').count(),errors},null,2));
 console.log('PASS Chrome: real hand/battlefield rendering, priority button dispatch and authoritative SSE update through Angular → .NET → Java bridge → XMage.');
}finally{await closeBrowser(browser)}
