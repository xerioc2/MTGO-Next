// Synthetic regression of the external QA planner, not Magic/card/rules certification.
import assert from 'node:assert/strict';import {zones} from './m361-policy.mjs';
const host={id:'host',name:'Memnite',owner:'you',controller:'you',zone:'battlefield',visible:true,types:['CREATURE']};
const equipment=id=>({id,name:'Bonesplitter',owner:'you',controller:'you',zone:'battlefield',visible:true,types:['ARTIFACT'],attachedTo:id==='unused'?null:'host'});
const aura={id:'aura',name:'Angelic Gift',owner:'other',controller:'other',zone:'battlefield',visible:true,types:['ENCHANTMENT'],attachedTo:'host'};
const spell={id:'bounce',name:'Unsummon',owner:'you',controller:'you',zone:'hand',visible:true,types:['INSTANT']};
const bounce={id:'uuid:bounce',label:'Play / activate Unsummon'},equip={id:'uuid:unused',label:'Play / activate Bonesplitter'},pass={id:'boolean:false',label:'Pass priority'};
const state={gameId:'synthetic-planner-only',turn:5,phase:'Main',scenario:'Priority',players:[{id:'you'},{id:'other'}],engine:{playerId:'you',decision:{category:'priority'}},stack:[],cards:[host,equipment('first'),equipment('second'),equipment('unused'),aura,spell],actions:[bounce,equip,pass]};
const report=()=>({visualCoverage:{combatDeath:true,foreignAttachment:true,multipleEquipment:true}});
const player={index:0},selected=zones(player,state,report());assert.equal(selected.a,bounce);assert.deepEqual(player.intent,{kind:'bounce-host',target:'host'});
assert.equal(zones({index:0},{...state,actions:[equip,pass]},report()).a,equip,'No unoffered spell invented');
assert.equal(zones({index:0},{...state,cards:state.cards.map(c=>c===aura?{...c,attachedTo:'unresolved-other-host'}:c)},report()).a,equip,'No name-based attachment correlation');
console.log('PASS 3 external planner regressions: observed foreign attachment host, native offer gate, unresolved native reference. No game simulated.');
