import assert from 'node:assert/strict';
import {EngineRun} from './m24-driver.mjs';
const mode=process.argv[2];assert.ok(['first','first-double','combo','trample','prevent'].includes(mode));const combo=['combo','first-double'].includes(mode),run=new EngineRun();
let result,error;
try{
 let s=await run.start('m24-'+mode),creatureId,cast=false,attack=false,blockedIds=[],lotuses=0,activated=new Set(),fog=false,done=false;
 const name=mode==='first'?'Fervent Champion':combo?'Swiftblade Vindicator':'Ball Lightning';
 for(let step=0;step<230;step++){
  const me=s.engine.playerId,d=s.engine.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me);
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));
  const pass=s.actions.find(a=>a.id==='boolean:false');let a,values=[];
  if(attack&&s.phase==='Postcombat Main'&&s.stack.length===0){
   const creature=s.cards.find(c=>c.id===creatureId),blockers=blockedIds.map(id=>s.cards.find(c=>c.id===id));assert.equal(blockedIds.length,2);
   if(mode==='first'){
    assert.equal(creature.zone,'battlefield');assert.equal(blockers.find(c=>c.name==='Memnite').zone,'graveyard');assert.equal(blockers.find(c=>c.name==='Ornithopter').zone,'battlefield');assert.equal(s.players[1].life,20);
    assert.ok(run.snapshots.some(s=>s.phase==='First Combat Damage'),'Native first strike step');
   }else if(mode==='first-double'){
    assert.equal(creature.zone,'graveyard','First strike blocker killed double striker before normal damage');assert.ok(blockers.every(c=>c.zone==='graveyard'));assert.equal(s.players[0].life,23);assert.equal(s.players[1].life,19);
    assert.ok(run.snapshots.some(s=>s.phase==='First Combat Damage'&&s.cards.some(c=>c.id===creatureId&&c.zone==='graveyard')),'Death occurred in the first damage step');
   }else if(mode==='combo'){
    assert.equal(creature.zone,'battlefield');assert.equal(creature.tapped,false,'Vigilance is authoritative');assert.ok(blockers.every(c=>c.zone==='graveyard'));assert.equal(s.players[0].life,26,'Lifelink on both damage steps');assert.equal(s.players[1].life,16,'Deathtouch/trample plus double strike');
   }else if(mode==='trample'){
    assert.equal(creature.zone,'graveyard');assert.ok(blockers.every(c=>c.zone==='graveyard'));assert.equal(s.players[1].life,17,'Trample damage to defender');
   }else{
    assert.ok(fog);assert.equal(creature.zone,'battlefield');assert.equal(creature.damage,0);assert.ok(blockers.every(c=>c.zone==='battlefield'&&c.damage===0));assert.equal(s.players[1].life,20,'Fog prevents combat damage');
   }
   done=true;result={mode,creatureId,blockedIds,life:s.players.map(p=>p.life),phases:[...new Set(run.snapshots.map(s=>s.phase))]};break;
  }
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+s.players[1].id);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan')){assert.equal(s.cards.filter(c=>c.zone==='hand').length,34);a=pass;}
  else if(d.category==='choice')a=s.actions.find(a=>/white/i.test(a.label))??s.actions[0];
  else if(d.category==='ability')a=s.actions[0];
  else if(d.category==='mana'){
   if(s.scenario.includes('{R}'))a=offered(own.find(c=>!c.tapped&&c.name==='Mox Ruby'&&offered(c)));
   if(!a&&s.scenario.includes('{G}'))a=offered(own.find(c=>!c.tapped&&c.name==='Mox Emerald'&&offered(c)));
   a??=s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&offered(c)));
  }else if(d.category==='target'){
   if(/discard/i.test(s.scenario))a=s.actions.find(a=>a.id.startsWith('uuid:'));
   else a=s.actions.find(a=>a.id==='uuid:'+creatureId)??pass;
  }else if(d.category==='attackers'){
   if(!attack){a=s.actions.find(a=>a.id==='uuid:'+creatureId);if(a)attack=true;}a??=pass;
  }else if(d.category==='blockers')a=pass;
  else if(d.category==='amount'){
   if(combo){
    await run.page.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=n,s.sequence);
    const inspect=run.page.locator('.game-card[data-object-id="'+creatureId+'"] .inspect-trigger');
    if(await inspect.getAttribute('aria-pressed')!=='true')await inspect.click();
    await run.page.waitForFunction(()=>document.querySelector('.card-inspector')?.textContent?.includes('Attachment: Basilisk Collar'));
    assert.equal(s.cards.filter(c=>c.attachedTo===creatureId).length,3,'Native aura and equipment attachments');
   }
   values=d.amounts.map(row=>String(mode==='first'?(/Memnite/.test(row.label)?1:0):combo?1:/Memnite/.test(row.label)?1:/Ornithopter/.test(row.label)?2:3));a=s.actions.find(a=>a.id==='amount');
  }else if(d.category==='priority'){
   if(!cast&&s.activePlayer===me){
    for(const [n,count] of [['Mox Ruby',3],['Mox Pearl',1],['Mox Emerald',1]])if(own.filter(c=>c.name===n).length<count){a=offered(hand(n));if(a)break;}
    if(!a&&combo&&lotuses<2){a=offered(hand('Black Lotus'));if(a)lotuses++;}
    if(!a&&combo&&activated.size<2){const lotus=own.find(c=>c.name==='Black Lotus'&&!activated.has(c.id)&&offered(c));a=offered(lotus);if(a)activated.add(lotus.id);}
    if(!a&&(!combo||activated.size===2)){const c=hand(name);a=offered(c);if(a){cast=true;creatureId=c.id;}}
   }
   if(cast&&combo&&own.some(c=>c.id===creatureId)){
    for(const n of ['Rancor','Basilisk Collar','Swiftfoot Boots']){
     const permanent=own.find(c=>c.name===n);
     if(!permanent){a=offered(hand(n));if(a)break;}
     else if(n!=='Rancor'&&permanent.attachedTo!==creatureId){a=offered(permanent);if(a)break;}
    }
   }
   const group=s.combat?.find(g=>g.attackers.includes(creatureId)&&g.blockers.length===2);
   if(group){blockedIds=group.blockers;if(mode==='prevent'&&!fog){a=offered(hand('Fog'));if(a)fog=true;}}
   a??=pass;
  }
  s=await run.send(s,a,values);
 }
 assert.ok(done,'Real keyword scenario completed');console.log('PASS actual XMage combat '+mode);
}catch(e){error=e;throw e;}finally{await run.finish(result,error);}
