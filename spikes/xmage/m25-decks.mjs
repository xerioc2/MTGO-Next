import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
const api='http://127.0.0.1:5274/api';const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{
 const page=await browser.newPage({viewport:{width:1500,height:1000}});await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
 const initial=await(await fetch(api+'/decks')).json(),saved=initial.decks.find(d=>d.name==='Modern red starter');
 const cases=[['Too few cards','20 Mountain'],['Too many copies','55 Mountain\n5 Lightning Bolt'],['Too large sideboard','60 Mountain\nSideboard\n16 Mountain']];
 for(const [name,list] of cases){
  await page.locator('.match-lifecycle > details').first().evaluate(el=>el.open=true);
  const panel=page.locator('.match-lifecycle details').filter({has:page.getByText('Save or import a library deck',{exact:true})}).last();await panel.evaluate(el=>el.open=true);
  await page.getByLabel('Library deck name',{exact:true}).fill('M25 invalid: '+name);await page.getByLabel('Deck list',{exact:true}).fill(list);
  const imported=page.waitForResponse(r=>r.url().endsWith('/api/decks/import')&&r.request().method()==='POST');await page.getByRole('button',{name:'Import as a new saved deck',exact:true}).click();assert.equal((await imported).status(),200);
  const started=page.waitForResponse(r=>r.url().endsWith('/api/xmage/match')&&r.request().method()==='POST');await page.getByRole('button',{name:'Validate deck and start match',exact:true}).click();const response=await started,command=response.request().postDataJSON(),receipt=await response.json();assert.equal(receipt.accepted,true);
  // Same request is idempotent even after native validation changes the revision; changed payload is rejected.
  const repeat=await(await fetch(api+'/xmage/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)})).json();assert.deepEqual(repeat,receipt);
  const changed=await(await fetch(api+'/xmage/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...command,opponent:'unoffered'})})).json();assert.equal(changed.accepted,false);
  let m;for(let i=0;i<150;i++){m=await(await fetch(api+'/xmage/match')).json();if(m.status==='failed')break;await page.waitForTimeout(100);}assert.equal(m.status,'failed');assert.ok(m.error);assert.equal(m.gameNumber,0);
  await page.locator('.match-lifecycle [role="alert"]').waitFor();mkdirSync('.local/xmage-evidence',{recursive:true});await page.screenshot({path:'.local/xmage-evidence/m25-invalid-'+results.length+'.png',fullPage:true});
  const current=(await(await fetch(api+'/decks')).json()).decks.find(d=>d.id===saved.id);assert.deepEqual(current,saved,'Validation and temporary sideboarding preserve original saved deck');
  results.push({name,list,nativeError:m.error,noGameStarted:true,repeatIdentical:true,changedIdPayloadRejected:true,savedDeckUnchanged:true});
 }
 const count=(await(await fetch(api+'/decks')).json()).decks.length;const unknown=await fetch(api+'/decks/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Unknown',text:'4 Absolutely Not A Magic Card'})});assert.equal(unknown.status,400);assert.equal((await(await fetch(api+'/decks')).json()).decks.length,count);
 const before=await(await fetch(api+'/xmage/match')).json();const stale=await fetch(api+'/xmage/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),protocolVersion:1,sessionId:before.sessionId,expectedRevision:before.revision,operation:'start',deckId:saved.id,deckRevision:saved.revision+100,opponent:'practice',tableId:null,gameId:null,playerId:null})});assert.equal(stale.status,409);assert.equal((await(await fetch(api+'/xmage/match')).json()).revision,before.revision);
 writeFileSync('.local/xmage-evidence/m25-decks.json',JSON.stringify({verifiedAt:new Date().toISOString(),cases:results,unknownImportRejected:true,staleSavedRevisionRejected:true,saved},null,2));console.log('PASS native mainboard/copy/sideboard rejection, immutable saved deck, unknown import, stale deck and idempotent match requests.');
}finally{await closeBrowser(browser);}
