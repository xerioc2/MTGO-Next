import {ChangeDetectionStrategy,Component,OnInit,output,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import type {MultiplayerLobby} from './multiplayer';

@Component({selector:'mtgo-private-account',standalone:true,imports:[FormsModule],changeDetection:ChangeDetectionStrategy.OnPush,template:`
<section class="account-panel" aria-label="Private server account">
 <h2>Choose server & sign in</h2><p>Your account belongs to this private server. Offline play needs no account.</p>
 @if(servers().length){<label>Remembered account<select aria-label="Remembered private account" (change)="choose($any($event.target).value)"><option value="">Choose an account</option>@for(s of servers();track s.address){<option [value]="s.address">{{s.userName}} · {{s.address}}</option>}</select></label>}
 <label>Server address<input aria-label="Account server address" [(ngModel)]="address" (ngModelChange)="clearTrust()" placeholder="https://127.0.0.1:5443/" maxlength="200" /></label>
 <label>Full server fingerprint<input aria-label="Account server fingerprint" [(ngModel)]="pin" (ngModelChange)="clearTrust()" maxlength="100" autocomplete="off" /></label>
 <button [disabled]="busy()||!address.trim()||!pin.trim()" (click)="review()">Review Account Server</button>
 @if(reviewed()){<p data-account-reviewed>{{reviewed()!.address}}<br /><code>{{reviewed()!.fingerprint}}</code></p><label class="confirm"><input type="checkbox" aria-label="I verified the account server fingerprint" [(ngModel)]="trusted" />I verified this entire fingerprint directly with the host.</label>}
 <label>Username<input aria-label="Private account username" [(ngModel)]="userName" maxlength="32" autocomplete="username" /></label>
 <label>Password<input aria-label="Private account password" [(ngModel)]="password" type="password" maxlength="128" autocomplete="off" /></label>
 <label class="confirm"><input type="checkbox" aria-label="Remember my private account" [(ngModel)]="remember" />Remember my account on this Windows profile. Passwords are never saved.</label>
 <label class="confirm"><input type="checkbox" aria-label="Replace my previous account session" [(ngModel)]="replace" />Replace my previous session if it is still signed in. Its client will lose access; native clocks continue.</label>
 <button class="primary" [disabled]="busy()||!canSend()" (click)="signIn()">Sign In</button>
 <details><summary>Create a private-server account</summary><p>The host must issue a personal enrollment code. Use a unique password of 12–128 characters. No email or external provider is required.</p>
  <label>Display name<input aria-label="Account display name" [(ngModel)]="displayName" maxlength="32" autocomplete="nickname" /></label>
  <label>Host enrollment code<input aria-label="Account enrollment code" [(ngModel)]="code" type="password" maxlength="2048" autocomplete="off" /></label>
  <button [disabled]="busy()||!canSend()||!displayName.trim()||!code.trim()" (click)="register()">Create Account</button>
 </details>
 @if(error()){<p class="error" role="alert">{{error()}}</p>}@if(message()){<p role="status">{{message()}}</p>}
</section>`,styles:`:host{display:block}.account-panel{display:flex;flex-wrap:wrap;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:20px;margin:16px 0}.account-panel h2,.account-panel p,.account-panel details{width:100%;margin:0}.account-panel label{display:flex;flex-direction:column;gap:6px;flex:1;min-width:210px;font-size:12px}.account-panel input,.account-panel select{width:100%;box-sizing:border-box}.account-panel .confirm{flex-direction:row;align-items:center;flex:none;width:100%;min-width:0}.confirm input{width:auto}.account-panel code{overflow-wrap:anywhere;font-size:12px}.account-panel p{color:var(--muted)}.account-panel p.error{color:#f2b5a9}.account-panel details[open]{display:grid;gap:12px}summary{cursor:pointer}`})
export class PrivateAccountComponent implements OnInit {
 readonly signedIn=output<MultiplayerLobby>();readonly busy=signal(false);readonly error=signal('');readonly message=signal('');
 readonly servers=signal<{address:string;fingerprint:string;userName:string}[]>([]);readonly reviewed=signal<{address:string;fingerprint:string}|null>(null);
 address='';pin='';userName='';password='';displayName='';code='';trusted=false;remember=false;replace=false;
 async ngOnInit(){try{this.servers.set(await this.request('/servers'));}catch{}}
 clearTrust(){this.reviewed.set(null);this.trusted=false;}
 choose(address:string){const s=this.servers().find(s=>s.address===address);if(!s)return;this.address=s.address;this.pin=s.fingerprint;this.userName=s.userName;this.password='';this.clearTrust();}
 canSend(){return !!this.reviewed()&&this.trusted&&this.userName.trim().length>=3&&this.password.length>0;}
 private async request(route:string,body?:unknown){const r=await fetch('/api/multiplayer'+route,{method:body?'POST':'GET',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok)throw Error(v.error??'Account request failed. Synchronize without repeating an uncertain request.');return v;}
 async review(){if(this.busy())return;this.busy.set(true);this.error.set('');try{this.reviewed.set(await this.request('/server/review',{protocolVersion:1,address:this.address.trim(),fingerprint:this.pin.replace(/\s/g,'')}));this.trusted=false;}catch(e){this.error.set((e as Error).message);}finally{this.busy.set(false);}}
 private body(){const server=this.reviewed()!;return {protocolVersion:1,address:server.address,fingerprint:server.fingerprint,trustConfirmed:this.trusted,userName:this.userName.trim(),password:this.password};}
 async signIn(){if(this.busy()||!this.canSend())return;this.busy.set(true);this.error.set('');this.message.set('Signing in…');try{const value=await this.request('/accounts/sign-in',{...this.body(),rememberAccount:this.remember,replaceExistingSession:this.replace});this.signedIn.emit(value);this.message.set('');}catch(e){this.error.set((e as Error).message);this.message.set('No sign-in or game decision was automatically repeated.');}finally{this.password='';this.busy.set(false);}}
 async register(){if(this.busy()||!this.canSend()||!this.displayName.trim()||!this.code.trim())return;this.busy.set(true);this.error.set('');try{await this.request('/accounts/register',{...this.body(),code:this.code.trim(),displayName:this.displayName.trim()});this.message.set('Account created. Enter your password again and choose Sign In.');}catch(e){this.error.set((e as Error).message);}finally{this.password='';this.code='';this.busy.set(false);}}
}
