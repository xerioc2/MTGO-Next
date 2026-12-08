import {Injectable} from '@angular/core';
import {EffectKind,GameplayEffect} from './gameplay-effects';
import {VisualPreferences} from './visual-preferences';

/** Original synthesized UI cues. No files, network, engine objects or game commands. */
@Injectable({providedIn:'root'})
export class GameplaySound {
 private context:AudioContext|null=null;private gesture=false;private last=0;private voices=new Set<OscillatorNode>();
 enabled(p:VisualPreferences){return p.sound&&p.volume>0&&typeof document!=='undefined'&&!document.hidden;}
 unlock(event:{isTrusted:boolean},p:VisualPreferences){if(!event.isTrusted||!this.enabled(p))return;this.gesture=true;this.ensure();}
 private ensure(){if(!this.gesture||typeof AudioContext==='undefined')return null;try{this.context??=new AudioContext();if(this.context.state==='suspended')void this.context.resume().catch(()=>{});return this.context;}catch{return null;}}
 play(cues:GameplayEffect[],p:VisualPreferences){if(!this.enabled(p)||!this.gesture||performance.now()-this.last<180)return;const cue=cues.find(c=>['life','damage','attach','combat'].includes(c.kind))??cues.find(c=>['priority','stack','arrive','move'].includes(c.kind));if(cue)this.tone(cue.kind,p);}
 preview(event:{isTrusted:boolean},p:VisualPreferences){this.unlock(event,p);if(this.enabled(p)&&this.gesture)this.tone('priority',p);}
 private tone(kind:EffectKind,p:VisualPreferences){const c=this.ensure();if(!c||c.state!=='running')return;this.last=performance.now();
  const notes:Partial<Record<EffectKind,number[]>>={priority:[523.25,659.25],attach:[392,523.25],combat:[164.81,220],life:[261.63],damage:[146.83],stack:[440],arrive:[349.23],move:[329.63]};
  for(const [i,hz]of (notes[kind]??[329.63]).entries()){if(this.voices.size>=4)break;const o=c.createOscillator(),g=c.createGain(),start=c.currentTime+i*.055;o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(p.volume*.09,start+.012);g.gain.exponentialRampToValueAtTime(.0001,start+.15);o.connect(g);g.connect(c.destination);this.voices.add(o);o.onended=()=>{this.voices.delete(o);o.disconnect();g.disconnect();};o.start(start);o.stop(start+.16);}
 }
 stop(){for(const o of this.voices)try{o.stop();}catch{}this.voices.clear();}
 dispose(){this.stop();if(this.context)void this.context.close().catch(()=>{});this.context=null;this.gesture=false;}
}
