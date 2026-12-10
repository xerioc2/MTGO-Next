import {ChangeDetectionStrategy,Component,OnInit,OnDestroy,signal,input,output} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {LibraryDeck} from './models';
import {CompetitionView,CompetitionSummary,CompetitionResponse,CompetitionPair,bracketRounds,ownEntry} from './competitions-models';
import {TournamentSpectator} from './tournament-spectator';
import {BroadcastSession,BroadcastStatus} from './competitions-models';

@Component({selector:'mtgo-tournaments',standalone:true,imports:[FormsModule,TournamentSpectator],changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./tournaments.html',styleUrl:'./tournaments.css'})
export class Tournaments implements OnInit,OnDestroy{
 readonly clientMode=input(false);readonly play=output<void>();readonly multiplayer=output<void>();readonly deckbuilder=output<void>();
 readonly directory=signal<CompetitionSummary[]>([]);readonly event=signal<CompetitionView|null>(null);readonly decks=signal<LibraryDeck[]>([]);readonly busy=signal(false);readonly error=signal('');readonly notice=signal('');readonly watching=signal<string|null>(null);readonly createOpen=signal(false);
 name='Community Modern';description='';structure='swiss';maximumPlayers=4;rounds=2;winsNeeded=1;automaticRounds=false;roundDelaySeconds=15;broadcastDelaySeconds=0;invitation='';deckId='';viewerName='';reason='';confirmed=false;
 readonly broadcast=signal<BroadcastStatus|null>(null);readonly handConfirm=signal<string[]>([]);
 readonly own=()=>ownEntry(this.event());readonly bracket=()=>this.event()?bracketRounds(this.event()!):[];private timer?:ReturnType<typeof setInterval>;private abort=new AbortController();private selected=sessionStorage.getItem('mtgonext.competition')??'';private refreshing=false;
 async ngOnInit(){await this.refreshDecks();await this.refresh();this.timer=setInterval(()=>void this.refresh(),2500);}
 ngOnDestroy(){this.abort.abort();clearInterval(this.timer);}
 private async request<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api/competitions'+path,{method:body?'POST':'GET',signal:this.abort.signal,...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok)throw Error(v.error??'Tournament access is unavailable. Sign in to the private server.');return v;}
 async refresh(){if(!this.clientMode()||this.refreshing||this.busy())return;this.refreshing=true;try{const d=await this.request<{events:CompetitionSummary[]}>('');if(this.abort.signal.aborted)return;this.directory.set(d.events);if(this.selected){const event=await this.request<CompetitionView>('/'+this.selected);if(this.abort.signal.aborted||event.id!==this.selected)return;this.event.set(event);await this.refreshBroadcast(event.id);}this.error.set('');}catch(e){if(!this.abort.signal.aborted){this.error.set((e as Error).message);this.event.set(null);this.watching.set(null);}}finally{this.refreshing=false;}}
 async refreshDecks(){try{const r=await fetch('/api/decks',{signal:this.abort.signal});if(!r.ok)throw Error('Saved decks are unavailable.');const d=await r.json();this.decks.set(d.decks);if(!this.deckId)this.deckId=d.decks[0]?.id??'';}catch(e){if(!this.abort.signal.aborted)this.error.set((e as Error).message);}}
 async open(id:string){this.selected=id;sessionStorage.setItem('mtgonext.competition',id);this.watching.set(null);this.event.set(null);await this.refresh();}
 async mutate(path:string,body:object){if(this.busy())return;this.busy.set(true);this.error.set('');this.notice.set('');try{const response=await this.request<CompetitionResponse>(path,{id:crypto.randomUUID(),protocolVersion:1,...body});if(this.abort.signal.aborted)return;if(response.event){this.selected=response.event.id;sessionStorage.setItem('mtgonext.competition',response.event.id);this.event.set(response.event);}if(!response.accepted)this.error.set(response.error??'The event changed. Refresh before continuing.');else this.notice.set('Saved to the private server.');return response.accepted;}catch(e){if(!this.abort.signal.aborted)this.error.set((e as Error).message);return false;}finally{this.busy.set(false);}}
 async create(){const accepted=await this.mutate('/create',{name:this.name,description:this.description,format:'Modern',structure:this.structure,maximumPlayers:+this.maximumPlayers,rounds:+this.rounds,winsNeeded:+this.winsNeeded,automaticRounds:this.automaticRounds,roundDelaySeconds:+this.roundDelaySeconds,broadcastDelaySeconds:+this.broadcastDelaySeconds});if(accepted)this.createOpen.set(false);}
 async join(){if(await this.mutate('/join',{invitation:this.invitation.trim()}))this.invitation='';}
 async command(operation:string,subjectId:string|null=null,reason=this.reason,confirmed=this.confirmed){const e=this.event();if(!e)return false;return this.mutate('/control',{competitionId:e.id,expectedRevision:e.revision,operation,subjectId,reason,confirmed});}
 async submitDeck(){const e=this.event(),d=this.decks().find(x=>x.id===this.deckId);if(e&&d)await this.mutate('/deck',{competitionId:e.id,expectedRevision:e.revision,deckId:d.id,deckRevision:d.revision});}
 async playMatch(pair:CompetitionPair){if(await this.command('open-match',pair.id,'',false))this.play.emit();}
 async grant(role:string){if(await this.command(role,null,this.viewerName.trim()))this.viewerName='';}
 async refreshBroadcast(id:string){try{const value=await this.request<BroadcastStatus>('/'+id+'/broadcast/status');if(this.event()?.id===id&&!this.abort.signal.aborted)this.broadcast.set(value);}catch{this.broadcast.set(null);}}
 async openBroadcast(){const e=this.event();if(!e)return;try{if(!window.mtgoDesktop?.openBroadcastWindow)throw Error('The dedicated broadcast window requires the Windows desktop application.');await window.mtgoDesktop.openBroadcastWindow(e.id);}catch(error){this.error.set((error as Error).message);}}
 confirmHand(id:string,checked:boolean){this.handConfirm.update(ids=>checked?[...new Set([...ids,id])]:ids.filter(value=>value!==id));}
 async consentHand(session:BroadcastSession,allow:boolean){const e=this.event();if(!e||!session.gameId||allow&&!this.handConfirm().includes(session.id))return;const accepted=await this.mutate('/'+e.id+'/broadcast/consent',{competitionId:e.id,sessionId:session.id,gameId:session.gameId,allow,confirmed:allow});this.handConfirm.update(ids=>ids.filter(id=>id!==session.id));if(accepted)await this.refreshBroadcast(e.id);}
 myConsent(session:BroadcastSession){const id=this.event()?.entries.find(x=>x.you)?.accountId;return session.players.find(p=>p.accountId===id);}
 winnerName(id:string|null){return this.event()?.entries.find(e=>e.accountId===id)?.name??'Awaiting native result';}
}
