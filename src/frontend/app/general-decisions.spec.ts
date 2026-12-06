import {TestBed} from '@angular/core/testing';
import {afterEach,describe,expect,it} from 'vitest';
import {DecisionOptions} from './decision-options';import {NativeRequests} from './native-requests';import {Snapshot,Action,EngineRequest} from './models';
const action=(id:string,label=id):Action=>({id,label,kind:'xmage',choices:[],minChoices:0,maxChoices:0});
const state={gameId:'game',sequence:1,players:[{id:'me'},{id:'enemy'}],cards:[{id:'grave',zone:'graveyard'}],actions:[],engine:{protocolVersion:1,sessionId:'session',playerId:'me',decision:{id:'native',category:'choice',status:'open',revision:1,choicePage:{total:35000,offset:0,pageSize:40,query:''}}}} as unknown as Snapshot;
afterEach(()=>TestBed.resetTestingModule());
describe('general native choice controls',()=>{
 it('pages only on explicit browsing and never dispatches a game answer from search',async()=>{
  await TestBed.configureTestingModule({imports:[DecisionOptions]}).compileComponents();const f=TestBed.createComponent(DecisionOptions);f.componentRef.setInput('state',state);f.componentRef.setInput('actions',[action('choice:5','Island'),action('cancel','Cancel selection')]);f.detectChanges();
  const answers:Action[]=[],queries:unknown[]=[];f.componentInstance.dispatch.subscribe(a=>answers.push(a));f.componentInstance.browse.subscribe(q=>queries.push(q));
  f.componentInstance.query.set('Lightning Bolt');f.componentInstance.search();expect(queries).toEqual([{query:'Lightning Bolt',offset:0}]);expect(answers).toEqual([]);
  expect(f.nativeElement.querySelectorAll('button[data-action-id]').length).toBe(2);expect(f.nativeElement.textContent).toContain('35000');
 });
 it('preserves typed search on a clock snapshot and resets it when the native decision changes',async()=>{
  const f=TestBed.createComponent(DecisionOptions);f.componentRef.setInput('state',state);f.detectChanges();f.componentInstance.query.set('typed');f.componentRef.setInput('state',{...state,sequence:2});f.detectChanges();expect(f.componentInstance.query()).toBe('typed');f.componentRef.setInput('state',{...state,engine:{...state.engine!,decision:{...state.engine!.decision!,id:'next'}}});f.detectChanges();expect(f.componentInstance.query()).toBe('');
 });
 it('groups only offered player and zone targets and cannot invent a finish action',()=>{
  const f=TestBed.createComponent(DecisionOptions);f.componentRef.setInput('state',{...state,engine:{...state.engine!,decision:{...state.engine!.decision!,category:'target',choicePage:undefined}}});f.componentRef.setInput('actions',[action('uuid:enemy'),action('uuid:grave')]);f.detectChanges();expect(f.componentInstance.groups().map(g=>g.name)).toEqual(['Players','Graveyards']);expect(f.nativeElement.querySelectorAll('button[data-action-id]').length).toBe(2);expect(f.nativeElement.querySelector('[data-action-id="boolean:false"]')).toBeNull();
 });
});
describe('native consent remains a separate manual lane',()=>{
 const request:EngineRequest={id:'request',revision:1,kind:'handPermission',title:'Hand request',message:'Native message',status:'open',choices:[{id:'button:1',label:'Accept'},{id:'button:2',label:'Decline'}]};
 it('submits only an explicitly clicked native button',()=>{
  const f=TestBed.createComponent(NativeRequests);f.componentRef.setInput('requests',[request]);f.componentRef.setInput('connected',true);const replies:unknown[]=[];f.componentInstance.reply.subscribe(r=>replies.push(r));f.detectChanges();expect(replies).toEqual([]);f.nativeElement.querySelector('[data-request-choice="button:2"]').click();expect(replies).toEqual([{request,choiceId:'button:2'}]);
 });
 it('locks an uncertain response and exposes no engine choices for unavailable dialogs',()=>{
  const f=TestBed.createComponent(NativeRequests);f.componentRef.setInput('requests',[request,{...request,id:'unsupported',status:'unsupported',choices:[]}]);f.componentRef.setInput('uncertain',['request']);f.componentRef.setInput('connected',true);f.detectChanges();expect(f.nativeElement.querySelector('[data-request-choice]')).toBeNull();expect(f.nativeElement.textContent).toContain('will not be replayed');expect(f.nativeElement.textContent).toContain('No response was sent');
 });
});
