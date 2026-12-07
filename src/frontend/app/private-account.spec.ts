import {TestBed} from '@angular/core/testing';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {PrivateAccountComponent} from './private-account';
import {MultiplayerComponent} from './multiplayer';
afterEach(()=>{TestBed.resetTestingModule();vi.unstubAllGlobals();});
function account(){const c=TestBed.createComponent(PrivateAccountComponent).componentInstance;c.userName='private-player';c.password='a private password';c.address='https://127.0.0.1:5443/';c.pin='a'.repeat(64);return c;}
describe('private account consent and credential handling',()=>{
 it('requires reviewed server identity and explicit trust before sending a password',async()=>{
  const calls:any[]=[];vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{calls.push({url,body:init?.body?JSON.parse(init.body as string):undefined});return new Response(JSON.stringify({address:'https://127.0.0.1:5443/',fingerprint:'a'.repeat(64)}),{status:200});}));const c=account();await c.signIn();expect(calls).toHaveLength(0);await c.review();await c.signIn();expect(calls).toHaveLength(1);expect(calls[0].body).not.toHaveProperty('password');expect(c.trusted).toBe(false);c.clearTrust();expect(c.reviewed()).toBeNull();
 });
 it('clears the password after failure and never repeats an uncertain sign-in',async()=>{
  const fetch=vi.fn(async()=>{throw Error('connection lost');});vi.stubGlobal('fetch',fetch);const c=account();c.reviewed.set({address:c.address,fingerprint:c.pin});c.trusted=true;await c.signIn();expect(fetch).toHaveBeenCalledTimes(1);expect(c.password).toBe('');expect(c.error()).toContain('connection lost');expect(c.busy()).toBe(false);
 });
 it('keeps remember and session replacement explicit and passwords out of local storage',async()=>{
  let body:any;vi.stubGlobal('fetch',vi.fn(async(_url:string,init?:RequestInit)=>{body=JSON.parse(init!.body as string);return new Response(JSON.stringify({identity:{persistentAccount:true}}),{status:200});}));const c=account();c.reviewed.set({address:c.address,fingerprint:c.pin});c.trusted=true;const before=JSON.stringify(localStorage);await c.signIn();expect(body.rememberAccount).toBe(false);expect(body.replaceExistingSession).toBe(false);expect(c.password).toBe('');expect(JSON.stringify(localStorage)).toBe(before);
 });
 it('creates an enrolled account without silently signing in or retaining its password/code',async()=>{
  const calls:string[]=[];vi.stubGlobal('fetch',vi.fn(async(url:string)=>{calls.push(url);return new Response(JSON.stringify({created:true}),{status:200});}));const c=account();c.reviewed.set({address:c.address,fingerprint:c.pin});c.trusted=true;c.displayName='Human';c.code='enrollment';await c.register();expect(calls).toEqual(['/api/multiplayer/accounts/register']);expect(c.password).toBe('');expect(c.code).toBe('');expect(c.message()).toContain('Sign In');
 });
 it('selecting a remembered account invalidates consent and never restores a password',()=>{const c=account();c.trusted=true;c.servers.set([{address:c.address,fingerprint:c.pin,userName:'same-player'}]);c.choose(c.address);expect(c.userName).toBe('same-player');expect(c.password).toBe('');expect(c.trusted).toBe(false);});
});
describe('persistent private lobby controls',()=>{
 it('submits only the local saved identity and fresh lobby revision, with no opponent deck',async()=>{
  let request:any;vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{request={url,body:JSON.parse(init!.body as string)};return new Response(JSON.stringify({accepted:true}),{status:200});}));const c=TestBed.createComponent(MultiplayerComponent).componentInstance;c.decks.set([{id:'own-deck',revision:9} as any]);c.deckId='own-deck';c.lobby.set({identity:{persistentAccount:true},table:{id:'owned-lobby',revision:17,persistent:true}} as any);await c.submitDeck();expect(request.url).toBe('/api/multiplayer/lobbies/deck');expect(request.body).toMatchObject({tableId:'owned-lobby',expectedRevision:17,deckId:'own-deck',deckRevision:9});expect(request.body).not.toHaveProperty('entries');
 });
 it('requires explicit sign-out confirmation and clears identity without deleting decks',async()=>{
  const fetch=vi.fn(async()=>new Response(JSON.stringify({identity:null,connected:false}),{status:200}));vi.stubGlobal('fetch',fetch);const c=TestBed.createComponent(MultiplayerComponent).componentInstance;c.decks.set([{id:'saved'} as any]);await c.signOut();expect(fetch).not.toHaveBeenCalled();c.signOutConfirmed=true;await c.signOut();expect(fetch).toHaveBeenCalledTimes(1);expect(c.lobby()?.identity).toBeNull();expect(c.decks()[0].id).toBe('saved');
 });
});
