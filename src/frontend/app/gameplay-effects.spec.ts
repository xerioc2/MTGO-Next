import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {Card,Snapshot} from './models';
import {gameplayEffects} from './gameplay-effects';
import {BattlefieldFeedback} from './gameplay-feedback';
import {GameplaySound} from './gameplay-sound';
import {sanitizeVisual,visualDefaults} from './visual-preferences';

const card=(patch:Partial<Card>={}):Card=>({id:'native',name:'Forest',owner:'you',controller:'you',zone:'hand',visible:true,tapped:false,...patch});
const snapshot=(patch:Partial<Snapshot>={}):Snapshot=>({gameId:'game',sequence:1,scenario:'Priority',turn:1,phase:'Main',activePlayer:'you',priorityPlayer:'you',connection:'connected',players:[{id:'you',name:'You',life:20,clockSeconds:1500}],cards:[],zones:[],stack:[],actions:[],log:[],...patch});
const next=(before:Snapshot,patch:Partial<Snapshot>={})=>({...before,sequence:before.sequence+1,...patch});

describe('authorized presentation facts',()=>{
 it('reports only observed counters on the same authorized battlefield object, without inferring an ability or cause',()=>{const before=snapshot({cards:[card({zone:'battlefield',counters:{charge:1}})]}),after=next(before,{cards:[card({zone:'battlefield',counters:{charge:2}})]}),cues=gameplayEffects(before,after).filter(e=>e.kind==='counter');expect(cues).toHaveLength(1);expect(cues[0]).toMatchObject({object:'native',text:'Counters updated',to:{object:'native'}});expect(gameplayEffects(before,next(before,{cards:[card({zone:'battlefield',visible:false,counters:{charge:3}})]})).some(e=>e.kind==='counter')).toBe(false);expect(gameplayEffects(before,next(before,{cards:[card({id:'different',zone:'battlefield',counters:{charge:2}})]})).some(e=>e.kind==='counter')).toBe(false);});
 it('does not animate a counter update from map iteration order alone',()=>{const before=snapshot({cards:[card({zone:'battlefield',counters:{charge:1,loyalty:2}})]});expect(gameplayEffects(before,next(before,{cards:[card({zone:'battlefield',counters:{loyalty:2,charge:1}})]})).some(e=>e.kind==='counter')).toBe(false);});
 it('moves only exact UUIDs or unambiguous explicit native aliases, never duplicate names',()=>{
  const a=snapshot({cards:[card({id:'old'})]});
  const unlinked=gameplayEffects(a,next(a,{cards:[card({id:'new',zone:'battlefield'})]}));
  expect(unlinked.map(e=>e.kind)).toEqual(['arrive']);expect(JSON.stringify(unlinked)).not.toContain('Forest');
  const same=gameplayEffects(a,next(a,{cards:[card({id:'old',zone:'battlefield'})]}));expect(same[0]).toMatchObject({kind:'move',from:{object:'old'},to:{object:'old'}});
  const alias=snapshot({cards:[card({id:'old',nativeParentId:'parent'})]});
  expect(gameplayEffects(alias,next(alias,{cards:[card({id:'new',nativeParentId:'parent',zone:'battlefield'})]}))[0].kind).toBe('move');
  const ambiguous={...alias,cards:[...alias.cards,card({id:'duplicate',nativeParentId:'parent'})]};
  expect(gameplayEffects(ambiguous,next(ambiguous,{cards:[card({id:'new',nativeParentId:'parent',zone:'battlefield'})]}))[0].kind).toBe('arrive');
 });
 it('does not borrow hidden identities, geometry or destination claims',()=>{
  const a=snapshot({cards:[card({zone:'battlefield'})]}),b=next(a,{cards:[card({zone:'exile',visible:false,name:null})]});
  expect(gameplayEffects(a,b)).toEqual([]);
  expect(gameplayEffects(b,next(b,{cards:[card({zone:'hand'})]}))).toEqual([]);
  const disappeared=gameplayEffects(a,next(a));expect(disappeared).toEqual([]);
  const left=gameplayEffects(a,next(a,{cards:[]}));expect(left[0]).toMatchObject({kind:'depart',text:'Left battlefield'});expect(left[0].text).not.toContain('exile');
 });
 it('uses native attachment relationships across controllers and keeps unknown references unresolved',()=>{
  const a=snapshot({cards:[card({zone:'battlefield',controller:'opponent'})]});
  const b=next(a,{cards:[{...a.cards[0],attachedTo:'native-host'}]});
  expect(gameplayEffects(a,b)[0]).toMatchObject({kind:'attach',object:'native',to:{object:'native-host'},text:'Attached'});
  expect(gameplayEffects(b,next(b,{cards:[{...b.cards[0],attachedTo:null}]}))[0].kind).toBe('detach');
  expect(a.cards[0].attachedTo).toBeUndefined();
 });
 it('distinguishes native life deltas from marked damage without inventing causes',()=>{
  const a=snapshot({cards:[card({zone:'battlefield',damage:0})]});
  const b=next(a,{players:[{...a.players[0],life:17}],cards:[{...a.cards[0],damage:2,tapped:true}]});
  const cues=gameplayEffects(a,b);expect(cues.map(e=>[e.kind,e.text])).toEqual([['life','-3 life'],['tap','Tapped'],['damage','+2 marked']]);
  expect(JSON.stringify(cues)).not.toContain('combat damage');
 });
 it('uses new native shuffle/draw prose for anonymous cues without guessing a library or card',()=>{
  const a=snapshot({history:[]}),h={sequence:1,gameId:a.gameId,kind:'game',text:"Player's library is shuffled"};
  const b=next(a,{history:[h]});expect(gameplayEffects(a,b)).toEqual([{kind:'shuffle',text:'Library shuffled',to:{area:'phase'}}]);
  expect(gameplayEffects(b,next(b))).toEqual([]);expect(gameplayEffects(a,next(a,{zones:[{owner:'you',name:'library',count:40}]}))).toEqual([]);
  expect(gameplayEffects(a,next(a,{history:[{...h,text:'Player draws a card'}]}))).toEqual([{kind:'draw',text:'Card draw',to:{area:'phase'}}]);
  expect(gameplayEffects(a,next(a,{history:[{...h,gameId:'foreign'}]}))).toEqual([]);
 });
 it('ignores stale, disconnected and new-session transitions and bounds a large update',()=>{
  const a=snapshot();expect(gameplayEffects(a,a)).toEqual([]);expect(gameplayEffects(a,next(a,{gameId:'different'}))).toEqual([]);
  expect(gameplayEffects(a,next(a,{connection:'disconnected'}))).toEqual([]);
  expect(gameplayEffects(a,next(a,{cards:Array.from({length:80},(_,i)=>card({id:String(i)}))}))).toHaveLength(24);
 });
});

