import {AfterViewInit,ChangeDetectionStrategy,Component,ElementRef,OnDestroy,effect,inject,input,signal} from '@angular/core';
import {ArtworkService,LocalMediaStore,MediaLease} from './local-media';
import {VisualPreferencesStore} from './visual-preferences';

@Component({selector:'mtgo-card-artwork',standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,host:{'[class.has-image]':'asset()!==null'},
  template:`@if(visible()&&asset();as image){<img [src]="image.url" [alt]="label()" loading="lazy" decoding="async" (error)="failed()" />@if(credit()){<small class="artwork-credit">{{image.artist?image.artist+' · ':''}}{{image.source}}</small>}}`,
  styles:`:host{display:block;position:relative;aspect-ratio:63/88;min-width:0}img{display:block;width:100%;height:100%;object-fit:contain}.artwork-credit{display:block;font-size:10px;color:var(--muted);line-height:1.4;margin-top:4px}`})
export class CardArtwork implements AfterViewInit,OnDestroy {
  readonly printingId=input<string|null|undefined>();readonly face=input(0);readonly visible=input(true);readonly label=input('');readonly size=input<'small'|'normal'>('small');readonly credit=input(false);
  readonly asset=signal<MediaLease|null>(null);private readonly ready=signal(false);private observer?:IntersectionObserver;
  private readonly element=inject(ElementRef<HTMLElement>);private readonly artwork=inject(ArtworkService);private readonly media=inject(LocalMediaStore);private readonly preferences=inject(VisualPreferencesStore);
  constructor(){effect(cleanup=>{const id=this.printingId(),visible=this.visible(),face=this.face(),size=this.size();this.media.revision();const provider=this.preferences.value().artwork;
    this.asset.set(null);if(!visible||!id||provider!=='local'||!this.ready())return;let disposed=false,lease:MediaLease|null=null;
    void this.artwork.resolve({printingId:id,face,visible,size}).then(value=>{lease=value;if(disposed)value?.release();else this.asset.set(value);}).catch(()=>this.asset.set(null));cleanup(()=>{disposed=true;lease?.release();});
  });}
  ngAfterViewInit(){if(typeof IntersectionObserver==='undefined'){this.ready.set(true);return;}this.observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){this.ready.set(true);this.observer?.disconnect();}},{rootMargin:'120px'});
    // Empty artwork may be collapsed until loaded. Observe its visible semantic
    // container so that hiding a missing image cannot prevent its first lookup.
    this.observer.observe(this.element.nativeElement.closest('button,article,section')??this.element.nativeElement);
  }
  failed(){this.asset()?.release();this.asset.set(null);}
  ngOnDestroy(){this.observer?.disconnect();}
}
