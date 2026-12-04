import assert from 'node:assert/strict';
import {pairPage,closeBrowser} from '../../scripts/local-client.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
import {execFileSync} from 'node:child_process';
export class EngineRun {
 async start(name){
  this.name=name;this.snapshots=[];this.commands=[];this.errors=[];this.api='http://127.0.0.1:5274/api/xmage';
  await this.ready();
  this.browser=await chromium.launch({channel:'chrome',headless:true});this.page=await this.browser.newPage({viewport:{width:1600,height:1050}});
  if(process.env.MTGONEXT_BROWSER_TRACE==='1')await this.page.addInitScript(()=>{if(location.origin==='http://localhost:4200')localStorage.setItem('mtgo-decision-trace','1');});
  this.gameplayPosts=0;this.page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/xmage/commands'))this.gameplayPosts++;});
  this.page.on('pageerror',e=>this.errors.push(e.message));await pairPage(this.page);
  await this.page.locator('nav button').filter({hasText:'Match'}).click();await this.page.getByLabel('Gameplay source').selectOption('xmage');
  await this.page.evaluate(()=>{
   const p=window.__m24={frames:[],inputs:[],heap:[],active:true};let last=performance.now();
   function frame(t){if(!p.active)return;p.frames.push(t-last);if(p.frames.length>5000)p.frames.shift();last=t;requestAnimationFrame(frame);}requestAnimationFrame(frame);
   document.addEventListener('pointerdown',e=>{if(e.isTrusted){const t=performance.now();requestAnimationFrame(()=>p.inputs.push(performance.now()-t));}});
   const timer=setInterval(()=>{if(!p.active){clearInterval(timer);return;}if(performance.memory)p.heap.push(performance.memory.usedJSHeapSize);},200);
  });
  return this.ready();
 }
 async ready(after=-1){
  for(let i=0;i<350;i++){
   const r=await fetch(this.api+'/state');if(r.status===503){await new Promise(r=>setTimeout(r,80));continue;}assert.equal(r.status,200);const s=await r.json();this.latest=s;
   if(['unsupported','failed','disconnected','completed'].includes(s.engine?.decision?.status))throw Error(s.scenario);
   assert.ok(s.cards.filter(c=>c.zone==='hand').every(c=>c.owner===s.engine.playerId),'No opponent hand identities');
   if(s.sequence>after&&s.actions.length&&s.engine.decision?.status==='open'){this.snapshots.push(s);return s;}
   await new Promise(r=>setTimeout(r,80));
  }throw Error('No authoritative open decision: '+this.latest?.scenario);
 }
 async send(s,a,choices=[]){
  assert.ok(a,'No offered action for '+s.scenario);const p=this.page;
  await p.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=n,s.sequence);
  const permanentIds=new Set(s.cards.filter(c=>c.zone==='battlefield').map(c=>c.id));
  if(s.combat?.some(g=>g.blockers.length===2)){
   await p.waitForFunction(()=>document.querySelectorAll('.relation-overlay path.combat').length>=2);this.combatLinesChecked=true;
  }
  if(s.engine.decision.category==='target'&&s.engine.decision.selectedObjects?.some(id=>permanentIds.has(id))){
   await p.waitForFunction(()=>document.querySelectorAll('.game-card.selected-target').length>0&&document.querySelectorAll('.relation-overlay path.selected').length>0);this.selectedLinesChecked=true;
  }
  if(s.stack.some(item=>item.targets?.some(id=>permanentIds.has(id)))){
   await p.waitForFunction(()=>document.querySelectorAll('.relation-overlay path.target').length>0);this.stackLinesChecked=true;
  }
  if(!this.uiChecks&&s.cards.some(c=>c.visible&&c.types?.includes('CREATURE')&&c.rules?.length))await this.checkUI(s);
  if(a.id==='amount'&&this.name==='m24-combo'&&!this.recoveryChecked){
   execFileSync(process.execPath,['spikes/xmage/recovery-browser.mjs'],{env:{...process.env,XMAGE_RECOVERY_EVIDENCE:'m24'},stdio:'inherit',timeout:45000});this.recoveryChecked=true;
  }
  if(a.id==='amount'){
   for(let i=0;i<choices.length;i++)await p.getByLabel('Amount '+(i+1),{exact:true}).fill(choices[i]);
   await this.checkpoint('amount-'+this.commands.length);
  }
  const response=p.waitForResponse(r=>r.url().endsWith('/api/xmage/commands')&&r.request().method()==='POST');
  response.catch(()=>{});
  await p.waitForFunction(()=>document.querySelector('.decision-controls')?.getAttribute('aria-busy')==='false');
  const cardControl=a.id.startsWith('uuid:')?p.locator('button[data-card-action="'+a.id.substring(5)+'"]'):null;
  const useCard=cardControl&&await cardControl.count()===1;
  if(useCard)await cardControl.click();else await p.locator('button[data-action-id="'+a.id+'"]').click();
  const r=await response,command=r.request().postDataJSON(),receipt=await r.json();
  assert.equal(receipt.accepted,true,receipt.error);assert.equal(command.engine.playerId,s.engine.playerId);assert.equal(receipt.snapshot.engine.submission.engineAcceptance,'unconfirmed');
  this.commands.push({turn:s.turn,phase:s.phase,prompt:s.scenario,category:s.engine.decision.category,response:a.label,source:useCard?'card':'decision',choices,command});
  console.log(s.turn,s.phase,s.engine.decision.category,a.label,choices.join(','));
  if(!this.duplicateChecked){
   const repeated=await(await fetch(this.api+'/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)})).json();assert.deepEqual(repeated,receipt);this.duplicateChecked=true;
  }
  return this.ready(receipt.snapshot.sequence);
 }
 async checkpoint(label){mkdirSync('.local/xmage-evidence',{recursive:true});await this.page.screenshot({path:'.local/xmage-evidence/'+this.name+'-'+label+'.png',fullPage:true});}
 async checkUI(s){
  const p=this.page,card=s.cards.find(c=>c.visible&&c.types?.includes('CREATURE')&&c.rules?.length&&['hand','battlefield'].includes(c.zone));
  if(!card)return;const posts=this.gameplayPosts,button=p.locator('.game-card[data-object-id="'+card.id+'"]').getByRole('button',{name:'Inspect '+card.name,exact:true});
  await button.hover();const inspector=p.getByLabel('Card inspection',{exact:true});await inspector.waitFor();assert.ok((await inspector.textContent()).includes(card.rules[0]));
  const pinned=()=>p.waitForFunction(id=>document.querySelector('.game-card[data-object-id="'+id+'"] .inspect-trigger')?.getAttribute('aria-pressed')==='true',card.id);
  await button.click();await pinned();await p.mouse.move(1200,20);assert.equal(await inspector.count(),1);
  await this.checkpoint('inspection');await p.keyboard.press('Escape');await inspector.waitFor({state:'detached'});
  await button.focus();await p.keyboard.press('Enter');await pinned();await p.keyboard.press('Escape');await button.evaluate(el=>el.blur());
  await p.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await button.evaluate(el=>getComputedStyle(el.closest('.game-card')).animationName),'none');
  await p.setViewportSize({width:390,height:844});await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile layout does not overflow the viewport');
  await this.checkpoint('mobile');await p.setViewportSize({width:1600,height:1050});await p.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(this.gameplayPosts,posts,'Inspect, pin, keyboard, resize and motion preference do not submit commands');
  this.uiChecks={hover:true,pin:true,keyboard:true,reducedMotion:true,mobileWidth:390,noGameplayPosts:true};
 }
 async finish(result,error){
  const finalError=error??(this.errors.length?new Error('Uncaught browser errors: '+this.errors.join('; ')):null);
  try{
   if(this.page){this.performance=await this.page.evaluate(()=>{if(window.__m24)window.__m24.active=false;return window.__m24;});await this.checkpoint(finalError?'failure':'final');}
   mkdirSync('.local/xmage-evidence',{recursive:true});writeFileSync('.local/xmage-evidence/'+this.name+'.json',JSON.stringify({verifiedAt:new Date().toISOString(),passed:!finalError,error:finalError?.message,browser:true,pageErrors:this.errors,uiChecks:this.uiChecks,relationshipChecks:{combat:!!this.combatLinesChecked,selected:!!this.selectedLinesChecked,stack:!!this.stackLinesChecked},recoveryChecked:this.recoveryChecked??false,result,commands:this.commands,snapshots:this.snapshots,final:this.latest,performance:this.performance},null,2));
  }finally{if(this.browser)await closeBrowser(this.browser);}
  if(!error&&finalError)throw finalError;
 }
}
