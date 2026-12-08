// External QA only. Plans gestures; every response must exist in the current native offer.
import {natural} from './m35-natural-policy.mjs';
const bounceNames=new Set(['Unsummon','Boomerang','Vapor Snag','Fading Hope','Blink of an Eye','Into the Roil','Echoing Truth','Disperse']);
export function commander(p,s,r){
 const d=s.engine.decision,own=s.cards.filter(c=>c.zone==='battlefield'&&c.controller===s.engine.playerId),offered=c=>c&&s.actions.find(a=>a.id==='uuid:'+c.id),host=own.find(c=>c.name==='Balmor, Battlemage Captain');
 if(p.index!==0&&!r.visualCoverage?.commanderReplacement&&d.category==='target'&&/attack|defend/i.test(s.scenario)){
  const blue=r.commanderState?.[0]?.playerId;if((d.selectedObjects?.length??0)===0){const a=s.actions.find(a=>s.players.some(player=>player.id!==blue&&player.id!==s.engine.playerId&&a.id==='uuid:'+player.id));if(a)return {a,amounts:[]};}
 }
 if(p.index===0&&!r.visualCoverage?.commanderReplacement){
  if(d.category==='priority'&&host&&s.stack.length===0){const spell=s.cards.find(c=>c.zone==='hand'&&bounceNames.has(c.name)&&offered(c));if(spell){p.commanderBounce=host.id;return {a:offered(spell),amounts:[]};}}
  if(d.category==='target'&&p.commanderBounce){const a=s.actions.find(a=>a.id==='uuid:'+p.commanderBounce);if(a)return {a,amounts:[]};}
  if(d.category==='question'&&/command zone/i.test(s.scenario))return {a:s.actions.find(a=>a.id==='boolean:true'),amounts:[]};
  if(d.category==='choice'){const a=s.actions.find(a=>/command zone/i.test(a.label));if(a)return {a,amounts:[]};}
 }
 return natural(p,s,r);
}
export function zones(p,s,r){
 const d=s.engine.decision,me=s.engine.playerId,enemy=s.players.find(x=>x.id!==me&&!x.eliminated),c=r.visualCoverage??{},pass=s.actions.find(a=>a.id==='boolean:false'),offered=card=>card&&s.actions.find(a=>a.id==='uuid:'+card.id),own=s.cards.filter(x=>x.zone==='battlefield'&&x.controller===me),hand=s.cards.filter(x=>x.zone==='hand'&&offered(x)),candidates=[...s.cards,...(d.candidates??[]),...(d.groups??[]).flatMap(g=>g.cards)],byName=(name,cards=hand)=>cards.find(x=>x.name===name&&offered(x));
 p.plan??={tried:new Set(),mana:new Map(),attacked:new Set(),blocked:new Set()};const q=p.plan,key=id=>s.gameId+':'+s.turn+':'+s.phase+':'+id;let a,amounts=[];
 if(s.scenario.includes('Select a starting player'))a=s.actions.find(a=>a.id==='uuid:'+me);
 else if(d.category==='question')a=/command zone|mana pool.*Pass anyway/i.test(s.scenario)?s.actions.find(a=>a.id==='boolean:true'):pass??s.actions[0];
 else if(d.category==='priority'){
  const available=hand.filter(x=>!q.tried.has(key(x.id))),choose=(name,cards=available)=>offered(byName(name,cards));
  a=offered(available.find(x=>x.types?.includes('LAND')));
  if(!a&&s.stack.length===0&&r.replacementExileOnly){a=choose('Rest in Peace')??offered(available.find(x=>x.types?.includes('CREATURE')))??choose('Preordain')??choose('Opt')??choose('Serum Visions')??choose('Consider');}
  if(!a&&s.stack.length===0&&!r.replacementExileOnly){
   if(p.index===0){
    const creatures=own.filter(x=>x.types?.includes('CREATURE')),host=creatures.find(x=>x.name==='Memnite')??creatures[0],attached=host?own.filter(x=>x.attachedTo===host.id):[];
    if(!creatures.length||!c.combatDeath)a=choose('Memnite')??choose('Ornithopter');
    if(!a&&c.combatDeath){
     // External QA: finish the observed attachment purpose before spending the
     // turn cycling every other Equipment. Use only an offered native spell and
     // an actual visible host; the engine still decides costs and legal targets.
     const readyHost=creatures.find(x=>{const attached=own.filter(a=>a.attachedTo===x.id);return attached.filter(a=>a.types?.includes('ARTIFACT')).length>=2&&s.cards.some(a=>a.attachedTo===x.id&&a.visible&&a.types?.includes('ENCHANTMENT'));});
     if(readyHost&&c.foreignAttachment&&!c.bounce){a=choose('Unsummon')??choose('Boomerang');if(a)p.intent={kind:'bounce-host',target:readyHost.id};}
     a??=choose('Memnite')??choose('Bonesplitter')??choose('Short Sword');
     if(!a&&!c.ownershipDifference&&s.cards.some(x=>x.zone==='battlefield'&&x.controller===enemy?.id&&x.types?.includes('CREATURE'))){a=choose('Threads of Disloyalty');if(a)p.intent={kind:'control',target:s.cards.find(x=>x.zone==='battlefield'&&x.controller===enemy?.id&&x.types?.includes('CREATURE')).id};}
     const equipment=own.find(x=>['Bonesplitter','Short Sword'].includes(x.name)&&x.attachedTo!==host?.id&&offered(x)&&!q.tried.has(key(x.id)));
     if(!a&&equipment&&host){a=offered(equipment);p.intent={kind:'equip',target:host.id,source:equipment.id};}
     if(!a&&host&&!attached.some(x=>x.name==='Curiosity')){a=choose('Curiosity');if(a)p.intent={kind:'aura',target:host.id};}
     if(!a&&host&&attached.filter(x=>x.types?.includes('ARTIFACT')).length>=2&&attached.some(x=>x.types?.includes('ENCHANTMENT'))&&c.foreignAttachment&&!c.bounce){a=choose('Unsummon')??choose('Boomerang');if(a)p.intent={kind:'bounce-host',target:host.id};}
    }
    a??=choose('Preordain')??choose('Opt')??choose('Thought Scour');if(a&&/Thought Scour/.test(a.label))p.intent={kind:'mill',target:me};
   }else{
    const opposing=s.cards.filter(x=>x.zone==='battlefield'&&x.controller===enemy?.id&&x.types?.includes('CREATURE')),host=opposing.find(x=>s.cards.filter(z=>z.attachedTo===x.id).length>=2)??opposing.find(x=>x.name==='Memnite')??opposing[0];
    if(!c.combatDeath)a=choose('Doomed Traveler')??choose('Thraben Inspector')??choose('Spirited Companion');
    if(!a&&c.combatDeath){
     if(host&&c.multipleAttachments&&!c.foreignAttachment){a=choose('Pacifism')??choose('Angelic Gift');if(a)p.intent={kind:'foreign-aura',target:host.id};}
     if(!a&&c.bounce&&!c.exile&&host){a=choose('Journey to Nowhere');if(a)p.intent={kind:'exile',target:host.id};}
     if(!a&&c.bounce&&c.exile&&!c.faceDownExile)a=choose('Lantern of Insight')??choose('Pyxis of Pandemonium');
     if(!a&&c.bounce&&c.exile&&own.some(x=>x.name==='Lantern of Insight')){const pyxis=own.find(x=>x.name==='Pyxis of Pandemonium'&&!x.tapped&&offered(x)&&!q.tried.has(key(x.id)));if(pyxis){a=offered(pyxis);p.intent={kind:'pyxis'};}}
     if(!a&&c.bounce&&c.exile&&!c.replacementExile)a=choose('Rest in Peace');
     if(!a&&c.bounce&&c.exile&&own.some(x=>x.name==='Rest in Peace')&&host){a=choose('Journey to Nowhere');if(a)p.intent={kind:'exile',target:host.id};}
     a??=choose('Spirited Companion')??choose('Angelic Gift')??choose('Thraben Inspector')??choose('Doomed Traveler')??choose('Lantern of Insight')??choose('Pyxis of Pandemonium');
     if(a&&a.label.includes('Angelic Gift')&&host)p.intent={kind:'foreign-aura',target:host.id};
    }
   }
  }
  a??=pass;if(a?.id.startsWith('uuid:'))q.tried.add(key(a.id.slice(5)));
 }else if(d.category==='mana'){
  const payment=a=>s.turn+':'+s.scenario+':'+a.id,choices=[...s.actions.filter(a=>a.id.startsWith('mana:')),...own.filter(x=>!x.tapped&&x.types?.includes('LAND')&&offered(x)).map(offered)];a=choices.find(a=>!q.mana.has(payment(a)))??choices.find(a=>(q.mana.get(payment(a))??0)<5)??s.actions.find(a=>a.id==='boolean:true')??pass;if(a&&a!==pass)q.mana.set(payment(a),(q.mana.get(payment(a))??0)+1);
 }else if(d.category==='ability')a=s.actions[0];
 else if(['choice','triggerOrder','pile'].includes(d.category))a=s.actions.find(a=>/top|no|keep/i.test(a.label))??s.actions[0];
 else if(d.category==='sideboard')a=s.actions.find(a=>a.id==='sideboard');
 else if(d.category==='attackers'){const replacement=(r.replacementExileOnly||c.bounce)&&s.cards.some(x=>x.zone==='battlefield'&&x.name==='Rest in Peace')&&!c.replacementExile;if(!c.combatDeath||replacement)a=s.actions.find(a=>a.id.startsWith('uuid:')&&s.cards.some(x=>x.id===a.id.slice(5)&&(replacement?x.types?.includes('CREATURE'):x.name==='Memnite'))&&!q.attacked.has(s.turn+':'+a.id));if(a)q.attacked.add(s.turn+':'+a.id);a??=pass;}
 else if(d.category==='blockers'){const replacement=(r.replacementExileOnly||c.bounce)&&s.cards.some(x=>x.zone==='battlefield'&&x.name==='Rest in Peace')&&!c.replacementExile;if(!c.combatDeath||replacement)a=s.actions.find(a=>a.id.startsWith('uuid:')&&!q.blocked.has(s.turn+':'+a.id)&&s.cards.some(x=>x.id===a.id.slice(5)&&(replacement?x.types?.includes('CREATURE'):['Doomed Traveler','Thraben Inspector'].includes(x.name))));if(a)q.blocked.add(s.turn+':'+a.id);a??=pass;}
 else if(d.category==='target'){
  if((d.selectedObjects?.length??0)>0&&pass)a=pass;
  else if(p.intent?.target)a=s.actions.find(a=>a.id==='uuid:'+p.intent.target);
  if(!a&&/attacker to block/i.test(s.scenario))a=s.actions.find(a=>s.combat?.some(g=>g.attackers.some(id=>a.id==='uuid:'+id)));
  if(!a&&/attack/i.test(s.scenario))a=s.actions.find(a=>a.id==='uuid:'+enemy?.id);
  if(!a&&/discard|scry|bottom|top/i.test(s.scenario))a=offered(candidates.find(x=>x.zone==='hand'&&x.types?.includes('LAND')&&offered(x)))??s.actions.find(a=>a.id.startsWith('uuid:'));
  a??=s.actions.find(a=>a.id.startsWith('uuid:'))??pass;
 }else if(d.category==='amount'){amounts=d.amounts.map(x=>x.min);let left=d.totalMin-amounts.reduce((n,x)=>n+x,0);for(let i=0;i<amounts.length;i++){const n=Math.min(Math.max(0,left),d.amounts[i].max-amounts[i]);amounts[i]+=n;left-=n;}if(left>0)throw Error('Inconsistent native amount constraints');a=s.actions.find(a=>a.id==='amount');}
 else throw Error('Unimplemented external zone QA strategy: '+d.category+' '+s.scenario);
 return {a,amounts};
}
