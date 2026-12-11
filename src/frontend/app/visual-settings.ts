import {Component,OnInit,OnDestroy,inject,input,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {VisualPreferences,VisualPreferencesStore} from './visual-preferences';
import {LocalMediaStore} from './local-media';
import {GameplaySound} from './gameplay-sound';import {tableThemes,tableImage} from './table-themes';
import {LocalArtworkItem,prepareLocalArtwork} from './artwork-batch';

@Component({selector:'mtgo-visual-settings',standalone:true,imports:[FormsModule],templateUrl:'./visual-settings.html',styleUrl:'./visual-settings.css'})
export class VisualSettings implements OnInit,OnDestroy {
  readonly settings=inject(VisualPreferencesStore);readonly media=inject(LocalMediaStore);readonly printingId=input('');
  readonly sound=inject(GameplaySound);
  readonly cacheNotice=signal<{at:string;count:number;backupDirectory:string}|null>(null);readonly cacheNoticeError=signal('');
  readonly stats=signal<{artwork:number;artworkBytes:number;faces?:{key:string;name:string;artist:string;source:string;bytes:number}[];playmats:{key:string;name:string;bytes:number}[]}>({artwork:0,artworkBytes:0,playmats:[]});
  readonly manifestExample=JSON.stringify({version:1,images:[{file:'my-original-bolt.png',printingId:'xmage:2ed:162',face:0,artist:'Your artist credit',source:'Permission to use this image in this client'}]},null,2);
  readonly batch=signal<LocalArtworkItem[]>([]);readonly batchConsent=signal(false);readonly batchProgress=signal(0);readonly batchErrors=signal<string[]>([]);readonly batchRunning=signal(false);readonly batchReview=signal('');private manifestText='';private imageFiles:File[]=[];private cancelBatch=false;
  readonly themes=tableThemes;playmatPreview(){return tableImage(this.settings.value(),this.media.playmatUrl());}
  readonly busy=signal(false);readonly message=signal('');readonly error=signal('');readonly artId=signal('');readonly face=signal(0);readonly artist=signal('');readonly source=signal('User-provided image');
  ngOnInit(){this.artId.set(this.printingId());void this.refresh();void window.mtgoDesktop?.cacheRefreshInfo?.().then(value=>this.cacheNotice.set(value)).catch(()=>this.cacheNoticeError.set('Native cache refresh details are unavailable.'));}
  ngOnDestroy(){this.cancelBatch=true;}
  change<K extends keyof VisualPreferences>(key:K,value:VisualPreferences[K]){this.settings.update({[key]:value});if(key==='playmat'||key==='customId')void this.media.restorePlaymat();}
  number(key:'x'|'y'|'dim'|'blur'|'boardSize'|'handSize'|'railWidth'|'speed'|'cacheMb'|'volume',value:string){this.settings.update({[key]:Number(value)});}
  previewSound(event:Event){this.sound.preview(event,this.settings.value());this.message.set(this.settings.value().sound?'Original sound cue requested. Audio requires an active user gesture and available output.':'Enable sound to preview the original cues.');}
  async refresh(){try{this.stats.set(await this.media.stats());}catch(e){this.error.set((e as Error).message);}}
  async action(work:()=>Promise<unknown>,message:string){if(this.busy())return;this.busy.set(true);this.error.set('');try{await work();await this.refresh();this.message.set(message);}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
  async importMat(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(file)await this.action(()=>this.media.importPlaymat(file),'Playmat saved locally. It was not uploaded.');input.value='';}
  async importArt(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(file)await this.action(()=>this.media.importArtwork(file,this.artId(),this.face(),this.artist(),this.source()),'Artwork saved for this exact printing and face.');input.value='';}
  async importManifest(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];this.error.set('');this.batch.set([]);this.batchConsent.set(false);if(file)try{if(file.size>262144)throw Error('The local artwork manifest must be at most 256 KB.');this.manifestText=await file.text();this.reviewBatch();}catch(e){this.error.set((e as Error).message);}input.value='';}
  selectImages(event:Event){this.imageFiles=Array.from((event.target as HTMLInputElement).files??[]);this.reviewBatch();}
  reviewBatch(){this.batch.set([]);this.batchConsent.set(false);this.batchReview.set('');this.error.set('');if(!this.manifestText||!this.imageFiles.length)return;try{const prepared=prepareLocalArtwork(this.manifestText,this.imageFiles);this.batch.set(prepared);this.batchReview.set(prepared.length+' exact printing faces · '+(prepared.reduce((n,i)=>n+i.file.size,0)/1024/1024).toFixed(1)+' MB original images. Existing faces may be replaced; the cache limit also includes prepared previews.');}catch(e){this.error.set((e as Error).message);}}
  async acquireLocal(){if(this.batchRunning()||this.busy()||!this.batchConsent()||!this.batch().length)return;const items=[...this.batch()];this.cancelBatch=false;this.batchRunning.set(true);this.busy.set(true);this.batchProgress.set(0);this.batchErrors.set([]);try{for(const item of items){if(this.cancelBatch)break;try{await this.media.importArtwork(item.file,item.printingId,item.face,item.artist,item.source);}catch(e){this.batchErrors.update(errors=>[...errors,item.file.name+': '+(e as Error).message]);}this.batchProgress.update(n=>n+1);}await this.refresh();this.message.set((this.cancelBatch?'Local import stopped. ':'Local import finished. ')+this.batchProgress()+' files processed; '+this.batchErrors().length+' errors. Completed images remain in your cache. Nothing was uploaded.');}finally{this.batchRunning.set(false);this.busy.set(false);}}
  stopBatch(){this.cancelBatch=true;this.message.set('Stopping after the current image. Completed images will be preserved.');}
  removeFace(key:string){void this.action(()=>this.media.removeArtwork(key),'The selected exact face was removed. Decks and other images were preserved.');}
  useMat(id:string){this.settings.update({playmat:'custom',customId:id});void this.media.restorePlaymat();}
  removeMat(id:string){void this.action(()=>this.media.removePlaymat(id),'Imported playmat removed.');}
  clearArt(){void this.action(()=>this.media.clearArtwork(),'Local artwork cache cleared. Decks and playmats were preserved.');}
  applyBudget(){void this.action(()=>this.media.pruneArtwork(),'Artwork cache limit applied. Least recently used images were removed where needed.');}
  reset(){this.settings.reset();void this.media.restorePlaymat();this.message.set('Table appearance reset. Imported files and menu theme were preserved.');}
}
