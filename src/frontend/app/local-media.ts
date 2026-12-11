import {Injectable,inject,signal} from '@angular/core';
import {validateRaster} from './raster-media';
import {VisualPreferencesStore} from './visual-preferences';

export interface MediaEntry {
  key:string;kind:'artwork'|'playmat';name:string;artist:string;source:string;bytes:number;width:number;height:number;used:number;
  blob:Blob;small?:Blob;normal?:Blob;
}
export interface MediaLease {url:string;artist:string;source:string;release:()=>void;}
export interface ArtworkRequest {printingId:string;face:number;visible:boolean;size:'small'|'normal';}
export interface ArtworkProvider {id:string;available:boolean;reason:string;resolve(request:ArtworkRequest):Promise<MediaLease|null>;}
export function artworkKey(printingId:string,face:number){
  if(!/^xmage:[^\s:\u0000-\u001f]{1,24}:[^\s:\u0000-\u001f]{1,80}$/.test(printingId)||!Number.isInteger(face)||face<0||face>1)throw Error('Artwork needs an exact engine printing and printed face.');
  const [,set,number]=printingId.split(':');return 'art:xmage:'+set.toLowerCase()+':'+number+':face:'+face;
}

@Injectable({providedIn:'root'})
export class LocalMediaStore {
  readonly preferences=inject(VisualPreferencesStore);
  readonly revision=signal(0);readonly warning=signal('');readonly playmatUrl=signal<string|null>(null);
  private database?:Promise<IDBDatabase>;private active=0;private waiting:(()=>void)[]=[];
  private urls=new Map<string,{url:string;references:number;used:number;artist:string;source:string}>();
  private matLease?:MediaLease;private matGeneration=0;
  private async slot<T>(work:()=>Promise<T>):Promise<T>{if(this.active>=3)await new Promise<void>(resolve=>this.waiting.push(resolve));else this.active++;try{return await work();}finally{const next=this.waiting.shift();if(next)next();else this.active--;}}
  private db(){return this.database??=new Promise<IDBDatabase>((resolve,reject)=>{
    if(typeof indexedDB==='undefined'){reject(Error('Local image storage is unavailable in this browser.'));return;}
    const open=indexedDB.open('mtgonext-media-v1',1);open.onupgradeneeded=()=>open.result.createObjectStore('media',{keyPath:'key'});open.onsuccess=()=>resolve(open.result);open.onerror=()=>{this.database=undefined;reject(Error('Could not open local image storage.'));};
  });}
  private async transact<T>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await this.db();return new Promise<T>((resolve,reject)=>{const tx=db.transaction('media',mode),request=work(tx.objectStore('media'));let value:T;request.onsuccess=()=>value=request.result;tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(Error('Local image storage could not complete the operation.'));});}
  async entries():Promise<MediaEntry[]>{return this.transact('readonly',store=>store.getAll());}
  async stats(){const entries=await this.entries();return {artwork:entries.filter(e=>e.kind==='artwork').length,artworkBytes:entries.filter(e=>e.kind==='artwork').reduce((n,e)=>n+e.bytes,0),faces:entries.filter(e=>e.kind==='artwork').sort((a,b)=>b.used-a.used).map(({key,name,artist,source,bytes})=>({key,name,artist,source,bytes})),playmats:entries.filter(e=>e.kind==='playmat').map(({blob,small,normal,...e})=>e)};}
  async importPlaymat(file:File){const key=await this.slot(async()=>{const info=await validateRaster(file),key=crypto.randomUUID(),blob=new Blob([file],{type:info.type});await this.transact('readwrite',s=>s.put({key,kind:'playmat',name:file.name.slice(0,160),artist:'',source:'User-imported local playmat',bytes:blob.size,width:info.width,height:info.height,used:Date.now(),blob} satisfies MediaEntry));await this.prunePlaymats(key);return key;});this.preferences.update({playmat:'custom',customId:key});await this.restorePlaymat();this.revision.update(n=>n+1);return key;}
  async importArtwork(file:File,printingId:string,face:number,artist='',source='User-provided image'){
    const key=artworkKey(printingId,face);return this.slot(async()=>{const info=await validateRaster(file,8*1024*1024),bitmap=await createImageBitmap(file);
      const resize=async(width:number)=>{const scale=Math.min(1,width/bitmap.width),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not prepare the card image.')),'image/webp',.96));};
      let small:Blob,normal:Blob;try{small=await resize(240);normal=await resize(768);}finally{bitmap.close();}
      const blob=new Blob([file],{type:info.type});await this.transact('readwrite',s=>s.put({key,kind:'artwork',name:file.name.slice(0,160),artist:artist.trim().slice(0,200),source:source.trim().slice(0,240)||'User-provided image',bytes:blob.size+small.size+normal.size,width:info.width,height:info.height,used:Date.now(),blob,small,normal} satisfies MediaEntry));
      this.preferences.update({artwork:'local'});await this.pruneArtwork();this.invalidate(key);this.revision.update(n=>n+1);
    });
  }
  async lease(key:string,size:'small'|'normal'|'original'='original'):Promise<MediaLease|null>{
    const cacheKey=key+'|'+size;let value=this.urls.get(cacheKey);
    if(!value){const entry=await this.slot(()=>this.transact<MediaEntry|undefined>('readonly',s=>s.get(key)));if(!entry)return null;value=this.urls.get(cacheKey);if(!value){value={url:URL.createObjectURL(size==='small'?entry.small??entry.blob:size==='normal'?entry.normal??entry.blob:entry.blob),references:0,used:Date.now(),artist:entry.artist,source:entry.source};this.urls.set(cacheKey,value);}
      // Cache accounting is local metadata only, never a game-state update.
      if(Date.now()-entry.used>10000)void this.transact('readwrite',s=>s.put({...entry,used:Date.now()})).catch(()=>{});
    }
    value.references++;value.used=Date.now();let released=false;const current=value;
    return {url:value.url,artist:value.artist,source:value.source,release:()=>{if(released)return;released=true;current.references--;this.trimUrls();}};
  }
  private invalidate(key:string){for(const [k,v] of this.urls)if(k.startsWith(key+'|')){URL.revokeObjectURL(v.url);this.urls.delete(k);}}
  private trimUrls(){const unused=[...this.urls.entries()].filter(([,v])=>v.references===0).sort((a,b)=>a[1].used-b[1].used);while(unused.length>12){const [key,value]=unused.shift()!;URL.revokeObjectURL(value.url);this.urls.delete(key);}}
  async clearArtwork(){for(const entry of await this.entries())if(entry.kind==='artwork'){await this.transact('readwrite',s=>s.delete(entry.key));this.invalidate(entry.key);}this.revision.update(n=>n+1);}
  async removeArtwork(key:string){const match=/^art:(xmage:[^:]+:[^:]+):face:([01])$/.exec(key);if(!match||artworkKey(match[1],Number(match[2]))!==key)throw Error('Invalid exact artwork face.');await this.transact('readwrite',s=>s.delete(key));this.invalidate(key);this.revision.update(n=>n+1);}
  async removePlaymat(key:string){if(!/^[a-z0-9-]{1,80}$/i.test(key))throw Error('Invalid local playmat identifier.');await this.transact('readwrite',s=>s.delete(key));this.invalidate(key);if(this.preferences.value().customId===key){this.preferences.update({playmat:'classic',customId:''});this.matLease?.release();this.matLease=undefined;this.playmatUrl.set(null);}this.revision.update(n=>n+1);}
  async restorePlaymat(){const generation=++this.matGeneration;this.matLease?.release();this.matLease=undefined;this.playmatUrl.set(null);const p=this.preferences.value();if(p.playmat!=='custom'||!p.customId)return;try{const lease=await this.lease(p.customId)??undefined;if(generation!==this.matGeneration){lease?.release();return;}this.matLease=lease;this.playmatUrl.set(lease?.url??null);if(!lease)this.warning.set('The imported playmat is unavailable. The default table is shown.');}catch(e){if(generation===this.matGeneration)this.warning.set((e as Error).message);}}
  async pruneArtwork(){let total=0;const entries=(await this.entries()).filter(e=>e.kind==='artwork').sort((a,b)=>b.used-a.used);for(const entry of entries){total+=entry.bytes;if(total>this.preferences.value().cacheMb*1024*1024){await this.transact('readwrite',s=>s.delete(entry.key));this.invalidate(entry.key);}}this.revision.update(n=>n+1);}
  private async prunePlaymats(keep:string){let total=0,count=0;const entries=(await this.entries()).filter(e=>e.kind==='playmat').sort((a,b)=>Number(b.key===keep)-Number(a.key===keep)||b.used-a.used);for(const entry of entries){total+=entry.bytes;count++;if(total>48*1024*1024||count>4)await this.transact('readwrite',s=>s.delete(entry.key));}}
}

@Injectable({providedIn:'root'})
export class ArtworkService {
  private readonly media=inject(LocalMediaStore);private readonly settings=inject(VisualPreferencesStore);
  readonly providers:readonly ArtworkProvider[]=[
    {id:'local',available:true,reason:'Images you have permission to use, stored only on this computer.',resolve:r=>this.media.lease(artworkKey(r.printingId,r.face),r.size)},
    {id:'scryfall',available:false,reason:'Remote downloads are disabled: permission for this game-client use has not been established.',resolve:async()=>null}
  ];
  async resolve(request:ArtworkRequest){if(!request.visible||this.settings.value().artwork!=='local'||!request.printingId)return null;return this.providers[0].resolve(request);}
}
