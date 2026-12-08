import {TestBed} from '@angular/core/testing';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {inspectRaster,validateRaster} from './raster-media';
import {VisualPreferencesStore,sanitizeVisual,visualDefaults} from './visual-preferences';
import {ArtworkService,LocalMediaStore,artworkKey} from './local-media';
import {CardArtwork} from './card-artwork';
import {CardInspection} from './card-inspection';
import {limitedCard} from './limited-card';
import {BattlefieldFeedback} from './battlefield-feedback';
import {Snapshot} from './models';
import {App} from './app';

function png(w:number,h:number){const b=new Uint8Array(33),v=new DataView(b.buffer);b.set([137,80,78,71,13,10,26,10]);v.setUint32(8,13);b.set([73,72,68,82],12);v.setUint32(16,w);v.setUint32(20,h);return b;}
describe('local visual media boundary',()=>{
 beforeEach(()=>{localStorage.clear();TestBed.configureTestingModule({});});
 afterEach(()=>{TestBed.resetTestingModule();vi.restoreAllMocks();vi.unstubAllGlobals();document.querySelector('.battlefield-stage')?.remove();localStorage.clear();});
 it('checks signatures and bounded dimensions before decoding',async()=>{
  expect(inspectRaster(png(630,880))).toEqual({width:630,height:880,type:'image/png'});
  for(const data of [png(8193,1),png(5000,5000),new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')])expect(()=>inspectRaster(data)).toThrow();
  const decode=vi.fn();vi.stubGlobal('createImageBitmap',decode);
  await expect(validateRaster(new Blob([png(8193,1)]))).rejects.toThrow();expect(decode).not.toHaveBeenCalled();
 });
 it('rejects animation and oversized input without allocating decoded pixels',async()=>{
  const b=new Uint8Array(45);b.set(png(2,2));b.set([97,99,84,76],37);expect(()=>inspectRaster(b)).toThrow('still image');
  const file={size:13*1024*1024,arrayBuffer:vi.fn()} as unknown as Blob;await expect(validateRaster(file)).rejects.toThrow('file-size');expect(file.arrayBuffer).not.toHaveBeenCalled();
 });
 it('uses exact printings and faces rather than card names or pool hashes',()=>{
  expect(artworkKey('xmage:M10:146',1)).not.toBe(artworkKey('xmage:2ED:162',1));
  expect(artworkKey('xmage:M10:146',1)).not.toBe(artworkKey('xmage:M10:146',0));
  for(const id of ['Lightning Bolt','p123456','https://example.com/card.png','xmage:M10:bad\n'])expect(()=>artworkKey(id,0)).toThrow();
  expect(()=>artworkKey('xmage:M10:146',2)).toThrow();
  const c=limitedCard({id:'pool-instance-hash',name:'Lightning Bolt',set:'M10',number:'146',types:['INSTANT'],colors:['R'],typeLine:'Instant',rules:[],manaCost:'{R}'});
  expect(c.id).toBe('pool-instance-hash');expect(c.printingId).toBe('xmage:m10:146');expect(artworkKey('xmage:M10:146',0)).toBe(artworkKey('xmage:m10:146',0));
 });
 it('preserves existing menu/scale settings and sanitizes remote providers and hostile sizes',()=>{
  localStorage.setItem('mtgo-scale','115');localStorage.setItem('mtgo-theme','existing-menu');
  const prefs=TestBed.inject(VisualPreferencesStore);expect(prefs.value().boardSize).toBe(115);prefs.update({playmat:'ember',motion:'off'});prefs.reset();
  expect(localStorage.getItem('mtgo-scale')).toBe('115');expect(localStorage.getItem('mtgo-theme')).toBe('existing-menu');
  expect(sanitizeVisual({cacheMb:Infinity,boardSize:-100,customId:'url(http://external)',artwork:'scryfall' as 'local'})).toMatchObject({cacheMb:128,boardSize:75,customId:'',artwork:'off'});
 });
 it('never looks up hidden or disabled images, including an already cached printing',async()=>{
  const prefs=TestBed.inject(VisualPreferencesStore),media=TestBed.inject(LocalMediaStore),lease=vi.spyOn(media,'lease').mockResolvedValue(null),art=TestBed.inject(ArtworkService);
  await art.resolve({printingId:'xmage:M10:146',face:0,visible:true,size:'small'});expect(lease).not.toHaveBeenCalled();prefs.update({artwork:'local'});
  await art.resolve({printingId:'xmage:M10:146',face:0,visible:false,size:'small'});expect(lease).not.toHaveBeenCalled();
  await art.resolve({printingId:'xmage:M10:146',face:0,visible:true,size:'small'});expect(lease).toHaveBeenCalledOnce();
  expect(art.providers.find(p=>p.id==='scryfall')?.available).toBe(false);
 });
 it('releases an asynchronous image when the card becomes hidden before completion',async()=>{
  TestBed.inject(VisualPreferencesStore).update({artwork:'local'});let finish!:(v:any)=>void;const release=vi.fn();
  vi.spyOn(TestBed.inject(ArtworkService),'resolve').mockImplementation(()=>new Promise(resolve=>finish=resolve));
  const f=TestBed.createComponent(CardArtwork);f.componentRef.setInput('printingId','xmage:M10:146');f.detectChanges();await f.whenStable();
  f.componentRef.setInput('visible',false);f.detectChanges();finish({url:'blob:cached',artist:'test',source:'original',release});await Promise.resolve();f.detectChanges();
  expect(f.nativeElement.querySelector('img')).toBeNull();expect(release).toHaveBeenCalledOnce();f.destroy();
 });
 it('bounds concurrent media work and releases a slot after a failure',async()=>{
  const store=TestBed.inject(LocalMediaStore) as any;let active=0,max=0;const release:(()=>void)[]=[];
  const tasks=Array.from({length:7},(_,i)=>store.slot(async()=>{active++;max=Math.max(max,active);await new Promise<void>(r=>release.push(r));active--;if(i===1)throw Error('decode failure');return i;}).catch(()=>-1));
  await Promise.resolve();expect(max).toBe(3);while(release.length){release.shift()!();await Promise.resolve();await Promise.resolve();}
  await expect(Promise.all(tasks)).resolves.toHaveLength(7);expect(max).toBe(3);expect(store.active).toBe(0);
 });
 it('can lazy-load artwork even while its own empty host is collapsed',async()=>{
  let notify!:(rows:any[])=>void,observed:Element|undefined;vi.stubGlobal('IntersectionObserver',class{constructor(callback:(rows:any[])=>void){notify=callback;}observe(element:Element){observed=element;}disconnect(){}});
  TestBed.inject(VisualPreferencesStore).update({artwork:'local'});const resolve=vi.spyOn(TestBed.inject(ArtworkService),'resolve').mockResolvedValue({url:'blob:original',artist:'QA',source:'original',release:vi.fn()});
  const f=TestBed.createComponent(CardArtwork),section=document.createElement('section');section.append(f.nativeElement);document.body.append(section);f.nativeElement.style.display='none';f.componentRef.setInput('printingId','xmage:m10:146');f.detectChanges();expect(observed).toBe(section);expect(resolve).not.toHaveBeenCalled();notify([{isIntersecting:true}]);f.detectChanges();await vi.waitFor(()=>expect(resolve).toHaveBeenCalledOnce());await Promise.resolve();f.detectChanges();expect(f.nativeElement.querySelector('img')).not.toBeNull();f.destroy();section.remove();
 });
 it('rejects a stale playmat lease when a newer selection wins',async()=>{
  const prefs=TestBed.inject(VisualPreferencesStore),store=TestBed.inject(LocalMediaStore);let resolve!:(v:any)=>void;const release=vi.fn();
  vi.spyOn(store,'lease').mockImplementation(()=>new Promise(r=>resolve=r));prefs.update({playmat:'custom',customId:'first'});const old=store.restorePlaymat();prefs.update({playmat:'night'});await store.restorePlaymat();resolve({url:'blob:first',release});await old;
  expect(release).toHaveBeenCalledOnce();expect(store.playmatUrl()).toBeNull();
 });
 it('honors reduced motion even when animations were enabled',()=>{
  vi.stubGlobal('matchMedia',()=>({matches:true}));expect(new BattlefieldFeedback().enabled({...visualDefaults,motion:'on'})).toBe(false);
  vi.stubGlobal('matchMedia',()=>({matches:false}));expect(new BattlefieldFeedback().enabled({...visualDefaults,motion:'off'})).toBe(false);
 });
 it('uses the narrow desktop fullscreen control without requesting browser permissions or gameplay',async()=>{
  const toggleFullscreen=vi.fn(async()=>{}),network=vi.fn();vi.stubGlobal('fetch',network);Object.defineProperty(window,'mtgoDesktop',{configurable:true,value:{playerMode:true,version:'test',repairSession:async()=>{},toggleFullscreen}});
  const f=TestBed.createComponent(App);await f.componentInstance.fullscreen();expect(toggleFullscreen).toHaveBeenCalledOnce();expect(network).not.toHaveBeenCalled();f.destroy();delete window.mtgoDesktop;
 });
 it('keeps motion ghosts inert and independent of the live action hit target',()=>{
  vi.stubGlobal('matchMedia',()=>({matches:false}));const stage=document.createElement('div');stage.className='battlefield-stage';stage.innerHTML='<mtgo-game-card><article data-object-id="card"><button data-card-action="uuid:card">Play</button></article></mtgo-game-card>';document.body.append(stage);
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue(new DOMRect(20,20,96,136));
  vi.stubGlobal('Animation',class{});Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:vi.fn(()=>({onfinish:null,oncancel:null,cancel:vi.fn()}))});
  const card={id:'card',name:'Forest',owner:'you',controller:'you',zone:'hand',visible:true,tapped:false};
  const before={gameId:'game',sequence:1,connection:'connected',players:[{id:'you',name:'You',life:20}],cards:[card],stack:[],zones:[],log:[]} as unknown as Snapshot,next={...before,sequence:2,cards:[{...card,zone:'battlefield'}]};const fx=new BattlefieldFeedback();fx.prepare(before,next,visualDefaults);fx.flush();
  const ghost=document.querySelector<HTMLElement>('.card-motion-ghost');expect(ghost?.hasAttribute('inert')).toBe(true);expect(ghost?.getAttribute('aria-hidden')).toBe('true');expect(ghost?.querySelector('[data-card-action]')).toBeNull();expect(stage.querySelector('button[data-card-action]')?.textContent).toBe('Play');fx.clear();expect(document.querySelector('.card-motion-ghost')).toBeNull();delete (HTMLElement.prototype as any).animate;
 });
 it('loads printed faces through the existing guarded lookup and never fetches hidden identities',async()=>{
  const lookup=vi.fn(async()=>new Response(JSON.stringify({faces:[{name:'Front'},{name:'Back'}]})));vi.stubGlobal('fetch',lookup);
  const f=TestBed.createComponent(CardInspection),card={id:'instance',printingId:'xmage:isd:51',name:'Delver of Secrets',owner:'you',controller:'you',zone:'hand',visible:true,tapped:false};f.componentRef.setInput('card',card);f.detectChanges();await vi.waitFor(()=>expect(f.componentInstance.faces().length).toBe(2));f.detectChanges();
  expect(lookup).toHaveBeenCalledOnce();expect(lookup.mock.calls[0]).toMatchObject(['/api/cards/inspect',{method:'POST',body:JSON.stringify({id:'xmage:isd:51'})}]);expect(f.nativeElement.querySelector('[aria-label="Inspect printed card face"]')).not.toBeNull();
  f.componentRef.setInput('card',{...card,visible:false,name:null});f.detectChanges();expect(f.nativeElement.textContent).not.toContain('Delver');expect(lookup).toHaveBeenCalledOnce();f.destroy();
 });
 it('expands inspection without submitting actions or fetching a second identity',async()=>{
  const lookup=vi.fn(async(_url:unknown)=>new Response(JSON.stringify({faces:[{name:'Forest'}]})));vi.stubGlobal('fetch',lookup);
  const f=TestBed.createComponent(CardInspection);f.componentRef.setInput('card',{id:'native',name:'Forest',printingId:'xmage:m10:247',owner:'you',controller:'you',zone:'battlefield',visible:true,tapped:false});f.componentRef.setInput('pinned',true);f.detectChanges();await f.whenStable();await vi.waitFor(()=>expect(lookup).toHaveBeenCalledOnce());
  f.nativeElement.querySelector('[aria-label="Expand card inspection"]').click();f.detectChanges();expect(f.nativeElement.querySelector('.inspection-expanded')).not.toBeNull();expect(lookup).toHaveBeenCalledOnce();expect(lookup.mock.calls[0][0]).toBe('/api/cards/inspect');
  f.nativeElement.querySelector('[aria-label="Compact card inspection"]').click();f.detectChanges();expect(f.nativeElement.querySelector('.inspection-expanded')).toBeNull();f.destroy();
 });
});
