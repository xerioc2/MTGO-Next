// Read-only agent review against a running real game. Never sends a gameplay/match command.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1600,height:1050}}),posts=[],errors=[];
page.on('request',r=>{if(r.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(r.url()))posts.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
try{
 await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
 await page.locator('.battlefield-stage').waitFor({timeout:15000});
 await page.waitForFunction(()=>document.querySelector('.match-meta')?.textContent?.includes('Snapshot #'));
 const inspection=page.locator('button.inspect-trigger:not([disabled])').first();await inspection.click();const inspector=page.getByLabel('Card inspection',{exact:true});await inspector.waitFor();
 const text=(await inspector.textContent()).trim();assert.ok(text.length>10);mkdirSync('.local/xmage-evidence',{recursive:true});await page.screenshot({path:'.local/xmage-evidence/m26-gameplay-review.png',fullPage:true});
 await page.keyboard.press('Escape');await inspector.waitFor({state:'detached'});await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile page fits viewport');await page.screenshot({path:'.local/xmage-evidence/m26-mobile-review.png',fullPage:true});assert.deepEqual(posts,[]);assert.deepEqual(errors,[]);
 writeFileSync('.local/xmage-evidence/m26-ux-review.json',JSON.stringify({at:new Date().toISOString(),review:'agent-operated browser; human playtest not performed',inspectionText:text,escapeCloses:true,reducedMotion:true,mobileWidth:390,noHorizontalOverflow:true,gameplayPosts:0,pageErrors:errors},null,2));
 console.log('PASS read-only gameplay inspection, Escape, reduced motion and 390px layout; zero gameplay commands. Human review remains unperformed.');
}finally{await closeBrowser(browser);}
