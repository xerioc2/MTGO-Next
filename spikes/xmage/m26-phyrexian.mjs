// Actual native casts prepare a known library card; the test never inserts/reorders engine state.
import assert from 'node:assert/strict';
import {EngineRun} from './m24-driver.mjs';
const run=new EngineRun();let result,error;
try{
 let s=await run.start('m26-phyrexian'),firstBolt,secondBolt,revival,surgical,casting,paidLife=0,libraryBeforeRevival,libraryBeforeExtraction,searches=[],done=false;
 for(let step=0;step<220;step++){
  const me=s.engine.playerId,enemy=s.players.find(p=>p.id!==me),d=s.engine.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===me),pass=s.actions.find(a=>a.id==='boolean:false');
  const offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),hand=n=>s.cards.find(c=>c.zone==='hand'&&c.name===n&&offered(c)),grave=id=>s.cards.some(c=>c.id===id&&c.zone==='graveyard');let a;
  const library=s.zones.find(z=>z.owner===me&&z.name==='library').count;
  if(surgical&&grave(surgical)&&!s.stack.length&&d.category==='priority'){
   assert.equal(paidLife,2);assert.equal(s.players.find(p=>p.id===me).life,16,'Two actual phyrexian life payments');
   assert.ok([firstBolt,secondBolt].every(id=>s.cards.some(c=>c.id===id&&c.zone==='exile')),'Actual library and graveyard Bolt instances exiled');assert.ok(library<libraryBeforeExtraction);
   assert.ok(searches.some(q=>q.prompt.includes('library')&&q.offered.includes(firstBolt)),'Known library card was explicitly offered by native search');done=true;result={gameId:s.gameId,firstBolt,secondBolt,revival,surgical,paidLife,life:16,libraryBeforeRevival,libraryBeforeExtraction,libraryAfter:library,searches};break;
  }
  if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
  else if(d.category==='question'){
   if(s.scenario.includes('Pay 2 life instead of')){a=s.actions.find(a=>a.id==='boolean:true');paidLife++;}else a=pass;
  }else if(d.category==='target'){
   if(s.scenario.includes('card named Lightning Bolt')){
    assert.ok((d.candidates??[]).every(c=>c.name==='Lightning Bolt'),'Search projection excludes visible-but-ineligible native cards');
    const ids=s.actions.filter(a=>a.id.startsWith('uuid:')&&!d.selectedObjects?.includes(a.id.slice(5))).map(a=>a.id.slice(5));searches.push({prompt:s.scenario,offered:ids,candidates:(d.candidates??[]).map(c=>({id:c.id,name:c.name}))});
    if(s.scenario.includes('library'))await run.checkpoint('library-candidates');a=s.actions.find(a=>a.id==='uuid:'+ids[0])??pass;
   }else{const target=casting==='revival'?firstBolt:casting==='extraction'?secondBolt:enemy.id;a=s.actions.find(a=>a.id==='uuid:'+target)??pass;}
  }else if(d.category==='mana')a=s.actions.find(a=>a.id==='mana:RED')??offered(own.find(c=>c.name==='Mox Ruby'&&!c.tapped&&offered(c)))??pass;
  else if(d.category==='choice'||d.category==='ability')a=s.actions[0];
  else if(d.category==='priority'){
   if(s.activePlayer===me){
    if(own.filter(c=>c.name==='Mox Ruby').length<2)a=offered(hand('Mox Ruby'));
    if(!a&&!firstBolt){const c=hand('Lightning Bolt');a=offered(c);if(a){firstBolt=c.id;casting='first';}}
    if(!a&&firstBolt&&grave(firstBolt)&&!revival){const c=hand('Noxious Revival');a=offered(c);if(a){revival=c.id;casting='revival';libraryBeforeRevival=library;}}
    if(!a&&revival&&grave(revival)&&!secondBolt){assert.ok(library>libraryBeforeRevival,'Native Revival put the known card into library');const c=hand('Lightning Bolt');a=offered(c);if(a){secondBolt=c.id;casting='second';}}
    if(!a&&secondBolt&&grave(secondBolt)&&!surgical){const c=hand('Surgical Extraction');a=offered(c);if(a){surgical=c.id;casting='extraction';libraryBeforeExtraction=library;}}
   }a??=pass;
  }else if(d.category==='attackers')a=pass;
  s=await run.send(s,a);
 }
 assert.ok(done,'Native phyrexian/search/exile sequence resolved');console.log('PASS native life costs, graveyard/hand/library selections, known library identity exile and shuffle path.');
}catch(e){error=e;throw e;}finally{await run.finish(result,error);}
