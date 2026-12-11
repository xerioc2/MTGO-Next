import {Injectable,signal} from '@angular/core';
import {TableLayout} from './battlefield-layout';

export interface VisualPreferences {
  playmat:'night'|'slate'|'ember'|'parchment'|'classic'|'forest'|'arcane'|'obsidian'|'competitive'|'custom';customId:string;fit:'cover'|'contain'|'repeat';x:number;y:number;dim:number;blur:number;
  boardSize:number;handSize:number;railWidth:number;motion:'system'|'on'|'off';speed:number;quality:'low'|'balanced'|'high';artwork:'off'|'local';cacheMb:number;
  landLayout:'spread'|'overlap';handLayout:'fanned'|'spread';groupCards:boolean;zoneDisplay:'compact'|'expanded';panelMode:'context'|'expanded';shortcuts:boolean;recentEvents:boolean;
  sound:boolean;volume:number;
  tableLayout:TableLayout;fullActionLabels:boolean;sleeve:'sigil'|'lattice'|'sunset';avatar:'compass'|'leaf'|'spark'|'crown';
}
export const visualDefaults:VisualPreferences={playmat:'classic',customId:'',fit:'cover',x:50,y:50,dim:20,blur:0,boardSize:110,handSize:120,railWidth:280,motion:'system',speed:1,quality:'balanced',artwork:'off',cacheMb:128,landLayout:'overlap',handLayout:'fanned',groupCards:true,zoneDisplay:'compact',panelMode:'context',shortcuts:true,recentEvents:false,sound:false,volume:.35,tableLayout:'natural-grouped',fullActionLabels:false,sleeve:'sigil',avatar:'compass'};
const clamp=(value:unknown,min:number,max:number,fallback:number)=>typeof value==='number'&&Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
export function sanitizeVisual(value:Partial<VisualPreferences>):VisualPreferences{
  const d=visualDefaults;
  return {playmat:['night','slate','ember','parchment','classic','forest','arcane','obsidian','competitive','custom'].includes(value.playmat??'')?value.playmat!:d.playmat,customId:typeof value.customId==='string'&&/^[a-z0-9-]{0,80}$/i.test(value.customId)?value.customId:'',fit:['cover','contain','repeat'].includes(value.fit??'')?value.fit!:d.fit,
    x:clamp(value.x,0,100,d.x),y:clamp(value.y,0,100,d.y),dim:clamp(value.dim,0,85,d.dim),blur:clamp(value.blur,0,6,d.blur),boardSize:clamp(value.boardSize,75,135,d.boardSize),handSize:clamp(value.handSize,80,140,d.handSize),railWidth:clamp(value.railWidth,260,400,d.railWidth),
    motion:['system','on','off'].includes(value.motion??'')?value.motion!:d.motion,speed:clamp(value.speed,.5,2,d.speed),quality:['low','balanced','high'].includes(value.quality??'')?value.quality!:d.quality,artwork:value.artwork==='local'?'local':'off',cacheMb:clamp(value.cacheMb,16,512,d.cacheMb),
    landLayout:value.landLayout==='overlap'?'overlap':value.landLayout==='spread'?'spread':d.landLayout,handLayout:value.handLayout==='spread'?'spread':'fanned',groupCards:typeof value.groupCards==='boolean'?value.groupCards:d.groupCards,zoneDisplay:value.zoneDisplay==='expanded'?'expanded':'compact',panelMode:value.panelMode==='expanded'?'expanded':'context',shortcuts:value.shortcuts!==false,recentEvents:value.recentEvents===true,sound:value.sound===true,volume:clamp(value.volume,0,1,d.volume),tableLayout:['natural-grouped','natural','types','competitive'].includes(value.tableLayout??'')?value.tableLayout!:d.tableLayout,fullActionLabels:value.fullActionLabels===true,sleeve:['sigil','lattice','sunset'].includes(value.sleeve??'')?value.sleeve!:d.sleeve,avatar:['compass','leaf','spark','crown'].includes(value.avatar??'')?value.avatar!:d.avatar};
}
@Injectable({providedIn:'root'})
export class VisualPreferencesStore {
  readonly value=signal(this.load());
  private load(){try{return sanitizeVisual({...visualDefaults,boardSize:Number(localStorage.getItem('mtgo-scale')??visualDefaults.boardSize),...JSON.parse(localStorage.getItem('mtgo-visual-v1')??'{}')});}catch{return {...visualDefaults};}}
  update(patch:Partial<VisualPreferences>){const next=sanitizeVisual({...this.value(),...patch});this.value.set(next);localStorage.setItem('mtgo-visual-v1',JSON.stringify(next));}
  reset(){this.update({...visualDefaults});}
}
