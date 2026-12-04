import assert from 'node:assert/strict';
import {EngineRun} from './m24-driver.mjs';
const mode=process.argv[2];assert.ok(['exile','library'].includes(mode));const run=new EngineRun();let result,error;
try{
 let s=await run.start('m24-replace-'+mode),lotuses=0,activated=new Set(),travelerId,shockId,castingWheel=false,castingShock=false,baselineLibrary,decisions=[];
 let done=false;
 for(let step=0;step<210;step++){
  const me=s.engine.playerId,d=s.engine.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me);
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c));
  const pass=s.actions.find(a=>a.id==='boolean:false');let a;
  const library=s.zones.find(z=>z.owner===me&&z.name==='library').count;
  if(castingShock&&decisions.length>=2&&s.stack.length===0&&d.category==='priority'){
   if(mode==='exile')assert.ok([travelerId,shockId].every(id=>s.cards.some(c=>c.id===id&&c.zone==='exile')),'Both actual objects were exiled');
   else{assert.equal(library,baselineLibrary+2);assert.ok([travelerId,shockId].every(id=>!s.cards.some(c=>c.id===id)),'Library identities remain filtered');}
   assert.equal(own.filter(c=>c.name==='Spirit Token').length,0,'Neither replacement is a death');done=true;result={mode,travelerId,shockId,baselineLibrary,finalLibrary:library,decisions};break;
  }
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+s.players[1].id);
  else if(s.scenario.startsWith('GAME_ASK: Mulligan'))a=pass;
  else if(d.category==='choice'){
   if(s.actions.some(a=>a.label.includes('Rest in Peace'))&&s.actions.some(a=>a.label.includes('Wheel of Sun and Moon'))){
    a=s.actions.find(a=>a.label.includes(mode==='exile'?'Rest in Peace':'Wheel of Sun and Moon'));
    decisions.push({decisionId:d.id,playerId:me,prompt:s.scenario,offered:s.actions.map(a=>a.label),chosen:a.label});
    if(decisions.length===1)await run.checkpoint('choices');
   }else a=s.actions.find(a=>/white/i.test(a.label))??s.actions[0];
  }else if(d.category==='ability')a=s.actions[0];
  else if(d.category==='mana'){
   if(s.scenario.includes('{R}'))a=offered(own.find(c=>!c.tapped&&c.name==='Mox Ruby'&&offered(c)));
   a??=s.actions.find(a=>a.id.startsWith('mana:'))??offered(own.find(c=>!c.tapped&&c.name==='Mox Pearl'&&offered(c)))??offered(own.find(c=>!c.tapped&&offered(c)));
  }else if(d.category==='target')a=s.actions.find(a=>a.id==='uuid:'+(castingShock?travelerId:me))??pass;
  else if(d.category==='priority'){
   if(!castingShock&&s.activePlayer===me){
    for(const [n,count] of [['Mox Ruby',2],['Mox Pearl',1],['Mox Emerald',1]])if(own.filter(c=>c.name===n).length<count){a=offered(hand(n));if(a)break;}
    if(!a&&lotuses<2){a=offered(hand('Black Lotus'));if(a)lotuses++;}
    if(!a&&activated.size<2){const c=own.find(c=>c.name==='Black Lotus'&&!activated.has(c.id)&&offered(c));a=offered(c);if(a)activated.add(c.id);}
    if(!a&&activated.size===2&&!own.some(c=>c.name==='Rest in Peace'))a=offered(hand('Rest in Peace'));
    if(!a&&own.some(c=>c.name==='Rest in Peace')&&!own.some(c=>c.name==='Wheel of Sun and Moon')){a=offered(hand('Wheel of Sun and Moon'));if(a)castingWheel=true;}
    if(!a&&own.some(c=>c.name==='Wheel of Sun and Moon')&&!own.some(c=>c.name==='Doomed Traveler')){const c=hand('Doomed Traveler');a=offered(c);if(a)travelerId=c.id;}
    if(!a&&own.some(c=>c.id===travelerId)){const c=hand('Shock');a=offered(c);if(a){castingShock=true;shockId=c.id;baselineLibrary=library;}}
   }
   a??=pass;
  }else if(d.category==='attackers')a=pass;
  s=await run.send(s,a);
 }
 assert.ok(done,'Competing replacements resolved');console.log('PASS actual competing replacements '+mode);
}catch(e){error=e;throw e;}finally{await run.finish(result,error);}
