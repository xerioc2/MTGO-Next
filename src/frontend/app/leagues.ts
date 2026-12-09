import {ChangeDetectionStrategy,Component,OnInit,OnDestroy,signal,input,output,computed} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {LibraryDeck} from './models';
import {LeagueView,LeagueSummary,LeagueResponse,LeagueMatch,PlayerProfile,savedCourseDeck} from './leagues-models';

@Component({selector:'mtgo-leagues',standalone:true,imports:[FormsModule],changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./leagues.html',styleUrl:'./leagues.css'})
export class Leagues implements OnInit,OnDestroy {
 readonly clientMode=input(false);readonly play=output<void>();readonly multiplayer=output<void>();readonly deckbuilder=output<void>();
 readonly directory=signal<LeagueSummary[]>([]);readonly league=signal<LeagueView|null>(null);readonly decks=signal<LibraryDeck[]>([]);readonly busy=signal(false);readonly error=signal('');readonly notice=signal('');readonly createOpen=signal(false);readonly profile=signal<PlayerProfile|null>(null);
 readonly shownCourse=computed(()=>this.league()?.course??this.league()?.previousCourses[0]??null);
 readonly currentMatch=computed(()=>this.league()?.matches.find(m=>m.yourMatch&&['offered','starting','playing','review'].includes(m.status))??null);
 name='Community Modern League';season='Winter season';format='Modern';days=30;allowRematches=false;invitation='';deckId='';reason='';confirmed=false;visibility='league';preferredModern=true;
 private selected=sessionStorage.getItem('mtgonext.league')??'';private timer?:ReturnType<typeof setInterval>;private abort=new AbortController();private refreshing=false;private epoch=0;
 async ngOnInit(){await this.refreshDecks();await this.refresh();this.timer=setInterval(()=>void this.refresh(),2500);}
 ngOnDestroy(){this.abort.abort();clearInterval(this.timer);}
 private async request<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api'+path,{method:body?'POST':'GET',signal:this.abort.signal,...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok)throw Error(v.error??'Private league access is unavailable. Sign in to your account.');return v;}
 async refresh(){if(!this.clientMode()||this.refreshing||this.busy())return;this.refreshing=true;const epoch=this.epoch,id=this.selected;try{const d=await this.request<{leagues:LeagueSummary[]}>('/leagues');if(this.abort.signal.aborted||epoch!==this.epoch)return;this.directory.set(d.leagues);if(id){const e=await this.request<LeagueView>('/leagues/'+id);if(this.abort.signal.aborted||epoch!==this.epoch||id!==this.selected)return;this.league.set(e);}this.error.set('');}catch(e){if(!this.abort.signal.aborted&&epoch===this.epoch){this.error.set((e as Error).message);this.league.set(null);this.profile.set(null);}}finally{this.refreshing=false;}}
 async refreshDecks(){try{const d=await this.request<{decks:LibraryDeck[]}>('/decks');this.decks.set(d.decks);if(!this.deckId)this.deckId=d.decks[0]?.id??'';}catch(e){if(!this.abort.signal.aborted)this.error.set((e as Error).message);}}
 async open(id:string){this.epoch++;this.selected=id;sessionStorage.setItem('mtgonext.league',id);this.league.set(null);this.profile.set(null);await this.refresh();}
 async mutate(path:string,body:object){if(this.busy())return false;this.epoch++;this.busy.set(true);this.error.set('');this.notice.set('');try{const r=await this.request<LeagueResponse>(path,{id:crypto.randomUUID(),protocolVersion:1,...body});if(this.abort.signal.aborted)return false;if(r.league){this.selected=r.league.id;sessionStorage.setItem('mtgonext.league',this.selected);this.league.set(r.league);}if(!r.accepted)this.error.set(r.error??'Refresh before continuing.');else this.notice.set('Saved to your private server.');return r.accepted;}catch(e){if(!this.abort.signal.aborted)this.error.set((e as Error).message);return false;}finally{this.busy.set(false);}}
 async create(){const now=Date.now(),end=new Date(now+Number(this.days)*86400000).toISOString();if(await this.mutate('/leagues/create',{name:this.name,format:this.format,seasonName:this.season,registrationOpens:new Date(now-60000).toISOString(),registrationCloses:end,startsAt:new Date(now-60000).toISOString(),endsAt:end,allowRematches:this.allowRematches}))this.createOpen.set(false);}
 async join(){if(await this.mutate('/leagues/join',{invitation:this.invitation.trim()}))this.invitation='';}
 async command(operation:string,subjectId:string|null=null,reason=this.reason,confirmed=this.confirmed){const e=this.league();return e?this.mutate('/leagues/control',{leagueId:e.id,expectedRevision:e.revision,operation,subjectId,reason,confirmed}):false;}
 async startCourse(){const e=this.league(),d=this.decks().find(d=>d.id===this.deckId);if(e&&d)await this.mutate('/leagues/course',{leagueId:e.id,expectedRevision:e.revision,deckId:d.id,deckRevision:d.revision});}
 async playMatch(m:LeagueMatch){if(await this.command('open-match',m.id,'',false))this.play.emit();}
 deckLabel(){const c=this.shownCourse();return c?savedCourseDeck(c,this.decks()):'';}
 async showProfile(id='me'){try{const p=await this.request<PlayerProfile>('/profiles/'+id);if(this.abort.signal.aborted)return;this.profile.set(p);this.visibility=p.visibility;this.preferredModern=p.preferredFormats.includes('Modern');}catch(e){this.profile.set(null);this.error.set((e as Error).message);}}
 async saveProfile(){if(await this.mutate('/profiles',{visibility:this.visibility,preferredFormats:this.preferredModern?['Modern']:[]}))await this.showProfile();}
 time(value:string|null){return value?new Date(value).toLocaleString():'';}
}