describe('inert animation lifecycle',()=>{
 let fx:BattlefieldFeedback,stage:HTMLElement,animate:ReturnType<typeof vi.fn>;
 beforeEach(()=>{
  vi.useFakeTimers();vi.stubGlobal('matchMedia',()=>({matches:false}));
  stage=document.createElement('div');stage.className='battlefield-stage';stage.innerHTML='<article data-object-id="native"><button data-card-action="uuid:native">Play</button></article>';document.body.append(stage);
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue(new DOMRect(10,10,100,140));
  animate=vi.fn(()=>({onfinish:null,oncancel:null,cancel:vi.fn()}));Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:animate});fx=new BattlefieldFeedback();
 });
 afterEach(()=>{fx.clear();stage.remove();delete (HTMLElement.prototype as any).animate;vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();});
 const transition=()=>{const a=snapshot({cards:[card()]}),b=next(a,{cards:[card({zone:'battlefield'})]});return {a,b};};
 it('keeps compatible movement through clock-only updates but cancels immediately when hidden',()=>{
  const {a,b}=transition();fx.prepare(a,b,visualDefaults);fx.flush();const ghost=document.querySelector('.gameplay-effect');expect(ghost).not.toBeNull();
  const clock=next(b,{players:[{...b.players[0],clockSeconds:1499}]});fx.prepare(b,clock,visualDefaults);expect(document.querySelector('.gameplay-effect')).toBe(ghost);
  fx.prepare(clock,next(clock,{cards:[{...b.cards[0],visible:false,name:null}]}),visualDefaults);expect(document.querySelector('.gameplay-effect')).toBeNull();
 });
 it('honors reduced motion, changed preferences, disconnection and bounded cleanup',()=>{
  const {a,b}=transition();fx.prepare(a,b,visualDefaults);fx.flush({...visualDefaults,motion:'off'});expect(animate).not.toHaveBeenCalled();
  fx.prepare(a,b,visualDefaults);fx.flush();expect(document.querySelector('.gameplay-effect')).not.toBeNull();
  fx.prepare(b,next(b,{connection:'disconnected'}),visualDefaults);expect(document.querySelector('.gameplay-effect')).toBeNull();
  fx.prepare(a,b,visualDefaults);fx.flush();vi.advanceTimersByTime(2000);expect(document.querySelector('.gameplay-effect')).toBeNull();
  vi.stubGlobal('matchMedia',()=>({matches:true}));fx.prepare(a,b,visualDefaults);fx.flush();expect(document.querySelector('.gameplay-effect')).toBeNull();
 });
 it('caps active decorations without modifying live command markup or geometry',()=>{
  const before=snapshot({cards:[]}),after=next(before,{cards:Array.from({length:30},(_,i)=>card({id:'n'+i}))});
  stage.innerHTML=after.cards.map(c=>'<article data-object-id="'+c.id+'"><button data-card-action="uuid:'+c.id+'">Play</button></article>').join('');
  const html=stage.innerHTML;fx.prepare(before,after,{...visualDefaults,quality:'high'});fx.flush();
  expect(document.querySelectorAll('.gameplay-effect')).toHaveLength(18);expect(stage.innerHTML).toBe(html);
  for(const node of Array.from(document.querySelectorAll<HTMLElement>('.gameplay-effect'))){expect(node.hasAttribute('inert')).toBe(true);expect(node.getAttribute('aria-hidden')).toBe('true');expect(node.querySelector('[data-card-action],img,button')).toBeNull();expect(node.style.pointerEvents).toBe('none');}
  expect(stage.querySelector<HTMLElement>('article')!.style.transform).toBe('');
 });
 it('does not animate clipped offscreen endpoints',()=>{
  const {a,b}=transition();vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function(this:HTMLElement){return this===stage?new DOMRect(10,10,100,140):new DOMRect(2000,2000,100,140);});
  fx.prepare(a,b,visualDefaults);fx.flush();expect(animate).not.toHaveBeenCalled();
 });
});

