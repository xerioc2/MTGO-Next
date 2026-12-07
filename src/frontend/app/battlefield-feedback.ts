import {signal} from '@angular/core';import {Snapshot} from './models';import {VisualPreferences} from './visual-preferences';
import {RecentEvent,snapshotEvents} from './battlefield-presentation';
interface Move {id:string;from:DOMRect;preview:HTMLElement;owner:string;zone:string;}
/** Decorative feedback only. Accepted snapshots and legal controls are never queued behind it. */
export class BattlefieldFeedback {
 readonly activity=signal<string[]>([]);readonly recent=signal<RecentEvent[]>([]);readonly pulses=signal<string[]>([]);private moves:Move[]=[];private ghosts=new Set<HTMLElement>();private timer?:ReturnType<typeof setTimeout>;private preferences?:VisualPreferences;
 enabled(p:VisualPreferences){return p.motion!=='off'&&!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
 prepare(previous:Snapshot|null,next:Snapshot,p:VisualPreferences){
  this.preferences=p;this.moves=[];for(const ghost of this.ghosts)ghost.remove();this.ghosts.clear();if(!previous||previous.gameId!==next.gameId||previous.engine?.sessionId!==next.engine?.sessionId){this.clear();return;}
  const events=snapshotEvents(previous,next);if(events.length)this.recent.update(old=>[...old,...events].slice(-24));
  const activity:string[]=[];for(const player of next.players){const old=previous.players.find(v=>v.id===player.id);if(old&&old.life!==player.life)activity.push((player.id===next.players[0].id?'Your life':player.name+' life')+': '+old.life+' → '+player.life);}
  const exited=previous.stack.filter(v=>!next.stack.some(n=>n.id===v.id));if(exited.length)activity.push('Stack updated · '+exited.map(v=>v.label).join(', '));
  const changedZones=(next.zones??[]).filter(z=>!z.id&&(previous.zones??[]).some(old=>old.owner===z.owner&&old.name===z.name&&old.count!==z.count)).map(z=>z.owner+'/'+z.name);
  if(events.length||activity.length||changedZones.length){this.activity.set(activity.slice(0,3));this.pulses.set([...new Set([...changedZones,...events.filter(e=>e.zone).map(e=>(e.owner??'')+'/'+e.zone)])]);clearTimeout(this.timer);this.timer=setTimeout(()=>{this.activity.set([]);this.pulses.set([]);},1800);}
  if(!this.enabled(p)||p.quality==='low'||typeof document==='undefined')return;
  const stage=document.querySelector('.battlefield-stage');if(!stage)return;const before=new Map(previous.cards.map(c=>[c.id,c]));
  const nodes=new Map<string,HTMLElement>();stage.querySelectorAll<HTMLElement>('mtgo-game-card [data-object-id]').forEach(node=>nodes.set(node.dataset.objectId!,node.closest('mtgo-game-card') as HTMLElement));
  for(const card of next.cards){if(!card.visible||card.zone==='revealed')continue;const linked=card.nativeParentId?previous.cards.filter(c=>c.visible&&(c.nativeParentId??c.id)===card.nativeParentId):[];const old=before.get(card.id)??(linked.length===1&&next.cards.filter(c=>(c.nativeParentId??c.id)===card.nativeParentId).length===1?linked[0]:undefined);if(old&&!old.visible)continue;
   if(old&&(old.zone!==card.zone||old.controller!==card.controller)){const node=nodes.get(old.id);if(node)this.moves.push({id:card.id,from:node.getBoundingClientRect(),preview:node.cloneNode(true) as HTMLElement,owner:card.zone==='battlefield'?card.controller:card.owner,zone:card.zone});}
   if(this.moves.length>=(p.quality==='high'?12:6))break;
  }
 }
 flush(){const p=this.preferences,moves=this.moves;this.moves=[];if(!p||!this.enabled(p))return;const stage=document.querySelector('.battlefield-stage');if(!stage)return;
  const nodes=new Map<string,HTMLElement>();stage.querySelectorAll<HTMLElement>('mtgo-game-card [data-object-id]').forEach(node=>nodes.set(node.dataset.objectId!,node.closest('mtgo-game-card') as HTMLElement));
  for(const move of moves){const node=nodes.get(move.id)??Array.from(stage.querySelectorAll<HTMLElement>('[data-zone-owner][data-zone]')).find(n=>n.dataset.zoneOwner===move.owner&&n.dataset.zone===move.zone);if(!node)continue;const end=node.getBoundingClientRect();if(!end.width||!end.height)continue;const ghost=move.preview;
   ghost.classList.add('card-motion-ghost');ghost.setAttribute('aria-hidden','true');ghost.setAttribute('inert','');ghost.dataset.motionKind='zone';
   for(const element of [ghost,...Array.from(ghost.querySelectorAll<HTMLElement>('*'))]){for(const attribute of ['data-object-id','data-card-action','data-action-id','data-command-action-id','id'])element.removeAttribute(attribute);element.setAttribute('tabindex','-1');}
   Object.assign(ghost.style,{position:'fixed',left:end.left+'px',top:end.top+'px',width:end.width+'px',height:end.height+'px',pointerEvents:'none',zIndex:'80',margin:'0'});ghost.style.setProperty('--card-scale',getComputedStyle(node).getPropertyValue('--card-scale'));
   document.body.append(ghost);this.ghosts.add(ghost);const clean=()=>{ghost.remove();this.ghosts.delete(ghost);};
   if(typeof ghost.animate!=='function'){clean();continue;}const animation=ghost.animate([{transform:`translate(${move.from.left-end.left}px,${move.from.top-end.top}px)`,opacity:.7},{transform:'translate(0,0)',opacity:0}],{duration:160*p.speed,easing:'cubic-bezier(.2,.7,.2,1)'});animation.onfinish=animation.oncancel=clean;
  }
 }
 clear(){this.moves=[];for(const ghost of this.ghosts)ghost.remove();this.ghosts.clear();this.activity.set([]);this.recent.set([]);this.pulses.set([]);clearTimeout(this.timer);}
}
