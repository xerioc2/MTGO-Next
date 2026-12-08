// External packaged-client observation only. Never shipped, never a rules/state source.
import assert from 'node:assert/strict';
import * as previous from './m37-observer.mjs';
const done=new Set();
export async function desktop(p){await previous.desktop(p);await instrument(p);}
async function instrument(p){await p.page.evaluate(()=>{
 if(window.__m38Presentation)return;
 const stats=window.__m38Presentation={effects:0,kinds:{},maxActive:0,inertViolations:0,animatedLiveControls:0,durations:[],rows:[],stableSamples:0,shiftedStableTargets:0,audioContexts:0,oscillators:0,voices:0,maxVoices:0};
 const original=HTMLElement.prototype.animate;
 HTMLElement.prototype.animate=function(frames,options){if(this.classList.contains('gameplay-effect'))stats.durations.push(typeof options==='number'?options:options.duration);else if(this.matches('[data-card-action],[data-action-id]'))stats.animatedLiveControls++;return original.call(this,frames,options);};
 const inspect=node=>{if(!(node instanceof HTMLElement)||!node.matches('.gameplay-effect'))return;stats.effects++;stats.kinds[node.dataset.fxKind]=(stats.kinds[node.dataset.fxKind]??0)+1;stats.maxActive=Math.max(stats.maxActive,document.querySelectorAll('.gameplay-effect').length);
  if(!node.hasAttribute('inert')||node.getAttribute('aria-hidden')!=='true'||getComputedStyle(node).pointerEvents!=='none'||node.querySelector('img,button,[data-action-id],[data-card-action],[data-object-id]'))stats.inertViolations++;
  if(stats.rows.length<250)stats.rows.push({kind:node.dataset.fxKind,text:node.textContent,sequence:document.querySelector('.match-meta')?.textContent.match(/Snapshot #(\d+)/)?.[1]});
  const control=document.querySelector('button[data-action-id]:not(:disabled),button[data-card-action]:not(:disabled)'),meta=document.querySelector('.match-meta'),sequence=meta?.textContent.match(/Snapshot #(\d+)/)?.[1],rect=control?.getBoundingClientRect();
  if(control&&rect)requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!control.isConnected||meta?.textContent.match(/Snapshot #(\d+)/)?.[1]!==sequence)return;const b=control.getBoundingClientRect();stats.stableSamples++;if(Math.abs(b.x-rect.x)>.5||Math.abs(b.y-rect.y)>.5||Math.abs(b.width-rect.width)>.5||Math.abs(b.height-rect.height)>.5)stats.shiftedStableTargets++;}));
 };
 new MutationObserver(rows=>{for(const row of rows)for(const node of row.addedNodes)inspect(node);}).observe(document.body,{childList:true});
 const Audio=window.AudioContext;
 if(Audio)window.AudioContext=new Proxy(Audio,{construct(target,args){const context=Reflect.construct(target,args);stats.audioContexts++;const create=context.createOscillator.bind(context);context.createOscillator=()=>{const node=create();stats.oscillators++;stats.voices++;stats.maxVoices=Math.max(stats.maxVoices,stats.voices);node.addEventListener('ended',()=>stats.voices--,{once:true});return node;};return context;}});
 });}
async function committed(p,s){await p.page.waitForFunction(([game,seq])=>{const node=document.querySelector('.match-meta');return node?.dataset.gameId===game&&Number(node.textContent.match(/Snapshot #(\d+)/)?.[1])>=seq;},[s.gameId,s.sequence]);}
export async function before(c,p,s,a){
 await previous.before(c,p,s,a);await instrument(p);
 if(p.index===0&&s.cards.filter(x=>x.zone==='battlefield').length>=3&&!done.has('preferences')){
  done.add('preferences');await committed(p,s);const posts=p.posts;
  const muted=await p.page.getByLabel('Toggle gameplay sound',{exact:true}).getAttribute('aria-pressed');assert.equal(muted,'false','Original sound is muted by default');
  await p.page.getByRole('button',{name:'Table settings',exact:true}).click();await p.page.getByLabel('Enable original gameplay sounds',{exact:true}).check();
  const volume=p.page.getByLabel('Gameplay sound volume',{exact:true});await volume.press('Home');for(let i=0;i<5;i++)await volume.press('ArrowRight');await p.page.getByRole('button',{name:'Preview sound',exact:true}).click();await p.page.waitForTimeout(220);
  const audio=await p.page.evaluate(()=>({contexts:window.__m38Presentation.audioContexts,oscillators:window.__m38Presentation.oscillators,volume:JSON.parse(localStorage.getItem('mtgo-visual-v1')).volume}));assert.ok(audio.contexts>=1&&audio.oscillators>=2);assert.equal(audio.volume,.25);
  await c.shot(p,'m38-original-sound-settings');await p.page.getByLabel('Playmat fit',{exact:true}).selectOption('contain');await p.page.getByLabel('Playmat dimming',{exact:true}).press('End');await p.page.getByRole('button',{name:'Return to game',exact:true}).click();await p.page.locator('.battlefield-stage').waitFor({timeout:5000});
  const playmat=await p.page.evaluate(()=>{const stage=document.querySelector('.battlefield-stage');return {fit:getComputedStyle(stage,'::before').backgroundSize,dim:getComputedStyle(stage,'::after').opacity};});assert.ok(playmat.fit.split(',').every(v=>v.trim()==='contain'));assert.equal(playmat.dim,'0.85');
  await p.page.getByRole('button',{name:'Table settings',exact:true}).click();await p.page.getByLabel('Playmat fit',{exact:true}).selectOption('repeat');await p.page.getByRole('button',{name:'Return to game',exact:true}).click();await p.page.locator('.battlefield-stage').waitFor({timeout:5000});assert.ok((await p.page.evaluate(()=>getComputedStyle(document.querySelector('.battlefield-stage'),'::before').backgroundSize)).split(',').every(v=>v.trim()==='auto'));
  await p.page.getByRole('button',{name:'Table settings',exact:true}).click();await p.page.getByLabel('Playmat fit',{exact:true}).selectOption('cover');const dim=p.page.getByLabel('Playmat dimming',{exact:true});await dim.press('Home');for(let i=0;i<25;i++)await dim.press('ArrowRight');await p.page.getByRole('button',{name:'Return to game',exact:true}).click();await p.page.locator('.battlefield-stage').waitFor({timeout:5000});(c.report.presentation??={}).playmatControls={...playmat,tile:'auto',restored:true,gameplayPosts:0};
  const inspect=p.page.locator('.hand .inspect-trigger').first();if(await inspect.count()){
   await inspect.click();await p.page.getByLabel('Expand card inspection',{exact:true}).click();await p.page.locator('.inspection-expanded').waitFor();
   const geometry=await p.page.evaluate(()=>{const a=document.querySelector('.inspection-expanded').getBoundingClientRect(),b=document.querySelector('.match-controls').getBoundingClientRect();return {inspector:{x:a.x,y:a.y,width:a.width,height:a.height},rail:{x:b.x,y:b.y,width:b.width,height:b.height},overlapsControls:a.right>b.left,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth)};});assert.equal(geometry.overlapsControls,false);assert.ok(geometry.overflow<=1);await c.shot(p,'m38-expanded-native-inspection');
   await p.page.getByLabel('Compact card inspection',{exact:true}).click();await p.page.getByLabel('Close card inspection',{exact:true}).click();(c.report.presentation??={}).inspection={...geometry,gameplayPosts:0};
  }
  await p.page.getByLabel('Toggle gameplay sound',{exact:true}).click();await p.page.waitForFunction(()=>document.querySelector('[aria-label="Toggle gameplay sound"]')?.getAttribute('aria-pressed')==='false');await p.page.waitForTimeout(200);assert.equal(await p.page.evaluate(()=>window.__m38Presentation.voices),0);await p.page.getByLabel('Toggle gameplay sound',{exact:true}).click();await p.page.waitForFunction(()=>document.querySelector('[aria-label="Toggle gameplay sound"]')?.getAttribute('aria-pressed')==='true');
  assert.equal(p.posts,posts,'Sound/inspection preferences never submit native decisions');
  (c.report.presentation??={}).sound={mutedByDefault:true,...audio,muteStopsVoices:true,gameplayPosts:0};
  await p.page.emulateMedia({reducedMotion:'reduce'});p.m38ReducedSequence=s.sequence;
 }
 if(s.engine.decision.category==='target'&&!/starting|attack|defend/i.test(s.scenario)&&!done.has('aim')){
  const id=s.engine.decision.selectableObjects.find(id=>s.players.some(x=>x.id===id)||s.cards.some(x=>x.id===id&&x.visible&&x.zone==='battlefield'));
  if(id){await committed(p,s);const node=p.page.locator('[data-object-id="'+id+'"]').first();if(await node.count()){await node.hover();await p.page.waitForTimeout(50);const paths=await p.page.locator('.relation-overlay>path.aim').count();if(paths){done.add('aim');(c.report.presentation??={}).offeredTargetTether=true;await c.shot(p,'m38-native-target-tether');}await p.page.mouse.move(5,5);}}
 }
}
export async function views(c,states){
 await previous.views(c,states);
 for(let i=0;i<c.players.length;i++){const p=c.players[i],s=states[i];if(!s)continue;
  if(p.m38ReducedSequence!=null&&s.sequence>p.m38ReducedSequence){await committed(p,s);assert.equal(await p.page.locator('.gameplay-effect').count(),0,'OS reduced motion removes decorative animation');await p.page.emulateMedia({reducedMotion:'no-preference'});p.m38ReducedSequence=null;(c.report.presentation??={}).reducedMotion=true;}
  const kind=await p.page.evaluate(()=>document.querySelector('.gameplay-effect')?.getAttribute('data-fx-kind')??null);
  if(kind&&!done.has('fx-'+kind)&&['attach','detach','life','damage','combat','move','arrive'].includes(kind)){done.add('fx-'+kind);await c.shot(p,'m38-effect-'+kind);}
 }
}
export async function finish(c){
 await previous.finish(c);const rows=[];
 for(const p of c.players){const stats=await p.page.evaluate(()=>window.__m38Presentation);assert.ok(stats);assert.equal(stats.inertViolations,0);assert.equal(stats.animatedLiveControls,0);assert.equal(stats.shiftedStableTargets,0);assert.ok(stats.maxActive<=18);assert.ok(stats.maxVoices<=4);assert.ok(stats.durations.every(ms=>ms<=1300&&ms>0));rows.push({player:p.index,...stats});}
 (c.report.presentation??={}).observations=rows;assert.ok(rows.some(s=>s.effects>0),'Actual native snapshots produce decoration');assert.ok(c.report.presentation.sound&&c.report.presentation.reducedMotion,'Player-facing sound and reduced motion validated');
 if(c.report.zoneScenario){assert.ok(rows.some(s=>s.kinds.attach>0),'Actual native attachments produce attachment feedback');assert.ok(rows.some(s=>s.kinds.detach>0),'Actual native detachments produce detachment feedback');}
}