describe('original opt-in sound lifecycle',()=>{
 let sound:GameplaySound,created=vi.fn(()=>{}),oscillators:any[];
 beforeEach(()=>{oscillators=[];created=vi.fn();vi.stubGlobal('AudioContext',class{state='running';currentTime=1;destination={};constructor(){created();}resume=vi.fn(async()=>{});close=vi.fn(async()=>{});createOscillator(){const node={frequency:{value:0},connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null};oscillators.push(node);return node;}createGain(){return {gain:{setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()};}});sound=new GameplaySound();});
 afterEach(()=>{sound.dispose();vi.restoreAllMocks();vi.unstubAllGlobals();});
 it('preserves old preferences and never starts audio by default or from untrusted events',()=>{
  expect(sanitizeVisual({boardSize:120})).toMatchObject({boardSize:120,sound:false,volume:.35});
  sound.unlock({isTrusted:true},visualDefaults);sound.preview({isTrusted:false},{...visualDefaults,sound:true});expect(created).not.toHaveBeenCalled();
  sound.play([{kind:'priority',text:'Your priority',to:{area:'decision'}}],{...visualDefaults,sound:true});expect(created).not.toHaveBeenCalled();
 });
 it('bounds voices and stops on mute/teardown after a trusted preview',()=>{
  const p={...visualDefaults,sound:true};sound.preview({isTrusted:true},p);expect(created).toHaveBeenCalledOnce();expect(oscillators).toHaveLength(2);
  sound.preview({isTrusted:true},p);sound.preview({isTrusted:true},p);expect(oscillators).toHaveLength(4);sound.stop();expect(oscillators.every(o=>o.stop.mock.calls.length===2)).toBe(true);
  sound.preview({isTrusted:true},{...p,sound:false});expect(oscillators).toHaveLength(4);
 });
 it('does not allocate audio while hidden or at zero volume',()=>{
  sound.preview({isTrusted:true},{...visualDefaults,sound:true,volume:0});expect(created).not.toHaveBeenCalled();
  vi.spyOn(document,'hidden','get').mockReturnValue(true);sound.preview({isTrusted:true},{...visualDefaults,sound:true});expect(created).not.toHaveBeenCalled();
 });
});
