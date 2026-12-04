import assert from 'node:assert/strict';
import {EngineRun} from './m24-driver.mjs';
const mode=process.argv[2];assert.ok(['targets','target-partial','target-all','repeat','revise'].includes(mode));const run=new EngineRun();let result,error;
try{
 let s=await run.start('m24-'+mode),cast=false,first,second,spellId,targets=[],bolted=new Set(),currentBolt;
 let lotusCast=false,activated=false,done=false,revised=false;
 for(let step=0;step<180;step++){
  const me=s.engine.playerId,d=s.engine.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me);
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));
  const pass=s.actions.find(a=>a.id==='boolean:false');let a;
  if(cast&&s.stack.length===0&&s.cards.some(c=>c.id===spellId&&c.zone==='graveyard')){
   if(mode==='targets'||mode==='revise')assert.ok([first,second].every(id=>s.cards.some(c=>c.id===id&&c.zone==='graveyard')),'Both exact targets received damage');
   if(mode==='target-partial'){assert.equal(bolted.size,1);assert.ok(run.snapshots.some(s=>s.stack.some(c=>c.label==='Arc Trail')&&s.cards.some(c=>c.id===first&&c.zone==='graveyard')),'Target became illegal before Arc Trail resolution');assert.equal(s.players[1].life,19,'Remaining Arc Trail target received one damage');}
   if(mode==='target-all'){assert.equal(bolted.size,2);assert.ok(run.snapshots.some(s=>s.stack.some(c=>c.label==='Arc Trail')&&[first,second].every(id=>s.cards.some(c=>c.id===id&&c.zone==='graveyard'))),'Both targets illegal while Arc Trail remained on stack');assert.ok(s.log.some(l=>/fizzl|no legal|illegal target/i.test(l)),'Engine reports all targets illegal');}
   if(mode==='repeat'){
    const c=s.cards.find(c=>c.id===first);assert.equal(c.power,'4');assert.equal(c.toughness,'4');assert.equal(c.counters['+1/+1'],2);assert.deepEqual(targets,[first,first]);
    await run.page.waitForFunction(n=>Number(document.querySelector('.match-meta')?.textContent?.match(/Snapshot #(\d+)/)?.[1])>=n,s.sequence);
    const inspect=run.page.locator('.game-card[data-object-id="'+first+'"] .inspect-trigger');if(await inspect.getAttribute('aria-pressed')!=='true')await inspect.click();
    await run.page.waitForFunction(()=>document.querySelector('.card-inspector')?.textContent?.includes('2 +1/+1 counters'));
   }
   if(mode==='revise')assert.ok(revised);
   result={mode,spellId,first,second,revised,orderedSubmittedTargets:targets,bolted:[...bolted],life:s.players.map(p=>p.life)};done=true;break;
  }
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+s.players[1].id);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan'))a=pass;
  else if(d.category==='choice')a=s.actions.find(a=>/red/i.test(a.label))??s.actions[0];
  else if(d.category==='ability')a=s.actions[0];
  else if(d.category==='mana'){
   if(s.scenario.includes('{G}'))a=offered(own.find(c=>!c.tapped&&c.name==='Mox Emerald'&&offered(c)));
   if(!a&&s.scenario.includes('{W}'))a=offered(own.find(c=>!c.tapped&&c.name==='Mox Pearl'&&offered(c)));
   a??=s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&offered(c)));
  }else if(d.category==='target'){
   if(mode==='revise'){
    const selected=d.selectedObjects??[];
    if(selected.includes(first)&&!revised){a=s.actions.find(a=>a.id==='remove:'+first);if(a)revised=true;}
    else{const id=!selected.includes(first)?first:!selected.includes(second)?second:undefined;a=s.actions.find(a=>a.id==='uuid:'+id);if(a)targets.push(id);}
    a??=pass;
   }else{
    const id=currentBolt??(mode==='repeat'?first:targets.length===0?first:second);
    a=s.actions.find(a=>a.id==='uuid:'+id);if(a&&!currentBolt)targets.push(id);a??=pass;
   }
  }else if(d.category==='amount'){
   a=s.actions.find(a=>a.id==='amount');
  }else if(d.category==='attackers'||d.category==='blockers')a=pass;
  else if(d.category==='priority'){
   if(!cast&&s.activePlayer===me){
    for(const [n,count] of [['Mox Ruby',3],['Mox Pearl',1],['Mox Emerald',mode==='repeat'?2:1]])if(own.filter(c=>c.name===n).length<count){a=offered(hand(n));if(a)break;}
    if(!a&&!lotusCast){a=offered(hand('Black Lotus'));if(a)lotusCast=true;}
    if(!a&&lotusCast&&!activated){a=offered(own.find(c=>c.name==='Black Lotus'));if(a)activated=true;}
    if(!a&&!own.some(c=>c.name==='Grizzly Bears'))a=offered(hand('Grizzly Bears'));
    if(!a&&mode!=='repeat'&&!own.some(c=>c.name==='Raging Goblin'))a=offered(hand('Raging Goblin'));
    if(!a&&own.some(c=>c.name==='Grizzly Bears')&&(mode==='repeat'||own.some(c=>c.name==='Raging Goblin'))){
     first=own.find(c=>c.name==='Grizzly Bears').id;second=mode==='target-partial'?s.players[1].id:own.find(c=>c.name==='Raging Goblin')?.id;
     const c=hand(mode==='repeat'?'Common Bond':mode==='revise'?'Rolling Thunder':'Arc Trail');a=offered(c);if(a){cast=true;spellId=c.id;}
    }
   }
   if(cast&&s.stack.some(c=>c.label==='Arc Trail')&&['target-partial','target-all'].includes(mode)){
    const id=!bolted.has(first)?first:mode==='target-all'&&!bolted.has(second)?second:undefined;
    if(id){a=offered(hand('Lightning Bolt'));if(a){bolted.add(id);currentBolt=id;}}
   }
   a??=pass;
  }
  s=await run.send(s,a,d.category==='amount'?(s.scenario.startsWith('GAME_GET_AMOUNT:')?['3']:d.amounts.map(row=>/Grizzly Bears/.test(row.label)?'2':'1')):[]);
 }
 assert.ok(done,'Multi-target spell completed authoritative resolution');console.log('PASS actual XMage '+mode);
}catch(e){error=e;throw e;}finally{await run.finish(result,error);}
