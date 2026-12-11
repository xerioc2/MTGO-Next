// Explicit external QA strategy. All submissions use currently offered native
// actions through actual Angular controls. No seeded battlefield or rules code.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {recordTable} from './m48-recording.mjs';
export class MixedTableReview {
 attempted=new Set();activated=new Set();pending=null;trace=[];mulligans=0;needColor='white';untappedCaptured=false;initialCounter=null;counterUpdate=null;recording=null;
 async step({s,page,submit,screen,report,resize}){
  const d=s.engine.decision,me=s.engine.playerId,bf=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me),hand=s.cards.filter(c=>c.zone==='hand'&&c.owner===me),get=n=>bf.find(c=>c.name===n),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),play=n=>hand.find(c=>c.name===n&&offered(c)&&!this.attempted.has(s.turn+'/'+c.id)),pass=s.actions.find(a=>a.id==='boolean:false')?.id;
  assert.ok(s.turn<=4,'Mixed-permanent witness is bounded to the controlled player’s first two turns');assert.ok(!s.cards.some(c=>c.zone==='library'),'No hidden library identities');assert.ok(!s.cards.some(c=>c.zone==='hand'&&c.owner!==me),'No opponent hands in the player DTO');report.maxStack=Math.max(report.maxStack??0,s.stack.length);
  const worker=get('Arcbound Worker'),aura=get('Holy Strength'),equipment=get('Bonesplitter'),icy=get('Icy Manipulator');
  const coverage={lands:bf.filter(c=>c.types?.includes('LAND')).length,creatures:bf.filter(c=>c.types?.includes('CREATURE')).length,tokens:bf.filter(c=>c.token&&c.types?.includes('CREATURE')).length,artifacts:bf.filter(c=>c.types?.includes('ARTIFACT')).length,enchantments:bf.filter(c=>c.types?.includes('ENCHANTMENT')).length,planeswalkers:bf.filter(c=>c.types?.includes('PLANESWALKER')).length,battles:bf.filter(c=>c.types?.includes('BATTLE')).length};
  const attached=worker&&aura?.attachedTo===worker.id&&equipment?.attachedTo===worker.id&&Object.values(worker.counters??{}).some(v=>v>0),ready=attached&&coverage.lands>=2&&coverage.creatures>=3&&coverage.tokens>=2&&coverage.planeswalkers>=1&&coverage.battles>=1&&get('Glorious Anthem')&&get('Howling Mine')&&icy;
  report.mixedWitness={complete:false,coverage,turn:s.turn,phase:s.phase,gameId:s.gameId,sequence:s.sequence,externalCustomHand:56,format:'Native Freeform Unlimited; separate constructed validation required',cards:bf.map(c=>({id:c.id,name:c.name,types:c.types,token:c.token,tapped:c.tapped,attachedTo:c.attachedTo,counters:c.counters,loyalty:c.loyalty,defense:c.defense,printingId:c.printingId}))};
  if(ready&&!s.stack.length&&!this.untappedCaptured){await screen('native-mixed-permanents');this.recording=await recordTable(page,report.root);this.untappedCaptured=true;this.initialCounter={id:worker.id,counters:worker.counters};}
  if(this.initialCounter&&worker?.id===this.initialCounter.id&&JSON.stringify(worker.counters)!==JSON.stringify(this.initialCounter.counters)&&!s.stack.length)this.counterUpdate={id:worker.id,before:this.initialCounter.counters,after:worker.counters,sequence:s.sequence};
  if(ready&&this.counterUpdate&&worker.tapped&&!s.stack.length){
   const element=page.locator('.permanent-cluster[data-host-id='+JSON.stringify(worker.id)+'] article[data-object-id='+JSON.stringify(worker.id)+']');await page.waitForFunction(id=>document.querySelector('article[data-object-id="'+id+'"]')?.classList.contains('tapped'),worker.id,{timeout:12000});await element.scrollIntoViewIfNeeded();await page.waitForTimeout(220);assert.equal(await element.evaluate(e=>getComputedStyle(e).transform),'matrix(0, 1, -1, 0, 0, 0)');const host=page.locator('.permanent-cluster[data-host-id='+JSON.stringify(worker.id)+']');assert.equal(await host.locator('[data-attached-to='+JSON.stringify(worker.id)+']').count(),2);
   report.mixedWitness.complete=true;report.mixedWitness.counterUpdate=this.counterUpdate;report.mixedWitness.attachments={worker:worker.id,equipment:equipment.id,aura:aura.id};report.reviewSnapshot=s;
   if(this.recording)report.recording=await this.recording.finish();
   for(const [w,h]of [[1920,1080],[1366,768],[2560,1440]]){await resize(w,h);await screen('native-mixed-tapped-'+w);}
   await resize(1920,1080);const focus=page.getByRole('button',{name:'Focus battlefield '+s.players.find(p=>p.id===me).name,exact:true});await focus.click();await page.waitForTimeout(250);await screen('native-mixed-focused');await page.getByRole('button',{name:'Restore table for '+s.players.find(p=>p.id===me).name,exact:true}).click();
   report.checks.push('Actual mixed native battlefield: multiple lands, creatures, creature tokens, mana/non-mana artifacts, enchantment, planeswalker, Battle, counter-bearing host, equipped Equipment, Aura and Icy tap; exact IDs and independent attachment poses');return true;
  }
  let action;
  if(d.category==='priority'){
   if(!s.stack.length&&s.activePlayer===me&&/main/i.test(s.phase)){
    const next=hand.find(c=>/^Mox |^Black Lotus$/.test(c.name)&&offered(c)&&!this.attempted.has(s.turn+'/'+c.id))??play('Dark Ritual')??(!bf.some(c=>c.types?.includes('LAND'))?play('Plains'):null)??['Sol Ring','Mana Vault','Exploration'].filter(n=>!get(n)).map(play).find(Boolean)??(coverage.lands<4?hand.find(c=>c.types?.includes('LAND')&&offered(c)&&!this.attempted.has(s.turn+'/'+c.id)):null)??['Arcbound Worker','Ornithopter','Raging Goblin','Raise the Alarm','Holy Strength','Bonesplitter','Glorious Anthem','Ajani Goldmane','Invasion of Kamigawa','Howling Mine','Icy Manipulator'].filter(n=>n==='Raise the Alarm'?coverage.tokens<2:!get(n)).map(play).find(Boolean);
    action=offered(next)?.id;if(next)this.pending=next.name;
    if(!action&&worker&&equipment&&equipment.attachedTo!==worker.id&&!this.activated.has(s.turn+'/equip')){action=offered(equipment)?.id;if(action){this.pending='Equip';this.activated.add(s.turn+'/equip');}}
    if(!action&&ready&&!this.counterUpdate&&!this.activated.has('ajani')){action=offered(get('Ajani Goldmane'))?.id;if(action){this.pending='Ajani counters';this.activated.add('ajani');}}
    if(!action&&ready&&this.counterUpdate&&icy&&!icy.tapped&&!this.activated.has(s.turn+'/icy')){action=offered(icy)?.id;if(action){this.pending='Icy tap';this.activated.add(s.turn+'/icy');}}
   }action??=pass;
  }else if(d.category==='mana'){
   const symbol=s.scenario.match(/\{([WUBRG])\}/)?.[1],color={W:'white',U:'blue',B:'black',R:'red',G:'green'}[symbol];if(color)this.needColor=color;
   action=s.actions.find(a=>a.id==='mana:'+(color??'colorless'))?.id;
   const names=color?{white:['Mox Pearl','Plains','Black Lotus'],blue:['Mox Sapphire','Island','Black Lotus'],green:['Mox Emerald','Forest','Llanowar Elves','Black Lotus'],red:['Mox Ruby','Mountain','Black Lotus'],black:['Mox Jet','Black Lotus']}[color]:['Sol Ring','Mana Vault','Mox Jet','Mox Ruby','Mox Sapphire','Mountain','Island','Mox Emerald','Forest','Mox Pearl','Plains','Black Lotus'];
   if(!action)action=names.map(n=>bf.find(c=>c.name===n&&!c.tapped&&offered(c))).map(offered).find(Boolean)?.id;
   action??=s.actions.find(a=>a.id.startsWith('mana:'))?.id??pass;
   if(action===pass)report.paymentCancellations=(report.paymentCancellations??0)+1;
  }else if(d.category==='target'){
   if(/starting player/i.test(s.scenario))action=s.actions.find(a=>a.id==='uuid:'+me)?.id;
   else if(d.selectedObjects?.length&&pass)action=pass;
   else if(/discard|bottom/i.test(s.scenario)){const protectedNames=['Ajani Goldmane','Invasion of Kamigawa','Icy Manipulator','Holy Strength','Bonesplitter','Arcbound Worker','Raise the Alarm','Exploration','Glorious Anthem','Howling Mine'],remaining=hand.filter(c=>!d.selectedObjects?.includes(c.id)),candidate=remaining.find(c=>offered(c)&&!protectedNames.includes(c.name))??remaining.find(c=>offered(c)&&remaining.filter(x=>x.name===c.name).length>1);action=offered(candidate)?.id;}
   else if(['Holy Strength','Equip','Icy tap'].includes(this.pending))action=offered(worker)?.id;
   else action=s.actions.find(a=>s.players.some(p=>p.id!==me&&a.id==='uuid:'+p.id))?.id??s.actions.find(a=>a.id.startsWith('uuid:'))?.id??pass;
  }else if(d.category==='question'){
   if(/Mulligan/i.test(s.scenario)){const missing=['Ajani Goldmane','Invasion of Kamigawa'].some(n=>!hand.some(c=>c.name===n));action=missing&&this.mulligans++<2?s.actions.find(a=>a.id==='boolean:true')?.id:pass;}
   else action=/discard|untap.*Mana Vault|Mana Vault.*untap/i.test(s.scenario)?pass:s.actions.find(a=>a.id==='boolean:true')?.id??pass;
  }else if(d.category==='ability'||d.category==='choice'){
   action=(this.pending==='Ajani counters'?s.actions.find(a=>/counter/i.test(a.label))?.id:null)??s.actions.find(a=>new RegExp('^'+this.needColor+'$','i').test(a.label))?.id??s.actions.find(a=>/Equip|Add.*\{C\}|^Cast\b/i.test(a.label))?.id??s.actions[0]?.id;
  }else if(d.category==='triggerOrder')action=s.actions.find(a=>a.id.startsWith('uuid:'))?.id??pass;
  else if(['attackers','blockers'].includes(d.category))action=pass;
  else throw Error('Unobserved mixed native decision '+d.category+' '+s.scenario);
  assert.ok(action,'No exact native mixed action for '+s.scenario);if(d.category==='priority'&&action.startsWith('uuid:'))this.attempted.add(s.turn+'/'+action.slice(5));report.lastDecision={category:d.category,prompt:s.scenario,pending:this.pending,turn:s.turn,phase:s.phase,action,label:s.actions.find(a=>a.id===action)?.label};this.trace.push(report.lastDecision);fs.writeFileSync(path.join(report.root,'mixed-progress.json'),JSON.stringify({actions:report.actions,witness:report.mixedWitness,trace:this.trace}));await submit(s,action);return false;
 }
}
