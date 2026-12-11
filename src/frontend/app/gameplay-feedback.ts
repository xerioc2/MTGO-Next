import {signal} from '@angular/core';import {Snapshot} from './models';import {VisualPreferences} from './visual-preferences';
import {RecentEvent,snapshotEvents} from './battlefield-presentation';
import {EffectAnchor,GameplayEffect,cardPresentationKey,gameplayEffects,samePresentationGame} from './gameplay-effects';
interface PendingEffect {cue:GameplayEffect;from?:DOMRect;}
interface ActiveEffect {cue:GameplayEffect;animation?:Animation;timer:ReturnType<typeof setTimeout>;}
/** Bounded inert decoration. The native snapshot and live hit targets never wait for it. */
export class BattlefieldFeedback {
 readonly activity=signal<string[]>([]);readonly recent=signal<RecentEvent[]>([]);readonly pulses=signal<string[]>([]);
 private pending:PendingEffect[]=[];private active=new Map<HTMLElement,ActiveEffect>();private timer?:ReturnType<typeof setTimeout>;private preferences?:VisualPreferences;
 enabled(p:VisualPreferences){return p.motion!=='off'&&!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)&&!(typeof document!=='undefined'&&document.hidden);}
 prepare(previous:Snapshot|null,next:Snapshot,p:VisualPreferences):GameplayEffect[]{
  this.preferences=p;this.pending=[];
  if(!samePresentationGame(previous,next)){this.clear();return [];}
  if(!previous||next.sequence<=previous.sequence)return [];
  if(next.connection!=='connected'){this.cancelEffects();return [];}
  for(const [node,a]of this.active){const c=a.cue.object?next.cards.find(c=>c.id===a.cue.object):null,player=a.cue.player?next.players.find(p=>p.id===a.cue.player):null;
   if(a.cue.object&&(!c?.visible||cardPresentationKey(c)!==a.cue.expected)||a.cue.player&&player?.life!==a.cue.value)this.remove(node);
  }
  const events=snapshotEvents(previous,next);if(events.length)this.recent.update(old=>[...old,...events].slice(-24));
  const cues=gameplayEffects(previous,next),activity=cues.filter(c=>c.kind==='life'||c.kind==='stack'||c.kind==='shuffle').map(c=>c.player?`${next.players.find(p=>p.id===c.player)?.name??'Player'} · ${c.text}`:c.text);
  const changed=next.zones.filter(z=>!z.id&&previous.zones.some(old=>old.owner===z.owner&&old.name===z.name&&old.count!==z.count)).map(z=>z.owner+'/'+z.name);
  if(events.length||activity.length||changed.length){this.activity.set(activity.slice(0,3));this.pulses.set([...new Set([...changed,...events.filter(e=>e.zone).map(e=>(e.owner??'')+'/'+e.zone)])]);clearTimeout(this.timer);this.timer=setTimeout(()=>{this.activity.set([]);this.pulses.set([]);},1800);}
  if(!this.enabled(p)||p.quality==='low'){this.cancelEffects();return cues;}
  const stage=typeof document!=='undefined'?document.querySelector('.battlefield-stage'):null;if(!stage)return cues;
  const nodes=this.nodes(stage);
  this.pending=cues.slice(0,p.quality==='high'?18:12).map(cue=>({cue,from:cue.from?this.rectangle(this.resolve(cue.from,stage,nodes),stage)??undefined:undefined}));
  return cues;
 }
 private nodes(stage:Element){const nodes=new Map<string,HTMLElement>();for(const el of Array.from(stage.querySelectorAll<HTMLElement>('[data-object-id]')).slice(0,1600))if(!nodes.has(el.dataset.objectId!))nodes.set(el.dataset.objectId!,el);return nodes;}
 private resolve(a:EffectAnchor,stage:Element,nodes:Map<string,HTMLElement>):HTMLElement|null {
  if(a.object&&nodes.has(a.object))return nodes.get(a.object)!;
  if(a.area==='phase')return document.querySelector<HTMLElement>('.phase-track');
  if(a.area)return stage.querySelector<HTMLElement>(a.area==='stack'?'.stack-panel':'.decision-controls');
  return Array.from(stage.querySelectorAll<HTMLElement>('[data-zone-owner][data-zone]')).find(n=>n.dataset.zoneOwner===a.owner&&n.dataset.zone===a.zone)??null;
 }
 private rectangle(node:HTMLElement|null,stage:Element):DOMRect|null {
  if(!node)return null;const r=node.getBoundingClientRect(),s=stage.getBoundingClientRect();let l=Math.max(r.left,s.left,0),t=Math.max(r.top,s.top,0),right=Math.min(r.right,s.right,innerWidth),bottom=Math.min(r.bottom,s.bottom,innerHeight);
  for(let p=node.parentElement;p&&p!==stage;p=p.parentElement){const style=getComputedStyle(p);if(/hidden|clip|auto|scroll/.test(style.overflow+style.overflowX+style.overflowY)){const b=p.getBoundingClientRect();l=Math.max(l,b.left);t=Math.max(t,b.top);right=Math.min(right,b.right);bottom=Math.min(bottom,b.bottom);}}
  return right-l>=4&&bottom-t>=4?new DOMRect(l,t,right-l,bottom-t):null;
 }
 flush(preferences?:VisualPreferences){
  const p=preferences??this.preferences;if(!p)return;this.preferences=p;
  const stage=typeof document!=='undefined'?document.querySelector('.battlefield-stage'):null;
  if(!stage||!this.enabled(p)||p.quality==='low'){this.cancelEffects();return;}
  const pending=this.pending;this.pending=[];if(!pending.length)return;const nodes=this.nodes(stage);
  for(const {cue,from}of pending){
   const target=this.rectangle(this.resolve(cue.to,stage,nodes),stage)??(cue.kind==='depart'?from:null);if(!target)continue;
   for(const [node,a]of this.active)if(cue.object&&a.cue.object===cue.object&&a.cue.kind===cue.kind)this.remove(node);
   while(this.active.size>=18)this.remove(this.active.keys().next().value!);
   const ghost=document.createElement('div');ghost.className='gameplay-effect card-motion-ghost fx-'+cue.kind;ghost.dataset.fxKind=cue.kind;ghost.setAttribute('aria-hidden','true');ghost.setAttribute('inert','');ghost.tabIndex=-1;
   const label=document.createElement('span');label.textContent=cue.text;ghost.append(label);
   if(cue.kind==='shuffle'||cue.kind==='draw'){for(let i=0;i<3;i++){const back=document.createElement('i');back.className='library-motion-back';back.textContent='N';back.style.setProperty('--back-index',String(i));ghost.append(back);}}
   const flight=!!from&&['move','attach','detach','combat'].includes(cue.kind),width=flight?Math.min(110,Math.max(56,target.width)):Math.min(230,Math.max(80,target.width));
   const x=target.left+target.width/2,y=target.top+target.height/2;
   Object.assign(ghost.style,{position:'fixed',left:Math.max(5,Math.min(innerWidth-width-5,x-width/2))+'px',top:Math.max(5,Math.min(innerHeight-60,y-24))+'px',width:width+'px',pointerEvents:'none',zIndex:'85'});
   document.body.append(ghost);const timer=setTimeout(()=>this.remove(ghost),850*p.speed+100);const active:ActiveEffect={cue,timer};this.active.set(ghost,active);
   if(typeof ghost.animate!=='function'){this.remove(ghost);continue;}
   const dx=flight&&from?from.left+from.width/2-x:0,dy=flight&&from?from.top+from.height/2-y:0;
   const frames=flight?[{transform:`translate(${dx}px,${dy}px) scale(.75)`,opacity:0},{opacity:.95,offset:.2},{transform:'translate(0,0) scale(1)',opacity:.9,offset:.75},{transform:'translate(0,0) scale(1.08)',opacity:0}]:[{transform:'translateY(6px) scale(.92)',opacity:0},{transform:'translateY(0) scale(1)',opacity:1,offset:.22},{transform:'translateY(-14px) scale(1.02)',opacity:0}];
   active.animation=ghost.animate(frames,{duration:(cue.kind==='life'||cue.kind==='damage'?650:390)*p.speed,easing:'cubic-bezier(.16,.7,.2,1)'});active.animation.onfinish=active.animation.oncancel=()=>this.remove(ghost);
  }
 }
 private remove(node:HTMLElement){const a=this.active.get(node);if(a){this.active.delete(node);clearTimeout(a.timer);if(a.animation){a.animation.oncancel=null;a.animation.onfinish=null;a.animation.cancel();}}node.remove();}
 cancelEffects(){this.pending=[];for(const node of this.active.keys())this.remove(node);}
 clear(){this.cancelEffects();this.activity.set([]);this.recent.set([]);this.pulses.set([]);clearTimeout(this.timer);}
}
