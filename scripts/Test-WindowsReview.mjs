// File-integrity and real-browser checks for the local, server-free review package.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
import {chromium} from '../.local/xmage-browser/node_modules/playwright/index.mjs';
const root=path.resolve('Docs/Validation/WindowsReview'),file=path.join(root,'Gallery.html');
const evidence=JSON.parse(fs.readFileSync(path.join(root,'evidence.json'),'utf8'));
const result={started:new Date().toISOString(),archiveSha256:evidence.artifact.archiveSha256,
 evidenceSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'evidence.json'))).digest('hex'),
 gallerySha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),checks:[],externalRequests:[],errors:[]};
assert.ok(fs.readFileSync('Docs/WindowsVisualReview.md','utf8').includes(evidence.artifact.archiveSha256));
assert.equal(evidence.repository.applicationDelta,'');assert.deepEqual(evidence.postCaptureOpenPorts,[]);
for(const shot of evidence.screenshots){
 const bytes=fs.readFileSync(path.join(root,shot.file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),shot.sha256);assert.equal(bytes.readUInt32BE(16),shot.width);assert.equal(bytes.readUInt32BE(20),shot.height);
 if(shot.native){assert.equal(shot.native.gameId,shot.geometry.gameId);assert.equal(shot.native.decisionId,shot.geometry.decisionId);}
}
result.checks.push(`${evidence.screenshots.length} original PNG hashes/dimensions and native decision/game bindings`);
const responsive=evidence.screenshots.filter(s=>s.kind==='constructed'&&['early-battlefield','priority-1366','priority-2560'].includes(s.name));
assert.equal(new Set(responsive.map(s=>s.native.decisionId)).size,1);assert.equal(new Set(responsive.map(s=>s.native.gameId)).size,1);assert.equal(responsive.length,3);
assert.ok(evidence.preservation.exactRawDeckRecordsUnchanged&&evidence.preservation.exactInventoryUnchanged);
assert.equal(evidence.synthetic.gameplayPosts,0);assert.equal(evidence.synthetic.reduced.transition,'0s');
assert.equal(evidence.attachmentWitness.witness['native-tapped-attachments-counters'].nativeTapped,true);
assert.equal(evidence.attachmentWitness.witness.attachments.counters['+1/+1'],1);
assert.ok(evidence.commander.cleanup.acknowledged);assert.equal(evidence.commander.completeGame,false);
assert.equal(evidence.constructed.explicitConcessions,2);
result.checks.push('Same native responsive decision; preserved saved data; real counter/tap witness; honest synthetic/concession/Commander scopes');
const html=fs.readFileSync(file,'utf8');
for(const m of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 if(m[1].startsWith('#'))continue;assert.ok(!/^https?:/i.test(m[1]),'No remote gallery dependencies');assert.ok(fs.existsSync(path.resolve(root,m[1].split('#')[0])),'Existing local gallery target '+m[1]);
}
result.checks.push('All HTML image/document links exist locally; no server or external dependency');
let browser;
try{
 const candidates=[{channel:'msedge',path:path.join(process.env['ProgramFiles(x86)']??'','Microsoft/Edge/Application/msedge.exe')},{channel:'chrome',path:path.join(process.env.ProgramFiles??'','Google/Chrome/Application/chrome.exe')}];
 const installed=candidates.find(c=>fs.existsSync(c.path));
 browser=await chromium.launch({headless:true,...(installed?{channel:installed.channel}:{})});result.browser={name:installed?.channel??'chromium',version:browser.version()};
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>result.errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))result.externalRequests.push(r.url());});
 await page.goto(pathToFileURL(file).href);
 await page.locator('figure img').evaluateAll(images=>images.forEach(i=>i.loading='eager'));
 await page.locator('.pair-grid img').evaluateAll(images=>images.forEach(i=>i.loading='eager'));
 await page.waitForFunction(()=>[...document.querySelectorAll('a.preview img')].every(i=>i.complete&&i.naturalWidth>0),{},{timeout:30000});
 assert.equal(await page.locator('figure').count(),evidence.screenshots.length);
 result.checks.push('Every Windows and Cloud comparison image decodes in a real Windows browser');
 for(const name of ['constructed','commander','native','visual','all']){
  await page.locator('[data-filter='+name+']').click();
  const expected=name==='all'?evidence.screenshots.length:evidence.screenshots.filter(s=>s.kind===name||(name==='constructed'&&s.kind==='library')).length;
  assert.equal(await page.locator('figure:visible').count(),expected);
  assert.equal(await page.locator('#capture-count').innerText(),expected+' captures');
 }
 await page.locator('[data-filter=native]').click();const first=page.locator('figure:visible a.preview').first();await first.click();await page.locator('dialog[open]').waitFor();
 await page.waitForFunction(()=>document.querySelector('#full').naturalWidth===1920);await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});
 await first.focus();await page.keyboard.press('Enter');await page.locator('dialog[open]').waitFor();await page.getByRole('button',{name:'Close · Esc',exact:true}).press('Enter');
 assert.equal(await first.evaluate(e=>e===document.activeElement),true);
 result.checks.push('Capture filters, mouse preview, Enter/Escape controls and focus restoration');
 await page.locator('[data-filter=all]').click();await page.screenshot({path:path.join(root,'Review-Preview.png')});
 await page.setViewportSize({width:768,height:1024});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.externalRequests,[]);result.checks.push('Readable narrow gallery layout; no JavaScript errors or external requests');result.passed=true;
}finally{
 if(browser)await browser.close();result.finished=new Date().toISOString();fs.writeFileSync(path.join(root,'GalleryValidation.json'),JSON.stringify(result,null,2)+'\n');
}
console.log(JSON.stringify({passed:result.passed,checks:result.checks.length,images:evidence.screenshots.length,browser:result.browser}));
