// Owned default-profile upgrade validation; never edits or replaces the saved library.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {_electron} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const pkg=JSON.parse(fs.readFileSync('.local/multiformat-package.json','utf8').replace(/^\uFEFF/,'')),preserved=JSON.parse(fs.readFileSync('.local/library-preservation-current.json','utf8')),baseline=JSON.parse(fs.readFileSync(preserved.baseline));
const env={...process.env};for(const key of Object.keys(env))if(/^(PATH|JAVA_HOME|JDK_HOME|DOTNET_ROOT.*|NODE_OPTIONS|ELECTRON_RUN_AS_NODE|MTGONEXT_.*)$/i.test(key))delete env[key];env.Path=path.join(process.env.SystemRoot,'System32')+';'+process.env.SystemRoot;
const report={started:new Date().toISOString(),archiveSha256:pkg.sha256,checks:[],errors:[]};let app,page,gameplayPosts=0;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(route){const r=await page.request.get('http://localhost:4200/api'+route);assert.ok(r.ok(),route);return r.json();}
try{
 app=await _electron.launch({executablePath:pkg.executable,env,timeout:220000});page=await app.firstWindow();page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&/\/api\/xmage\/(commands|match|sideboard)$/.test(r.url()))gameplayPosts++;});
 await page.getByLabel('Gameplay source').waitFor({timeout:200000});await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'),{},{timeout:180000});
 report.preferencesBefore=await page.evaluate(()=>Object.fromEntries(['mtgo-theme','mtgo-scale','mtgo-visual-v1'].map(k=>[k,localStorage.getItem(k)])));
 const actual=(await get('/decks')).decks.sort((a,b)=>a.id.localeCompare(b.id)),expected=baseline.rows.map(row=>JSON.parse(row.data)).sort((a,b)=>a.id.localeCompare(b.id));const normalized=values=>values.map(d=>({...d,entries:d.entries.map(e=>({...e,role:e.role??null}))}));assert.deepEqual(normalized(actual),normalized(expected));report.decksPreserved=actual.length;
 assert.equal((await get('/xmage/match')).status,'idle');assert.ok((await get('/cards/status')).cards>=94360);report.checks.push('Existing three saved decks retain exact IDs, revisions and content after full native catalog import');
 await page.locator('nav button').filter({hasText:'Collection'}).click();await page.getByLabel('Search engine cards').fill('Fact or Fiction');await page.getByLabel('Search engine cards').press('Enter');await page.getByRole('button',{name:'Inspect Fact or Fiction',exact:true}).click();await page.getByLabel('Library card inspection').getByText('Fact or Fiction',{exact:true}).waitFor();
 await page.getByLabel('Show all printings',{exact:true}).check();await page.waitForFunction(()=>document.querySelectorAll('[data-catalog-id]').length>1);report.checks.push('Actual upgraded desktop browses native cards and multiple exact printings without modifying a saved deck');
 await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('mock');await page.locator('.match-meta').waitFor();const mock=await get('/state');assert.ok(!mock.engine);assert.ok(mock.actions.length);
 const reply=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/commands'));await page.locator('button[data-action-id="'+mock.actions[0].id+'"]').click();assert.equal((await(await reply).json()).accepted,true);report.checks.push('Preserved mock replay works through the actual portable UI');
 await page.locator('.table-diagnostics > summary').click();await page.getByLabel('Gameplay source').selectOption('xmage');await page.waitForFunction(()=>document.body.textContent.includes('XMage ready'));assert.equal(gameplayPosts,0);
 report.preferencesAfter=await page.evaluate(()=>Object.fromEntries(['mtgo-theme','mtgo-scale','mtgo-visual-v1'].map(k=>[k,localStorage.getItem(k)])));assert.deepEqual(report.preferencesAfter,report.preferencesBefore);report.checks.push('Existing menu, scale and additive table preferences remain unchanged during the ordinary-profile upgrade check');
 assert.deepEqual(report.errors,[]);report.gameplayPosts=gameplayPosts;report.passed=true;console.log(JSON.stringify({type:'PASS',checks:report.checks.length,decksPreserved:report.decksPreserved}));
}catch(e){report.passed=false;report.error=e.message;console.error(e.stack);process.exitCode=1;}
finally{
 if(app)try{await app.evaluate(({app})=>{setTimeout(()=>app.quit(),50);});await wait(4000);}catch{}
 const {DatabaseSync}=await import('node:sqlite');const db=new DatabaseSync(preserved.source,{readOnly:true});try{assert.deepEqual(db.prepare('select * from inventory order by card_id').all().map(row=>({...row})),baseline.inventory);report.inventoryRowsPreserved=baseline.inventory.length;assert.deepEqual(db.prepare('select id,revision,data from decks order by id').all().map(row=>({...row})),baseline.rows);report.rawDeckRecordsPreserved=baseline.rows.length;}catch(e){report.passed=false;report.error=e.message;process.exitCode=1;}finally{db.close();}
 report.finished=new Date().toISOString();const result=path.join(preserved.root,'upgrade-result.json');fs.writeFileSync(result,JSON.stringify(report,null,2)+'\n');fs.writeFileSync('.local/multiformat-upgrade-current.json',JSON.stringify({passed:report.passed,result},null,2)+'\n');
}
