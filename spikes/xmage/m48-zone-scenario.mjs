// External QA strategy selecting current native offers through the actual player UI.
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';
export class ZoneReview {
 stage='setup';exiledAction=null;shuffleAfter=null;witness={};attempted=new Set();victim=null;killSubmitted=false;returnTarget=null;returnBefore=new Set();trace=[];blackManaContext=null;
 async step({s,page,submit,screen,report}){
  const me=s.engine.playerId,d=s.engine.decision,own=s.cards.filter(c=>c.owner===me),bf=own.filter(c=>c.zone==='battlefield'),hand=own.filter(c=>c.zone==='hand'),grave=own.filter(c=>c.zone==='graveyard'),exile=own.filter(c=>c.zone==='exile'&&c.visible),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),get=n=>bf.find(c=>c.name===n),play=n=>offered(hand.find(c=>c.name===n&&offered(c)&&!this.attempted.has(s.turn+'/'+c.id)))?.id,pass=s.actions.find(a=>a.id==='boolean:false')?.id;
  assert.ok(!s.cards.some(c=>c.zone==='library'),'No hidden library objects');
  report.maxStack=Math.max(report.maxStack??0,s.stack.length);
  assert.ok(s.turn<9,'Bounded zone witness stops before turn nine; no full-game run');
  const goblin=grave.find(c=>c.name==='Raging Goblin');
  if(this.stage==='kill'&&this.killSubmitted&&!bf.some(c=>c.id===this.victim)&&!s.stack.length){this.stage='return';this.witness.victimDeparted={id:this.victim,sequence:s.sequence};}
  const returned=hand.find(c=>c.id===this.returnTarget||c.nativeParentId===this.returnTarget&&this.returnTarget!==null);
  if(this.stage==='return'&&this.returnTarget&&!grave.some(c=>c.id===this.returnTarget)&&returned&&!s.stack.length){this.stage='shuffle';this.witness.returned={id:returned.id,zone:'hand',sequence:s.sequence,nativeParentId:returned.nativeParentId??null};await screen('native-graveyard-returned');await page.getByRole('button',{name:'Close zone viewer',exact:true}).click().catch(()=>{});}
  if(this.stage==='exile'&&exile.length){this.stage='cast-exile';this.witness.exile={sequence:s.sequence,ids:exile.map(c=>c.id)};}
  const exileResult=this.exiledAction?s.cards.find(c=>c.visible&&c.zone!=='exile'&&(c.id===this.exiledAction||c.nativeParentId===this.exiledAction)):null;
  if(this.stage==='cast-exile'&&this.exiledAction&&!exile.some(c=>c.id===this.exiledAction)&&!s.stack.length&&exileResult){this.witness.exileActionObserved={offeredId:this.exiledAction,resultingId:exileResult.id,nativeParentId:exileResult.nativeParentId??null,zone:exileResult.zone,sequence:s.sequence};this.witness.complete=true;report.zoneWitness=this.witness;await screen('native-exile-action-result');return true;}
  if(this.shuffleAfter!==null&&s.history?.some(h=>h.sequence>this.shuffleAfter&&h.text.includes("'s library is shuffled"))){this.witness.shuffle={sequence:s.sequence,libraryCount:s.zones.find(z=>z.owner===me&&z.name==='library')?.count};this.shuffleAfter=null;this.stage='exile';await screen('native-library-shuffled');}
  let action;
  if(d.category==='priority'){
   if(!s.stack.length){
    if(this.stage==='setup'){const wanted=['Mountain','Mox Ruby','Mox Jet','Sol Ring'].find(n=>!get(n));action=wanted?play(wanted):!get('Raging Goblin')?play('Raging Goblin'):null;if(!wanted&&get('Raging Goblin')){this.victim=get('Raging Goblin').id;this.stage='kill';}}
    if(this.stage==='kill')action=play('Lightning Bolt');
    if(this.stage==='return'&&s.activePlayer===me&&/main/i.test(s.phase)&&s.scenario==='GAME_SELECT: Play spells and abilities'){const jet=get('Mox Jet'),context=s.turn+'/'+s.phase;if(jet&&!jet.tapped){action=offered(jet)?.id;if(action)this.blackManaContext=context;}else if(this.blackManaContext===context){this.witness.returnContext={phase:s.phase,graveyard:grave.map(c=>({id:c.id,name:c.name,types:c.types,manaCost:c.manaCost})),source:jet?{id:jet.id,rules:jet.rules,tapped:jet.tapped}:null};action=play('Raise Dead');}}
    if(this.stage==='exile')action=play('Light Up the Stage');
    if(this.stage==='cast-exile'&&!this.exiledAction){const names=['Mox Ruby','Mox Jet','Sol Ring','Mountain','Raging Goblin','Elixir of Immortality','Lightning Bolt','Light Up the Stage','Raise Dead'],c=[...exile].sort((a,b)=>names.indexOf(a.name)-names.indexOf(b.name)).find(c=>offered(c));if(c){await page.locator('button.physical-pile[data-zone=exile][data-zone-owner='+JSON.stringify(me)+']').click();await page.getByRole('region',{name:'Zone viewer',exact:true}).waitFor();await screen('native-exile-cast-offer');this.exiledAction=c.id;action=offered(c).id;}}
    if(this.stage==='shuffle'){const elixir=get('Elixir of Immortality');action=elixir?offered(elixir)?.id:play('Elixir of Immortality');if(elixir&&action)this.shuffleAfter=s.history?.at(-1)?.sequence??0;}
   }action??=pass;
  }else if(d.category==='mana'){
   assert.ok(!(this.stage==='return'&&/Pay \{2\}Raise Dead/.test(s.scenario)),'Zone QA requires native Raise Dead casting, not its cycling cost');
   const color=s.scenario.includes('{R}')?'red':s.scenario.includes('{B}')?'black':null;
   action=s.actions.find(a=>a.id==='mana:'+(color??'colorless'))?.id;
   if(!action){const names=color==='red'?['Mox Ruby','Mountain']:color==='black'?['Mox Jet']:['Sol Ring','Mountain','Mox Ruby','Mox Jet'];action=names.map(get).filter(c=>c&&!c.tapped).map(offered).find(Boolean)?.id;}
   action??=s.actions.find(a=>a.id.startsWith('mana:'))?.id??pass;
  }else if(d.category==='target'){
   if(/starting player/i.test(s.scenario))action=s.actions.find(a=>a.id==='uuid:'+me)?.id;
   else if(/discard/i.test(s.scenario)){const critical=['Lightning Bolt','Raise Dead','Light Up the Stage','Elixir of Immortality'],remaining=hand.filter(c=>!d.selectedObjects?.includes(c.id)),spare=remaining.find(c=>offered(c)&&!critical.includes(c.name))??remaining.find(c=>offered(c)&&remaining.filter(x=>x.name===c.name).length>1);action=offered(spare)?.id??remaining.map(offered).find(Boolean)?.id;}
   else if(this.stage==='kill'){action=offered(bf.find(c=>c.id===this.victim))?.id;if(action)this.killSubmitted=true;}
   else if(d.selectedObjects?.length&&pass){action=pass;}
   else if(this.stage==='return'&&offered(goblin)){const viewer=page.getByRole('region',{name:'Zone viewer',exact:true});if(!await viewer.isVisible())await page.locator('button.physical-pile[data-zone=graveyard][data-zone-owner='+JSON.stringify(me)+']').click();await viewer.waitFor();if(!this.witness.graveyard)await screen('native-graveyard-target-offer');action=offered(goblin).id;this.returnTarget=goblin.id;this.witness.graveyard={id:goblin.id,sequence:s.sequence,offeredTarget:action,zone:s.zones.find(z=>z.owner===me&&z.name==='graveyard')};}
   else action=s.actions.find(a=>s.players.some(p=>p.id!==me&&a.id==='uuid:'+p.id))?.id??s.actions.find(a=>a.id.startsWith('uuid:'))?.id??pass;
  }else if(d.category==='question')action=/Mulligan|discard/i.test(s.scenario)?pass:s.actions.find(a=>a.id==='boolean:true')?.id??pass;
  else if(d.category==='ability'||d.category==='choice'){const cast=s.actions.filter(a=>!/cycl(?:ing|e)\b/i.test(a.label));if(this.stage==='return'){assert.ok(cast.length>0,'Native cast option must be offered; do not cycle Raise Dead');action=cast.find(a=>/cast|Raise Dead/i.test(a.label))?.id??(cast.length===1?cast[0].id:undefined);}else action=s.actions.find(a=>/Add.*\{C\}/i.test(a.label))?.id??s.actions.find(a=>/^Cast\b/i.test(a.label))?.id??s.actions[0]?.id;}
  else if(['attackers','blockers'].includes(d.category))action=pass;
  else throw Error('Unobserved zone QA decision '+d.category+' '+s.scenario);
  assert.ok(action,'No offered zone QA action for '+this.stage+' '+s.scenario);if(d.category==='priority'&&action.startsWith('uuid:'))this.attempted.add(s.turn+'/'+action.slice(5));report.zoneWitness=this.witness;report.lastDecision={stage:this.stage,category:d.category,turn:s.turn,phase:s.phase,prompt:s.scenario,action,label:s.actions.find(a=>a.id===action)?.label,...(['ability','choice'].includes(d.category)?{options:s.actions.map(a=>({id:a.id,label:a.label}))}:{})};this.trace.push(report.lastDecision);fs.writeFileSync(path.join(report.root,'zone-progress.json'),JSON.stringify({actions:report.actions,trace:this.trace}));await submit(s,action);
  return false;
 }
}
