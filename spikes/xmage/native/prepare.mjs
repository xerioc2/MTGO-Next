// Reproducible source diagnostic overlay. Original distribution and application contracts are untouched.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs';
import {join,resolve,dirname,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const native=resolve('spikes/xmage/native'),pin=JSON.parse(readFileSync(join(native,'pin.json'),'utf8'));
const server=resolve(process.argv.find(a=>a.startsWith('--server='))?.slice(9)??join(process.env.TEMP,'mtgonext-xmage-1.4.63v2/server'));
const sha=x=>createHash('sha256').update(x).digest('hex'),normalize=x=>x.replace(/\r\n/g,'\n');
for(const [file,expected]of Object.entries(pin.jars))assert.equal(sha(readFileSync(join(server,file))),expected,'Pinned runtime jar changed: '+file);
const buildId=sha(readFileSync(import.meta.filename)+readFileSync(join(native,'NativeCallbackTrace.java'),'utf8')+readFileSync(join(native,'BytecodeAudit.java'),'utf8')+JSON.stringify(pin)).slice(0,20),root=resolve('.local/xmage-native/builds',buildId);
assert.ok(root.startsWith(resolve('.local')+sep));
const sources={};
for(const [file,expected]of Object.entries(pin.sourceFiles)){
    const cached=resolve('.local/xmage-research/source',file);let source=existsSync(cached)?normalize(readFileSync(cached,'utf8')):null;
    if(!source){const response=await fetch('https://raw.githubusercontent.com/magefree/mage/'+pin.sourceRevision+'/'+file);assert.ok(response.ok);source=normalize(await response.text());mkdirSync(dirname(cached),{recursive:true});writeFileSync(cached,source);}
    assert.equal(sha(source),expected,'Pinned source changed: '+file);sources[file]=source;
    const path=join(root,'pristine',file);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,source);
}
function replace(source,before,after){assert.equal(source.split(before).length-1,1,'Expected one source anchor: '+before.slice(0,90));return source.replace(before,after);}
function method(source,signature,transform){
    const start=source.indexOf(signature);assert.ok(start>=0,'Missing method '+signature);const open=source.indexOf('{',start);let depth=1,i=open+1,state='code';
    for(;i<source.length&&depth;i++){const c=source[i],next=source[i+1];if(state==='string'||state==='char'){if(c==='\\')i++;else if(c===(state==='string'?'"':"'"))state='code';continue;}
        if(state==='line'){if(c==='\n')state='code';continue;}if(state==='block'){if(c==='*'&&next==='/'){state='code';i++;}continue;}
        if(c==='"')state='string';else if(c==="'")state='char';else if(c==='/'&&next==='/'){state='line';i++;}else if(c==='/'&&next==='*'){state='block';i++;}else if(c==='{')depth++;else if(c==='}')depth--;
    }assert.equal(depth,0);return source.slice(0,open+1)+transform(source.slice(open+1,i-1))+source.slice(i-1);
}
const patched={};
function edit(ending,transform){const file=Object.keys(sources).find(p=>p.endsWith(ending));assert.ok(file);patched[file]=transform(sources[file]).replace(/^(package [^;]+;)/,'$1\n\nimport mage.mtgonext.NativeCallbackTrace;');}
const emit=(stage,call='call',status='observed')=>'NativeCallbackTrace.server("'+stage+'", this.callbacksQueue, '+call+', this.callbacksQueue.size(), this.valid, "'+status+'");';
edit('/PlayerQueryEventSource.java',s=>s.replace(/dispatcher\.fireEvent\(([^;\n]+)\);/g,'dispatcher.fireEvent(NativeCallbackTrace.eventCreated($1));'));
edit('/ClientCallback.java',s=>replace(s,'this.setData(data, useCompress);','this.setData(data, useCompress);\n        NativeCallbackTrace.constructed(this);'));
edit('/HumanPlayer.java',s=>{
    s=method(s,'protected void prepareForResponse(Game game)',b=>replace(b,'ThreadUtils.ensureRunInGameThread();','ThreadUtils.ensureRunInGameThread();\n        NativeCallbackTrace.prepare(game.getId(), getId());'));
    s=method(s,'protected void waitForResponse(Game game)',b=>{
        b=replace(b,'response.resetAnswers();','NativeCallbackTrace.human(game.getId(), getId(), "engine.response_reset", response.hasAnswer() ? "answer_present" : "empty");\n            response.resetAnswers();');
        b=replace(b,'responseOpenedForAnswer = true;','responseOpenedForAnswer = true;\n            NativeCallbackTrace.human(game.getId(), getId(), "engine.wait_open", "waiting");');
        return replace(b,'// dump every raw response','NativeCallbackTrace.human(game.getId(), getId(), "engine.wait_woke", response.hasAnswer() ? "answer" : response.hasAsyncCommand() ? "async_command" : "empty");\n\n            // dump every raw response');
    });
    for(const [signature,kind,setter]of [['public void setResponseString(String responseString)','STRING','response.setString(responseString);'],['public void setResponseUUID(UUID responseUUID)','UUID','response.setUUID(responseUUID);'],['public void setResponseBoolean(Boolean responseBoolean)','BOOLEAN','response.setBoolean(responseBoolean);'],['public void setResponseInteger(Integer responseInteger)','INTEGER','response.setInteger(responseInteger);'],['public void setResponseManaType(UUID manaTypePlayerId, ManaType manaType)','MANA_TYPE','response.setManaType(manaType);']]){
        s=method(s,signature,b=>replace(b,'if (!waitResponseOpen()) {','NativeCallbackTrace.reply(getId(), "'+kind+'", responseOpenedForAnswer, "entered");\n        if (!waitResponseOpen()) {\n            NativeCallbackTrace.reply(getId(), "'+kind+'", responseOpenedForAnswer, "rejected");').replace(setter,setter+'\n            NativeCallbackTrace.reply(getId(), "'+kind+'", responseOpenedForAnswer, "stored");'));
    }return s;
});
edit('/GameController.java',s=>{
    s=replace(s,'(Listener<PlayerQueryEvent>) event -> {','(Listener<PlayerQueryEvent>) event -> {\n                    NativeCallbackTrace.queryDispatched(game.getId(), event.getPlayerId(), event.getQueryType().name());');
    return method(s,'private void perform(UUID playerId, Command command, boolean informOthers)',b=>replace(b,'if (gameSessions.containsKey(realPlayerController.getId())) {','NativeCallbackTrace.assigned(game.getId(), realPlayerController.getId(), "PLAYER_QUERY", gameSessions.containsKey(realPlayerController.getId()));\n        if (gameSessions.containsKey(realPlayerController.getId())) {'));
});
edit('/GameSessionPlayer.java',s=>{
    for(const [signature,methodName]of [['public void select(final String message, final Map<String, Serializable> options)','GAME_SELECT'],['public void playMana(final String message, final Map<String, Serializable> options)','GAME_PLAY_MANA']]){
        s=method(s,signature,()=>`\n        if (!killed) {\n            Optional<User> recipient = userManager.getUser(userId);\n            NativeCallbackTrace.gameSession(game.getId(), playerId, "${methodName}", false, recipient.isPresent());\n            recipient.ifPresent(user -> user.fireCallback(new ClientCallback(ClientCallbackMethod.${methodName}, game.getId(), new GameClientMessage(getGameView(), options, message))));\n        } else NativeCallbackTrace.gameSession(game.getId(), playerId, "${methodName}", true, false);\n    `);
    }return s;
});
edit('/User.java',s=>{
    for(const [signature,operation]of [['public void fireCallback(final ClientCallback call)','fireCallback'],['public void addCallback(final ClientCallback call)','addCallback']])s=method(s,signature,()=>`\n        if (isConnected()) {\n            Optional<Session> recipient = managerFactory.sessionManager().getSession(sessionId);\n            NativeCallbackTrace.userTarget(sessionId, call, true, recipient.isPresent());\n            recipient.ifPresent(session -> session.${operation}(call));\n        } else NativeCallbackTrace.userTarget(sessionId, call, false, false);\n    `);
    return s;
});
edit('/ClientCallbacksQueue.java',s=>{
    const row=(stage,call,status)=>'NativeCallbackTrace.queue("'+stage+'", this, '+call+', this.importantQueue.size(), this.normalQueue.size(), null, '+status+');';
    s=method(s,'public void add(ClientCallback call, boolean isImportant,',b=>{
        b=replace(b,'if (queue.offerLast(call)) {','if (queue.offerLast(call)) {\n            '+row('native.queue_inserted','call','isImportant ? "important" : "normal"'));
        b=replace(b,'droppedAsOverflow.add(dropped);','droppedAsOverflow.add(dropped);\n            '+row('native.queue_dropped','dropped','isImportant ? "important_overflow" : "normal_overflow"'));
        b=replace(b,'droppedAsOverflow.add(call);','droppedAsOverflow.add(call);\n            '+row('native.queue_dropped','call','isImportant ? "important_new_overflow" : "normal_new_overflow"'));
        return replace(b,'if (!queue.offerLast(call)) {','boolean inserted = queue.offerLast(call);\n        if (inserted) '+row('native.queue_inserted','call','isImportant ? "important" : "normal"')+'\n        if (!inserted) {');
    });
    s=method(s,'public void addUpdate(ClientCallback call,',b=>b.replace('droppedAsOutdated.add(call);','droppedAsOutdated.add(call);\n            '+row('native.queue_superseded','call','"newer_update_already_queued"')).replace('droppedAsOutdated.add(queued);','droppedAsOutdated.add(queued);\n                '+row('native.queue_superseded','queued','"older_update_replaced"')));
    s=method(s,'public void returnBack(ClientCallback call,',b=>replace(replace(b,'if (queue.offerFirst(call)) {','if (queue.offerFirst(call)) {\n            '+row('native.queue_returned','call','isImportant ? "important" : "normal"')),'droppedAsOverflow.add(call);','droppedAsOverflow.add(call);\n        '+row('native.queue_dropped','call','isImportant ? "important_return_overflow" : "normal_return_overflow"')));
    return method(s,'public ClientCallback poll()',b=>replace(b,'return res != null ? res : this.normalQueue.pollFirst();','boolean important = res != null;\n        if (res == null) res = this.normalQueue.pollFirst();\n        if (res != null) '+row('native.queue_removed','res','important ? "important" : "normal"')+'\n        return res;'));
});
edit('/Session.java',s=>{
    s=replace(s,'this.callBackLock = new ReentrantLock();','this.callBackLock = new ReentrantLock();\n        NativeCallbackTrace.register(this.callbacksQueue, this.sessionId);');
    s=replace(s,'call.setMessageId(messageId.incrementAndGet());','call.setMessageId(messageId.incrementAndGet());\n            '+emit('native.callback_id_assigned','call','assigned'));
    s=method(s,'private boolean sendCallback(final ClientCallback call)',b=>{
        b='\n        '+emit('native.send_attempt','call','attempt')+b;
        b=replace(b,'lastCallbackInfo = call.getInfo();',emit('native.lock_acquired','call','acquired')+'\n                lastCallbackInfo = call.getInfo();');
        b=replace(b,'callbackHandler.handleCallbackOneway(callback, sendAsync);',emit('native.remoting_handoff','call','handoff')+'\n                callbackHandler.handleCallbackOneway(callback, sendAsync);\n                '+emit('native.remoting_return','call','returned'));
        b=replace(b,'if (valid) {\n                // connection busy','if (valid) {\n                '+emit('native.lock_contended','call','retained_for_flush')+'\n                // connection busy');
        b=replace(b,'return true; // session is dead, no need to keep a message',emit('native.callback_discarded','call','session_invalid')+'\n            return true; // session is dead, no need to keep a message');
        b=replace(b,'// nothing to do, app is closing',''+emit('native.callback_discarded','call','interrupted')+'\n            // nothing to do, app is closing');
        return b.replace(/this\.valid = false; \/\/ do not send data anymore \(user must reconnect\)/g,'this.valid = false; // do not send data anymore (user must reconnect)\n            '+emit('native.session_invalidated','call','send_exception'));
    });
    return method(s,'public void flushCallbacksQueue()',b=>'\n        '+emit('native.flush_requested','null','observed')+b);
});
edit('/SessionImpl.java',s=>{
    s=replace(s,'ClientCallback clientCallback = (ClientCallback) callback.getCallbackObject();','ClientCallback clientCallback = (ClientCallback) callback.getCallbackObject();\n            NativeCallbackTrace.sdkBatch(false);\n            NativeCallbackTrace.sdk("native.sdk_received", sessionId, clientCallback, -1, "received");');
    s=replace(s,'waitingCallbacks.add(clientCallback);','waitingCallbacks.add(clientCallback);\n                NativeCallbackTrace.sdk("native.sdk_queued", sessionId, clientCallback, waitingCallbacks.size(), "queued");');
    s=replace(s,'waitingCallbacks.clear();','waitingCallbacks.clear();\n                NativeCallbackTrace.sdkBatch(true);\n                for (ClientCallback next : executingCallbacks) NativeCallbackTrace.sdk("native.sdk_dequeued", sessionId, next, waitingCallbacks.size(), "dequeued");');
    s=replace(s,'try {\n                executingCallbacks.forEach(client::onCallback);','ClientCallback diagnosticActive = null;\n            try {\n                for (ClientCallback next : executingCallbacks) {\n                    diagnosticActive = next;\n                    NativeCallbackTrace.sdk("native.sdk_dispatch", sessionId, next, 0, "calling_client");\n                    client.onCallback(next);\n                    NativeCallbackTrace.sdk("native.sdk_dispatch_return", sessionId, next, 0, "returned");\n                }');
    s=replace(s,'logger.error("handleCallback error", ex);','NativeCallbackTrace.sdkFailure(sessionId, diagnosticActive, executingCallbacks, ex);\n                logger.error("handleCallback error", ex);');
    return replace(s,'logger.info("Connect: lost connection to server.", throwable);','NativeCallbackTrace.sdk("native.sdk_connection_lost", sessionId, null, -1, "disconnected");\n            logger.info("Connect: lost connection to server.", throwable);');
});
const sourceRows=[];
let patch='';
for(const [file,source]of Object.entries(sources)){
    const output=join(root,'source',file);mkdirSync(dirname(output),{recursive:true});writeFileSync(output,patched[file]??source);
    sourceRows.push({file,originalSha256:sha(source),diagnosticSha256:sha(patched[file]??source),modified:!!patched[file]});
    if(patched[file]){const diff=spawnSync('git',['-c','core.safecrlf=false','diff','--no-index','--no-prefix','--',join(root,'pristine',file),output],{encoding:'utf8',windowsHide:true});assert.ok(diff.status===0||diff.status===1);const lines=diff.stdout.replace(/\r\n/g,'\n').split('\n');let start=lines.findIndex(l=>l.startsWith('@@'));assert.ok(start>=0);patch+='diff --git a/'+file+' b/'+file+'\n--- a/'+file+'\n+++ b/'+file+'\n'+lines.slice(start).join('\n');}
}
writeFileSync(join(root,'diagnostics.patch'),patch);
const classes=join(root,'classes'),baseline=join(root,'baseline'),audit=join(root,'audit');for(const dir of [classes,baseline,audit])mkdirSync(dir,{recursive:true});
const classpath=join(server,'lib/*')+';'+join(server,'plugins/*');
function run(cmd,args){const r=spawnSync(cmd,args,{encoding:'utf8',windowsHide:true});assert.equal(r.status,0,cmd+' failed: '+r.stdout+'\n'+r.stderr);return r.stdout;}
const javaFiles=Object.keys(sources).filter(f=>f.endsWith('.java'));
run('javac',['--release','8','-Xlint:-options','-encoding','UTF-8','-cp',classpath,'-d',baseline,...javaFiles.map(f=>join(root,'pristine',f))]);
run('javac',['--add-exports','java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED','-d',audit,join(native,'BytecodeAudit.java')]);
const auditResult=run('java',['--add-exports','java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED','-cp',audit,'BytecodeAudit',baseline,server,join(root,'audit-details')]);writeFileSync(join(root,'baseline-audit.txt'),auditResult);
run('javac',['-encoding','UTF-8','-cp',classpath,'-d',classes,join(native,'NativeCallbackTrace.java')]);
run('javac',['--release','8','-Xlint:-options','-encoding','UTF-8','-cp',classes+';'+classpath,'-d',classes,...javaFiles.map(f=>join(root,'source',f))]);
// XMage's public PluginUtil loader is child-first. Give it only the HumanPlayer plugin,
// avoiding duplicate engine/common classes in that loader.
const pluginClasses=join(root,'plugin-classes'),human='mage/player/human';mkdirSync(join(pluginClasses,human),{recursive:true});
for(const name of readdirSync(join(classes,human)))copyFileSync(join(classes,human,name),join(pluginClasses,human,name));
const artifactHashes={};function hashTree(folder,prefix){for(const entry of readdirSync(folder,{withFileTypes:true})){const path=join(folder,entry.name),key=prefix+'/'+entry.name;if(entry.isDirectory())hashTree(path,key);else artifactHashes[key]=sha(readFileSync(path));}}hashTree(classes,'classes');hashTree(pluginClasses,'plugin-classes');
const manifest={preparedAt:new Date().toISOString(),buildId,sourceRevision:pin.sourceRevision,binaryGitRevisionVerified:false,sourceRows,pinSha256:sha(readFileSync(join(native,'pin.json'))),helperSha256:sha(readFileSync(join(native,'NativeCallbackTrace.java'))),auditSha256:sha(readFileSync(join(native,'BytecodeAudit.java'))),patchSha256:sha(patch),prepareSha256:sha(readFileSync(import.meta.filename)),artifactHashes,classes,pluginClasses,root,server,compiler:run('javac',['-version']).trim(),diagnosticsOnly:true,queueCapacityChanged:false,automaticCommandRetryAdded:false,auditSummary:auditResult.trim().split(/\r?\n/).at(-1)};
writeFileSync(join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');mkdirSync('.local/xmage-native',{recursive:true});writeFileSync('.local/xmage-native/active.json',JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({buildId,classes,modifiedFiles:sourceRows.filter(r=>r.modified).length,sourceRevision:pin.sourceRevision,auditSummary:manifest.auditSummary},null,2));
