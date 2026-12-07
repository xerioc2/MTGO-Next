// External observations of actual native views and the packaged DOM. Never a game-state source.
import assert from 'node:assert/strict';
const previous=new Map(),shots=new Set(),pendingCommand=new Map();
export const required=['combatDeath','exile','replacementExile','spellDestination','equipment','detachment','auraGraveyard','multipleAttachments','multipleEquipment','bounce','foreignAttachment','ownershipDifference','faceDownExile','revealedLibrary','multipleExileGroups'];
const visible=c=>c.visible===true,root=c=>c.nativeParentId??c.id;
export async function desktop(p){await p.app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setBounds({x:0,y:0,width:1920,height:1080});w.webContents.setBackgroundThrottling(false);});}
async function shot(c,p,name){if(shots.has(name))return;shots.add(name);await c.shot(p,name);}
async function ready(p,s){await p.page.waitForFunction(([game,n])=>{const el=document.querySelector('.match-meta');return el?.getAttribute('data-game-id')===game&&Number(el.textContent.match(/Snapshot #(\d+)/)?.[1])>=n;},[s.gameId,s.sequence]);}
export async function before(c,p,s,a){
 await ready(p,s);const coverage=c.report.visualCoverage??={};
 const selected=a.id.startsWith('uuid:')?s.cards.find(card=>card.id===a.id.slice(5)&&card.zone==='hand'&&card.visible&&card.types?.some(t=>t==='INSTANT'||t==='SORCERY')):null;
 if(selected)p.nativeSpellGesture={id:selected.id,name:selected.name,turn:s.turn,priorStack:s.stack.map(x=>x.id),stackId:null};
 if(/command zone/i.test(s.scenario)&&['question','choice'].includes(s.engine.decision.category)){pendingCommand.set(p.index,{count:s.zones.find(z=>z.owner===s.engine.playerId&&z.name==='command')?.count??0,acceptedChoice:a.label});c.report.commanderReplacementPrompts??=[];c.report.commanderReplacementPrompts.push({player:p.index,method:s.engine.decision.nativeMethod,prompt:s.scenario,response:a.label});await shot(c,p,'before-commander-replacement');}
 if(c.report.zoneScenario){for(const [pattern,name]of [[/Unsummon|Boomerang/,'before-bounce'],[/Bonesplitter|Short Sword/,'before-equipment'],[/Curiosity|Pacifism/,'before-aura'],[/Journey to Nowhere/,'before-exile'],[/Rest in Peace/,'before-replacement-exile'],[/Pyxis of Pandemonium/,'before-face-down-exile']])if(pattern.test(a.label))await shot(c,p,name);}
}
async function zone(c,p,s,owner,name,object){
 await ready(p,s);const posts=p.posts,button=p.page.locator('[data-zone-owner="'+owner+'"][data-zone="'+name+'"]');await button.click();const viewer=p.page.getByRole('region',{name:'Zone viewer',exact:true});await viewer.waitFor();
 const expected=s.cards.filter(x=>x.zone===name&&(name==='battlefield'?x.controller:x.owner)===owner&&x.visible);if(object)await viewer.locator('article[data-object-id="'+object.id+'"] .inspect-trigger').waitFor();
 if(name==='library'){const actual=await viewer.locator('article[data-object-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.objectId));assert.ok(actual.every(id=>s.cards.some(x=>x.id===id&&x.zone==='revealed'&&x.zoneId==='library:'+owner)),'Library viewer contains only explicit native top-card reveals');}
 if(name==='hand'&&owner!==s.engine.playerId)assert.equal(await viewer.locator('article[data-object-id]').count(),0,'No opponent hand identities rendered');
 await shot(c,p,'zone-'+name+(object?'-'+object.name.replaceAll(/[^a-z0-9]+/gi,'-').slice(0,35):''));await viewer.getByRole('button',{name:'Close zone viewer',exact:true}).click();assert.equal(p.posts,posts,'Presentation-only zone browsing never responds to the game');
 c.report.zoneViewerChecks??=[];c.report.zoneViewerChecks.push({player:p.index,zone:name,authorizedCards:expected.length,gameplayPosts:0});
}
export async function views(c,views){
 const r=c.report,coverage=r.visualCoverage??={},changes=r.visibleChanges??=[];
 for(let i=0;i<views.length;i++){
  const s=views[i],p=c.players[i];if(!s||!s.engine)continue;
  for(const card of s.cards.filter(x=>!x.visible)){assert.equal(card.name,null);assert.equal(card.printingId,null);assert.equal(card.nativeParentId,null);assert.equal(card.attachedTo,null);assert.ok(!card.attachments?.length);}
  const before=previous.get(i);previous.set(i,s);if(!before||before.gameId!==s.gameId)continue;
  const commandReply=pendingCommand.get(i),commandCount=s.zones.find(z=>z.owner===s.engine.playerId&&z.name==='command')?.count??0;
  if(commandReply&&commandCount>commandReply.count&&(!r.commanderReplacementOnly||i===0)){coverage.commanderReplacement=true;r.commanderZoneReturn={player:i,nativeCountBefore:commandReply.count,nativeCountAfter:commandCount,reply:commandReply.acceptedChoice,objectIds:s.cards.filter(x=>x.zone==='command'&&x.owner===s.engine.playerId).map(x=>x.id),crossZoneIdentityAssumed:false};await ready(p,s);await shot(c,p,'after-commander-replacement');pendingCommand.delete(i);}
  if(p.nativeSpellGesture){const pending=p.nativeSpellGesture,newStack=s.stack.filter(x=>!pending.priorStack.includes(x.id));if(!pending.stackId&&newStack.length===1)pending.stackId=newStack[0].id;const destination=s.cards.find(x=>x.id===pending.id&&x.visible&&x.zone==='graveyard');if(pending.stackId&&destination&&!s.stack.some(x=>x.id===pending.stackId)){coverage.spellDestination=true;r.spellProvenance={selectedNativeCardId:pending.id,observedStackId:pending.stackId,selectedCardObservedInGraveyard:true,nativeViewProvidesCrossIdLink:false,meaning:'Controlled native cast/pass sequence and final placement; UI keeps unlinked stack departure and zone arrival separate'};p.nativeSpellGesture=null;}else if(s.engine.decision?.category==='priority'&&!s.stack.length&&s.cards.some(x=>x.id===pending.id&&x.zone==='hand'))p.nativeSpellGesture=null;}
  const moved=[];for(const now of s.cards.filter(visible)){
   const same=before.cards.filter(x=>x.id===now.id),linked=before.cards.filter(x=>visible(x)&&root(x)===root(now));const old=same.length===1?same[0]:linked.length===1&&s.cards.filter(x=>visible(x)&&root(x)===root(now)).length===1?linked[0]:null;
   if(old?.visible&&old.zone!==now.zone&&old.zone!=='revealed'&&now.zone!=='revealed')moved.push({player:i,name:now.name,nativeParentId:root(now),objectId:now.id,from:old.zone,to:now.zone,owner:now.owner,turn:s.turn,phase:s.phase,oldPhase:before.phase,wasAttached:!!old.attachedTo,oldTypes:old.types,combatParticipant:before.combat?.some(g=>[...g.attackers,...g.blockers].includes(old.id))??false});
   if(old?.attachedTo&&!now.attachedTo&&old.zone==='battlefield'&&now.zone==='battlefield'&&now.types?.includes('ARTIFACT')){coverage.detachment=true;await ready(p,s);await shot(c,p,'after-equipment-detached');}
  }
  for(const change of moved){if(changes.some(x=>x.nativeParentId===change.nativeParentId&&x.from===change.from&&x.to===change.to))continue;changes.push(change);
   if(change.from==='stack'&&['battlefield','graveyard'].includes(change.to))coverage.spellDestination=true;
   if(change.from==='battlefield'&&change.to==='graveyard'&&change.oldTypes?.includes('CREATURE')&&change.combatParticipant&&/combat|damage/i.test(change.phase+' '+change.oldPhase)){coverage.combatDeath=true;await zone(c,p,s,change.owner,'graveyard',s.cards.find(x=>x.id===change.objectId));}
   if(change.from==='battlefield'&&change.to==='graveyard'&&change.wasAttached&&change.oldTypes?.includes('ENCHANTMENT')){coverage.auraGraveyard=true;await zone(c,p,s,change.owner,'graveyard',s.cards.find(x=>x.id===change.objectId));}
   if(change.from==='battlefield'&&change.to==='hand'){coverage.bounce=true;await zone(c,p,s,change.owner,'hand',s.cards.find(x=>x.id===change.objectId));}
   if(change.from==='battlefield'&&change.to==='exile'){coverage.exile=true;await zone(c,p,s,change.owner,'exile',s.cards.find(x=>x.id===change.objectId));}
   if(change.to==='command'&&pendingCommand.has(i)){coverage.commanderReplacement=true;await ready(p,s);await shot(c,p,'after-commander-replacement');}
  }
  const field=s.cards.filter(x=>x.zone==='battlefield');for(const host of field){const attachments=field.filter(x=>x.visible&&x.attachedTo===host.id);
   if(host.visible&&host.owner&&host.owner!==host.controller&&!coverage.ownershipDifference){coverage.ownershipDifference=true;await ready(p,s);await p.page.locator('.battlefield article[data-object-id="'+host.id+'"] .inspect-trigger').click();const facts=p.page.getByLabel('Card inspection',{exact:true}).locator('.inspection-facts dd');assert.equal(await facts.nth(1).innerText(),(host.owner===s.engine.playerId?'You':s.players.find(x=>x.id===host.owner).name));assert.equal(await facts.nth(2).innerText(),(host.controller===s.engine.playerId?'You':s.players.find(x=>x.id===host.controller).name));await shot(c,p,'after-native-control-change');}
   if(!coverage.equipment&&attachments.some(x=>x.types?.includes('ARTIFACT'))){coverage.equipment=true;await ready(p,s);await shot(c,p,'after-equipment-attached');}
   if(!coverage.multipleAttachments&&attachments.length>=2){coverage.multipleAttachments=true;await ready(p,s);await shot(c,p,'after-multiple-attachments');}
   if(attachments.filter(x=>x.types?.includes('ARTIFACT')).length>=2&&!coverage.multipleEquipment){coverage.multipleEquipment=true;await ready(p,s);await shot(c,p,'after-multiple-equipment');}
   const foreign=attachments.find(x=>x.controller!==host.controller);if(foreign&&!coverage.foreignAttachment){coverage.foreignAttachment=true;await ready(p,s);const entry=p.page.locator('[data-attached-to="'+host.id+'"]');assert.ok(await entry.count(),'Foreign attachment rendered beside the host');await p.page.locator('.battlefield article[data-object-id="'+foreign.id+'"] .inspect-trigger').click();const inspection=p.page.getByRole('region',{name:'Card inspection',exact:true});await inspection.waitFor();const facts=inspection.locator('.inspection-facts dd');assert.equal(await facts.nth(1).innerText(),(foreign.owner===s.engine.playerId?'You':s.players.find(x=>x.id===foreign.owner).name));assert.equal(await facts.nth(2).innerText(),(foreign.controller===s.engine.playerId?'You':s.players.find(x=>x.id===foreign.controller).name));await shot(c,p,'after-foreign-controlled-aura');}
  }
  if(s.cards.some(x=>x.zone==='exile'&&!x.visible)){coverage.faceDownExile=true;await ready(p,s);await shot(c,p,'after-face-down-exile');}
  if(s.zones.filter(x=>x.name==='exile'&&x.id&&x.count>0).length>=2)coverage.multipleExileGroups=true;
  if(field.some(x=>x.name==='Rest in Peace')&&moved.some(x=>x.from==='battlefield'&&x.to==='exile'&&x.combatParticipant&&x.oldTypes?.includes('CREATURE')))coverage.replacementExile=true;
  const top=s.cards.find(x=>x.visible&&x.zone==='revealed'&&x.zoneId?.startsWith('library:'));if(top&&!coverage.revealedLibrary){coverage.revealedLibrary=true;await zone(c,p,s,top.zoneId.slice(8),'library');}
  if(!r.initialZonePrivacy&&s.engine.decision?.status==='open'){await zone(c,p,s,s.players.find(x=>x.id!==s.engine.playerId).id,'hand');await zone(c,p,s,s.engine.playerId,'library');r.initialZonePrivacy=true;}
  if(!s.players[0].eliminated&&s.engine.match?.status==='playing'&&(!r.layout||field.length>=(r.layout.maxNativePermanents??0)+10||field.length>=40&&!coverage.largeBoard)){
   await ready(p,s);const geometry=await p.page.evaluate(()=>{const stage=document.querySelector('.battlefield-stage'),rail=document.querySelector('.match-controls'),doc=document.scrollingElement;return {width:innerWidth,height:innerHeight,pageScroll:doc.scrollHeight-innerHeight,stage:stage?.getBoundingClientRect().toJSON(),rail:rail?.getBoundingClientRect().toJSON(),zones:document.querySelectorAll('[data-zone-owner][data-zone]').length};});
   assert.ok(geometry.pageScroll<=1,'No whole-page vertical scrolling in active battlefield: '+JSON.stringify(geometry));assert.equal(geometry.zones,s.players.length*(s.engine.match?.format==='Commander'||r.commanderFour?6:5));r.layout={...geometry,maxNativePermanents:field.length};if(field.length>=40){coverage.largeBoard=true;await shot(c,p,'native-large-four-player-board');}
  }
 }
 r.zoneCoverageComplete=r.zoneScenario&&required.every(key=>coverage[key]);
}
export async function finish(c){
 if(c.report.replacementExileOnly){assert.equal(c.report.visualCoverage?.replacementExile,true);c.report.ownedServiceShutdownEndsIncompleteGameWithoutWinner=true;}
 if(c.report.zoneScenario){assert.ok(c.report.zoneCoverageComplete,'Missing native zone coverage: '+required.filter(k=>!c.report.visualCoverage[k]).join(', '));c.report.ownedServiceShutdownEndsIncompleteGameWithoutWinner=true;}
 if(c.report.commanderFour)assert.equal(c.report.visualCoverage?.largeBoard,true,'Native four-player board reaches 40 permanents');
 if(c.report.commanderReplacementOnly){assert.equal(c.report.visualCoverage?.commanderReplacement,true,'An explicit native commander-zone replacement and resulting native command count increase are required');c.report.ownedServiceShutdownEndsIncompleteGameWithoutWinner=true;}
}
