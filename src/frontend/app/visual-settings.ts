import {Component,OnInit,inject,input,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {VisualPreferences,VisualPreferencesStore} from './visual-preferences';
import {LocalMediaStore} from './local-media';
import {GameplaySound} from './gameplay-sound';

@Component({selector:'mtgo-visual-settings',standalone:true,imports:[FormsModule],templateUrl:'./visual-settings.html',styleUrl:'./visual-settings.css'})
export class VisualSettings implements OnInit {
  readonly settings=inject(VisualPreferencesStore);readonly media=inject(LocalMediaStore);readonly printingId=input('');
  readonly sound=inject(GameplaySound);
  readonly stats=signal<{artwork:number;artworkBytes:number;playmats:{key:string;name:string;bytes:number}[]}>({artwork:0,artworkBytes:0,playmats:[]});
  readonly busy=signal(false);readonly message=signal('');readonly error=signal('');readonly artId=signal('');readonly face=signal(0);readonly artist=signal('');readonly source=signal('User-provided image');
  ngOnInit(){this.artId.set(this.printingId());void this.refresh();}
  change<K extends keyof VisualPreferences>(key:K,value:VisualPreferences[K]){this.settings.update({[key]:value});if(key==='playmat'||key==='customId')void this.media.restorePlaymat();}
  number(key:'x'|'y'|'dim'|'blur'|'boardSize'|'handSize'|'railWidth'|'speed'|'cacheMb'|'volume',value:string){this.settings.update({[key]:Number(value)});}
  previewSound(event:Event){this.sound.preview(event,this.settings.value());this.message.set(this.settings.value().sound?'Original sound cue requested. Audio requires an active user gesture and available output.':'Enable sound to preview the original cues.');}
  async refresh(){try{this.stats.set(await this.media.stats());}catch(e){this.error.set((e as Error).message);}}
  async action(work:()=>Promise<unknown>,message:string){if(this.busy())return;this.busy.set(true);this.error.set('');try{await work();await this.refresh();this.message.set(message);}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
  async importMat(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(file)await this.action(()=>this.media.importPlaymat(file),'Playmat saved locally. It was not uploaded.');input.value='';}
  async importArt(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(file)await this.action(()=>this.media.importArtwork(file,this.artId(),this.face(),this.artist(),this.source()),'Artwork saved for this exact printing and face.');input.value='';}
  useMat(id:string){this.settings.update({playmat:'custom',customId:id});void this.media.restorePlaymat();}
  removeMat(id:string){void this.action(()=>this.media.removePlaymat(id),'Imported playmat removed.');}
  clearArt(){void this.action(()=>this.media.clearArtwork(),'Local artwork cache cleared. Decks and playmats were preserved.');}
  applyBudget(){void this.action(()=>this.media.pruneArtwork(),'Artwork cache limit applied. Least recently used images were removed where needed.');}
  reset(){this.settings.reset();void this.media.restorePlaymat();this.message.set('Table appearance reset. Imported files and menu theme were preserved.');}
}
