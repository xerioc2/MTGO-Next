// Native Freeform Unlimited fixture: only server-offered IDs, modes and mana abilities.
import assert from 'node:assert/strict';
import {EngineRun} from './m24-driver.mjs';
const run=new EngineRun();let result,error;
try{
 let s=await run.start('m26-modal'),spell,casting=false,activated=false,libraryBefore,modes=[],resolved=false;
 for(let step=0;step<180;step++){
  const me=s.engine.playerId,d=s.engine.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me),pass=s.actions.find(a=>a.id==='boolean:false');
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=name=>s.cards.find(c=>c.zone==='hand'&&c.name===name&&offered(c));let a;
  if(casting&&modes.length>=2&&s.stack.length===0&&d.category==='priority'&&s.cards.some(c=>c.id===spell&&c.zone==='graveyard')){
   const count=s.zones.find(z=>z.owner===me&&z.name==='library').count;assert.equal(count,libraryBefore-1,'Native draw mode changes library count');resolved=true;result={spell,libraryBefore,libraryAfter:count,modes,gameId:s.gameId};break;
  }
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
  else if(d.category==='question')a=pass;
  else if(d.category==='ability'&&s.scenario.includes('Choose mode')){
   a=s.actions.find(a=>/tap all creatures/i.test(a.label)&&!modes.some(m=>/tap all creatures/i.test(m.response)))??s.actions.find(a=>/draw a card/i.test(a.label)&&!modes.some(m=>/draw a card/i.test(m.response)))??s.actions.find(a=>a.label==='Done');
   assert.ok(a,'Native modal UUID choice offered: '+s.scenario);modes.push({prompt:s.scenario,offered:s.actions.map(a=>a.label),response:a.label});if(modes.length===1)await run.checkpoint('mode-choices');
  }else if(d.category==='ability')a=s.actions[0];
  else if(d.category==='choice')a=s.actions.find(a=>/blue/i.test(a.label))??s.actions[0];
  else if(d.category==='mana')a=s.actions.find(a=>a.id==='mana:BLUE')??offered(own.find(c=>!c.tapped&&c.name==='Mox Sapphire'&&offered(c)))??s.actions.find(a=>a.id.startsWith('mana:'));
  else if(d.category==='priority'){
   if(!casting&&s.activePlayer===me){
    if(own.filter(c=>c.name==='Mox Sapphire').length<2)a=offered(hand('Mox Sapphire'));
    if(!a&&!activated&&!own.some(c=>c.name==='Black Lotus'))a=offered(hand('Black Lotus'));
    if(!a&&!activated){const lotus=own.find(c=>c.name==='Black Lotus'&&offered(c));a=offered(lotus);if(a)activated=true;}
    if(!a&&activated){const card=hand('Cryptic Command');a=offered(card);if(a){spell=card.id;casting=true;libraryBefore=s.zones.find(z=>z.owner===me&&z.name==='library').count;}}
   }a??=pass;
  }else if(d.category==='attackers')a=pass;
  s=await run.send(s,a);
 }
 assert.ok(resolved,'Cryptic Command actually resolved');assert.ok(modes.some(m=>/tap all creatures/i.test(m.response))&&modes.some(m=>/draw a card/i.test(m.response)),'Both native modes selected');
 console.log('PASS native Cryptic Command: two offered modal UUID choices, mana payment and authoritative resolution/draw.');
}catch(e){error=e;throw e;}finally{await run.finish(result,error);}
