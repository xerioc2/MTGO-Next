import {Injectable,signal} from '@angular/core';

export interface VisualPreferences {
  playmat:'night'|'slate'|'ember'|'parchment'|'custom';customId:string;fit:'cover'|'contain'|'repeat';x:number;y:number;dim:number;blur:number;
  boardSize:number;handSize:number;railWidth:number;motion:'system'|'on'|'off';speed:number;quality:'low'|'balanced'|'high';artwork:'off'|'local';cacheMb:number;
}
export const visualDefaults:VisualPreferences={playmat:'night',customId:'',fit:'cover',x:50,y:50,dim:35,blur:0,boardSize:100,handSize:110,railWidth:300,motion:'system',speed:1,quality:'balanced',artwork:'off',cacheMb:128};
const clamp=(value:unknown,min:number,max:number,fallback:number)=>typeof value==='number'&&Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
export function sanitizeVisual(value:Partial<VisualPreferences>):VisualPreferences{
  const d=visualDefaults;
  return {playmat:['night','slate','ember','parchment','custom'].includes(value.playmat??'')?value.playmat!:d.playmat,customId:typeof value.customId==='string'&&/^[a-z0-9-]{0,80}$/i.test(value.customId)?value.customId:'',fit:['cover','contain','repeat'].includes(value.fit??'')?value.fit!:d.fit,
    x:clamp(value.x,0,100,d.x),y:clamp(value.y,0,100,d.y),dim:clamp(value.dim,0,85,d.dim),blur:clamp(value.blur,0,6,d.blur),boardSize:clamp(value.boardSize,75,135,d.boardSize),handSize:clamp(value.handSize,80,140,d.handSize),railWidth:clamp(value.railWidth,260,400,d.railWidth),
    motion:['system','on','off'].includes(value.motion??'')?value.motion!:d.motion,speed:clamp(value.speed,.5,2,d.speed),quality:['low','balanced','high'].includes(value.quality??'')?value.quality!:d.quality,artwork:value.artwork==='local'?'local':'off',cacheMb:clamp(value.cacheMb,16,512,d.cacheMb)};
}
@Injectable({providedIn:'root'})
export class VisualPreferencesStore {
  readonly value=signal(this.load());
  private load(){try{return sanitizeVisual({...visualDefaults,boardSize:Number(localStorage.getItem('mtgo-scale')??100),...JSON.parse(localStorage.getItem('mtgo-visual-v1')??'{}')});}catch{return {...visualDefaults};}}
  update(patch:Partial<VisualPreferences>){const next=sanitizeVisual({...this.value(),...patch});this.value.set(next);localStorage.setItem('mtgo-visual-v1',JSON.stringify(next));}
  reset(){this.update({...visualDefaults});}
}
