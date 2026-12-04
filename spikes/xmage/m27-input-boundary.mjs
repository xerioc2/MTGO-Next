// Isolated browser input/stream regression on an already-owned native game.
// A cancelled pointer gesture must issue no command; a new explicit activation uses fresh state.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {activateOfferedAction} from './ui-activation.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1600,height:1050}});
const api='http://127.0.0.1:5274/api/xmage',get=async()=>{const r=await fetch(api+'/state');assert.equal(r.status,200);return r.json();};
let posts=0;const errors=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/xmage/commands'))posts++;});page.on('pageerror',e=>errors.push(e.message));
try{
    await pairPage(page);await page.locator('nav button').filter({hasText:'Match'}).click();await page.getByLabel('Gameplay source').selectOption('xmage');
    const before=await get();assert.equal(before.engine.decision.status,'open');assert.equal(before.engine.decision.category,'priority');
    const pass=before.actions.find(a=>a.id==='boolean:false');assert.ok(pass);
    const button=page.locator('button[data-action-id="boolean:false"]').first();await button.waitFor();await button.scrollIntoViewIfNeeded();assert.ok(await button.isEnabled());
    const box=await button.boundingBox();assert.ok(box);await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
    // Actual browser networking drops. No native query, choice or command is synthesized.
    await page.context().setOffline(true);await page.waitForFunction(()=>document.querySelector('button[data-action-id="boolean:false"]')?.disabled===true);
    await page.mouse.up();assert.equal(posts,0,'Disabled mouse-up does not invoke a gameplay request');
    const deferred=await activateOfferedAction(page,{actionId:pass.id,session:before.engine.sessionId,game:before.gameId,decision:before.engine.decision.id,sequence:before.sequence});assert.equal(deferred.started,false);assert.equal(posts,0,'Guarded activation waits without starting a command');
    await page.context().setOffline(false);await page.getByRole('button',{name:'Full snapshot',exact:false}).click();await page.waitForFunction(()=>document.querySelector('button[data-action-id="boolean:false"]')?.disabled===false);
    const afterReconnect=await get();assert.equal(afterReconnect.gameId,before.gameId);assert.equal(afterReconnect.engine.decision.id,before.engine.decision.id);assert.equal(posts,0,'Reconnect never replays a suppressed input');
    // Fresh user activation, after proving the cancelled gesture never submitted a command.
    const response=page.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');
    const activation=await activateOfferedAction(page,{actionId:pass.id,session:before.engine.sessionId,game:before.gameId,decision:before.engine.decision.id,sequence:before.sequence});assert.ok(activation.started);
    const receipt=await(await response).json();assert.equal(receipt.accepted,true);assert.equal(posts,1);
    let next;for(let i=0;i<200;i++){next=await get();if(next.engine.decision.id!==before.engine.decision.id&&next.engine.decision.status==='open')break;await page.waitForTimeout(50);}
    assert.notEqual(next.engine.decision.id,before.engine.decision.id);assert.equal(next.gameId,before.gameId);assert.deepEqual(errors,[]);
    const result={verifiedAt:new Date().toISOString(),passed:true,gameId:before.gameId,cancelledPointerSubmitted:false,originalDecisionSurvivedReconnect:true,automaticCommandsOnReconnect:0,newExplicitActivationPosts:posts,newNativeDecision:true,pageErrors:errors,scope:'Controlled input cancellation; supports a browser-activation failure class, not proof of the original M2.6 mana cause'};
    writeFileSync('.local/xmage-evidence/m27-input-boundary.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}catch(error){writeFileSync('.local/xmage-evidence/m27-input-boundary-failure.json',JSON.stringify({at:new Date().toISOString(),error:error.message,posts,pageErrors:errors},null,2)+'\n');await page.screenshot({path:'.local/xmage-evidence/m27-input-boundary-failure.png',fullPage:true}).catch(()=>{});throw error;}finally{await closeBrowser(browser);}
