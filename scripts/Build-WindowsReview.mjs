// Collect explicitly selected review invocations, never private profile directories.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import net from 'node:net';
import {execFileSync} from 'node:child_process';
const argument=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const pkg=read(argument('package-file')??'.local/tapping-package.json');
const destination=path.resolve('Docs/Validation/WindowsReview');fs.mkdirSync(destination,{recursive:true});
const hash=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
async function fileHash(file){const h=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(file))h.update(chunk);return h.digest('hex');}
assert.equal(await fileHash(pkg.archive),pkg.sha256,'Verify the actual portable archive, not just a pointer');
const inputs=['constructed','commander','native','visual',...(argument('library')?['library']:[])].map(kind=>{
 const root=argument(kind);assert.ok(root,'Explicit --'+kind+'=<invocation directory> required');
 const report=read(path.join(root,'report.json'));assert.equal(report.passed,true,kind+' invocation passed');assert.equal(report.archiveSha256,pkg.sha256,'Exact artifact '+kind);
 return {kind,root:path.resolve(root),report};
});
const titles={
 'main-menu':'Main menu / Overview','collection-loaded':'Loaded collection: 32,828 engine card names',
 'collection-lightning-bolt':'Collection search: Lightning Bolt','collection-inspection':'Exact-printing card inspection',
 deckbuilder:'Saved Modern deck in the deckbuilder','deckbuilder-mainboard':'Deckbuilder: actual mainboard rows','deckbuilder-sideboard':'Deckbuilder: actual sideboard rows','match-setup':'Native match setup',
 'opening-hand-mulligan':'Opening hand and native mulligan','early-battlefield':'Early native battlefield',
 'priority-1366':'Same native decision at 1366 × 768','priority-2560':'Same native decision at 2560 × 1440',
 'mana-payment':'Native mana payment','targeting':'Native target selection','combat-selection':'Combat selection',
 'combat-declared':'Declared combat','stack-interaction':'Native stack interaction','tapped-permanents':'Native tapped permanents',
 'developed-battlefield':'Developed native battlefield','sideboarding':'Native sideboarding after explicit concession',
 'match-completion':'Native match completion after explicit concessions','four-player-opening':'Four-player Commander opening',
 'four-player-current-board':'Four-player Commander: bounded turn-8 board',
 'native-attachments-counters':'Native Aura, Equipment and +1/+1 counter',
 'native-tapped-attachments-counters':'Native tapped creature, counter and independent attachments',
 'portrait-permanents':'Synthetic portrait cards, Aura, Equipment and counters',
 'clockwise-full-card-attachments':'Synthetic full-card rotation and attachment poses',
 'reduced-motion-tapped':'Synthetic reduced-motion pose','commander-overlapping-lands':'Synthetic four-seat / 66-permanent board'
};
const shots=[];
for(const input of inputs){
 const r=input.report;
 for(const entry of r.screenshots){
  const source=typeof entry==='string'?entry:entry.file,name=typeof entry==='string'?path.basename(entry,'.png'):entry.name;
  assert.ok(path.resolve(source).startsWith(input.root+path.sep),'Only this invocation’s screenshots');
  assert.ok(fs.statSync(source).mtimeMs>=Date.parse(r.started)-2000,'Fresh screenshot for this invocation');
  const bytes=fs.readFileSync(source);assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  const file=`Screenshots/${input.kind}/${name}.png`,target=path.join(destination,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);
  const appOnly=input.kind==='library'||['main-menu','collection-loaded','collection-lightning-bolt','collection-inspection','deckbuilder','match-setup'].includes(name);
  const tier=input.kind==='visual'?'Synthetic layout':input.kind==='native'?'Native custom-deck witness':appOnly?'Application UI':'Native ordinary transport';
  const note=input.kind==='visual'?'Deterministic synthetic state in the unchanged packaged renderer. All game submissions blocked. No native outcome claimed.':input.kind==='native'?'Actual XMage casting, costs, attachments, counter and tapping. External Freeform/custom-hand deck overlay and authorized DTO polling; not normal opening-hand or production SSE evidence.':typeof entry==='string'?'':entry.note;
  if(typeof entry!=='string'&&entry.geometry){assert.equal(width,entry.geometry.width);assert.equal(height,entry.geometry.height);}
  shots.push({id:input.kind+'-'+name,kind:input.kind,name,title:(input.kind==='commander'?'Commander · ':'')+(input.kind==='constructed'&&name==='deckbuilder'?'Deckbuilder with card inspection open':titles[name]??name),file,width,height,bytes:bytes.length,sha256:hash(bytes),tier,note,
   at:typeof entry==='string'?fs.statSync(source).mtime.toISOString():entry.at,
   ...(typeof entry==='string'?{}:{geometry:entry.geometry,...(entry.native?{native:entry.native}:{})})});
 }
}
const byId=id=>{const item=shots.find(s=>s.id===id);assert.ok(item,id);return item;};
const comparisons=[
 ['Menu','constructed-main-menu','Navigation/paired-workspace.png','The overview is a scripted practice landing page in both environments. It is not a live-game screenshot.'],
 ['Loaded collection','constructed-collection-loaded','Collection/catalog.png','Cloud catalog.png still says Searching and 0 names. Windows was allowed to finish loading. This pair compares loading versus loaded states.'],
 ['Card identity','constructed-collection-lightning-bolt','Collection/filtered-lightning-bolt.png','Both platforms show geometric placeholders, not official Magic artwork. The native catalog contains real metadata.'],
 ['Deckbuilder',argument('library')?'library-deckbuilder-sideboard':'constructed-deckbuilder','Deckbuilder/pauper-red-mainboard.png','Different selected decks and scroll positions; the Windows view shows both mainboard and sideboard rows. Compare hierarchy and editor width, not deck quantities.'],
 ['Mulligan','constructed-opening-hand-mulligan','Constructed/mulligan.png','The alternate mulligan action is still a generic Yes inside All offered actions.'],
 ['Early battlefield','constructed-early-battlefield','Constructed/early-priority.png','Different native games. Large board regions and small card faces persist on Windows.'],
 ['Developed battlefield','constructed-developed-battlefield','Constructed/midgame.png','Different native boards; both leave substantial space around small readable-on-inspection cards.'],
 ['Mana payment','constructed-mana-payment','Constructed/mana.png','Cancel payment remains the strongest visual action. Mana sources retain explicit native choices.'],
 ['Targeting','constructed-targeting','Constructed/stack.png','Cloud target.png is a starting-player prompt, so the actual spell target/stack capture is the closer comparison.'],
 ['Stack','constructed-stack-interaction','Constructed/stack.png','Both retain an independent stack rail and legal response controls. Targets/source clarity still needs work.'],
 ['Tapped cards','constructed-tapped-permanents','Constructed/tapped-card.png','Whole portrait frames rotate on both platforms. Rotation is not a missing Cloud feature.'],
 ['Four-player Commander','commander-four-player-current-board','Commander/4-seat-developed.png','Windows turn 8 versus Cloud turn 7, different deals. Three compact opponent panels and internal scrolling remain.'],
 ['Sideboard','constructed-sideboarding','Constructed/sideboard-1.png','Windows explicitly conceded a game for this surface; Cloud played to the loss. Neither image certifies every sideboard flow.'],
 ['Completion','constructed-match-completion','Constructed/match-result.png','The Windows result follows explicit native concessions. Setup, result and old battlefield compete in both layouts.'],
 ['1366 × 768','constructed-priority-1366','Responsive/priority-1366.png','Matched viewport dimensions, different native games. The rail consumes a larger fraction of usable width.'],
 ['2560 × 1440','constructed-priority-2560','Responsive/priority-2560.png','More board pixels do not proportionally enlarge card identity. Still screenshots do not measure animation timing.']
].map(([title,id,cloud,note])=>({title,windows:byId(id).file,cloud:'../M47/Screenshots/'+cloud,note}));
const native=inputs.find(x=>x.kind==='native').report,constructed=inputs[0].report,commander=inputs[1].report,visual=inputs[3].report;
assert.ok(native.reviewSnapshot.cards.filter(c=>c.zone==='hand').every(c=>c.owner===native.reviewSnapshot.engine.playerId));
assert.ok(!native.reviewSnapshot.cards.some(c=>c.zone==='library'));
const preservation=read('.local/windows-review/preservation.json');
const openPorts=[];for(const port of [4200,5274,5280,17181,17182]){const open=await new Promise(resolve=>{const socket=net.connect(port,'127.0.0.1');socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));});if(open)openPorts.push(port);}assert.deepEqual(openPorts,[],'Owned capture services closed');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',windowsHide:true}).trim();
const evidence={reviewDate:'2026-12-10',timeZone:'America/Chicago',generatedAt:new Date().toISOString(),
 collectionCommand:['node','scripts/Build-WindowsReview.mjs',...process.argv.slice(2)].join(' '),
 repository:{reviewedPublishedHead:'af1045148f96f4502e631df84a46ec4c3d38be4b',portableSource:'07e910dddf4d9ee59297af6c05aeb353169fd4d2',
  initialWorkingTree:'Clean',fetch:'git fetch origin --tags; main and origin/main identical afterward',
  applicationDelta:git('diff','--name-only','07e910d','af10451','--','src','spikes','scripts','tests'),
  missingCloudObject:'261a047 unavailable locally; all refs/reflogs and unreachable commits inspected',
  unreachableCommits:[['cc2d485a80276dc8151fb79b5933fe6a8a46a056','2026-12-06 M3.2 WIP'],['579d8281c069eb6e6033a356831fc7088b690692','2026-12-06 M3.2 index'],['7c326d86b4cbdfaa4bd1385f7c9bc801ee90f068','2026-12-09 pre-amend M4.2']],
  backups:await Promise.all(['pre-fetch.bundle','unpublished-wip.bundle'].map(async name=>({file:'.local/windows-review/'+name,sha256:await fileHash('.local/windows-review/'+name)})))},
 artifact:{version:pkg.version,archiveSha256:pkg.sha256,archiveBytes:fs.statSync(pkg.archive).size,archiveRehashed:true,platform:'Windows x64',newPortableBuild:false,productionSourceChanged:false,limitedCorrection:fs.existsSync('.local/windows-review/limited-correction.json')?read('.local/windows-review/limited-correction.json'):null},
 invocations:inputs.map(({kind,root,report:r})=>({kind,root:path.relative(process.cwd(),root).replaceAll('\\','/'),started:r.started,finished:r.finished,passed:r.passed,commands:r.commands?.length??r.actions??0,
  screenshotCount:r.screenshots.length,errors:r.errors,readBackoff:r.readBackoff??[],httpErrors:r.httpErrors??[],portsAfter:r.portsAfter??null})),
 constructed:{actions:constructed.commands.length,explicitConcessions:constructed.explicitConcessions,result:constructed.result,naturalFullMatchCertified:false},
 commander:{actions:commander.commands.length,stopTurn:byId('commander-four-player-current-board').native.turn,completeGame:false,cleanup:fs.existsSync(path.join(inputs[1].root,'cleanup.json'))?read(path.join(inputs[1].root,'cleanup.json')):{acknowledged:commander.ownedTableTerminatedWithoutWinner===true,action:'Explicit owned-table termination through visible UI; no winner awarded'}},
 attachmentWitness:{actions:native.actions,transport:native.transport,scenario:native.scenario,witness:native.witness,geometry:native.reviewGeometry,checks:native.checks,onlyControlledHandIdentities:true,noLibraryIdentities:true},
 synthetic:{gameplayPosts:visual.gameplayPosts,checks:visual.checks,upright:visual.upright,tapped:visual.tapped,intermediate:visual.intermediate,reduced:visual.reduced},
 preservation,postCaptureOpenPorts:openPorts,artwork:{bundled:'Original placeholders',ordinaryProfileIndexedDbArtworkCachePresent:false,remoteDownloads:'Disabled; unchanged policy',officialArtworkAvailableForThisReview:false},
 deferred:['M4.8 implementation','Full leagues/tournaments/Commander games','Endurance','Full .NET/frontend/native regression suites: production source unchanged','New Windows distribution: existing exact artifact matches application source','Linux/macOS support, hosted CI and two-Windows LAN certification'],
 screenshots:shots,comparisons};
fs.writeFileSync(path.join(destination,'evidence.json'),JSON.stringify(evidence,null,2)+'\n');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const image=(src,title)=>`<a class="preview" href="${escape(src)}"><img loading="lazy" src="${escape(src)}" alt="${escape(title)}" width="1920" height="1080"></a>`;
const figures=shots.map(s=>`<figure data-kind="${s.kind}">${image(s.file,s.title)}<figcaption><span class="tag">${escape(s.tier)}</span><h3>${escape(s.title)}</h3><p>${s.width} × ${s.height} · ${escape(new Date(s.at).toLocaleString('en-US',{timeZone:'America/Chicago'}))} Central</p><p>${escape(s.note)}</p><a href="${s.file}">Open full-resolution PNG</a></figcaption></figure>`).join('\n');
const pairs=comparisons.map(c=>`<article class="pair"><h3>${escape(c.title)}</h3><p>${escape(c.note)}</p><div class="pair-grid"><div><h4>Windows portable · fresh</h4>${image(c.windows,c.title+' on Windows')}</div><div><h4>Cloud M4.7 · historical</h4>${image(c.cloud,c.title+' in Cloud')}</div></div></article>`).join('\n');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MTGO Next — Windows visual review · December 10, 2026</title><style>
:root{color-scheme:dark;font:16px/1.6 system-ui,sans-serif;background:#0d1415;color:#e7ece6}*{box-sizing:border-box}body{margin:0}header,main,footer{max-width:1660px;margin:auto;padding:32px}header{padding-top:55px}h1{font-size:clamp(27px,3vw,44px);line-height:1.2;margin:12px 0}h2{font-size:28px;margin-top:42px}h3{font-size:19px;margin:10px 0}p{margin:8px 0}a{color:#cae89e}a:focus-visible,button:focus-visible{outline:3px solid #a5e7fb;outline-offset:4px}.eyebrow,.tag{color:#b9d7bd;font-size:12px;letter-spacing:.08em;text-transform:uppercase}.summary{max-width:1000px;color:#bcc9c4}.notice{padding:18px 22px;border-left:3px solid #d5bb75;background:#20241e;margin:24px 0}.nav,.filters{display:flex;gap:12px;flex-wrap:wrap;margin:20px 0}.nav a,button{background:#1a2b2e;color:#e7ece6;border:1px solid #445c5c;border-radius:6px;padding:9px 15px;font:inherit;cursor:pointer}button[aria-pressed=true]{background:#c5dfaa;color:#15201b}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}.grid figure{margin:0;background:#162123;border:1px solid #354647;border-radius:8px;overflow:hidden}img{display:block;width:100%;height:auto;background:#080d0f}.preview{display:block}.preview:hover{outline:2px solid #8db7a0;outline-offset:-2px}figcaption{padding:18px 22px}figcaption p{font-size:14px;color:#b8c7c1}.pair{padding:24px 0;border-top:1px solid #354647}.pair-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}h4{font-size:14px;color:#b9d7bd;margin:8px 0}dialog{width:min(96vw,2600px);max-width:none;max-height:96vh;background:#111a1b;color:#e7ece6;border:1px solid #739182;border-radius:8px;padding:16px}dialog::backdrop{background:#000d}.viewer-bar{display:flex;align-items:center;gap:14px;margin-bottom:12px;flex-wrap:wrap}.viewer-bar strong{flex:1}#viewer img{max-height:78vh;width:auto;max-width:100%;margin:auto}footer{color:#b8c7c1;border-top:1px solid #354647}code{overflow-wrap:anywhere}li{margin:8px 0}[hidden]{display:none!important}@media(max-width:850px){.grid,.pair-grid{grid-template-columns:1fr}header,main,footer{padding:20px}}
</style></head><body><header><div class="eyebrow">MTGO Next / local Windows review / December 10, 2026</div><h1>Review the client before choosing M4.8.</h1><p class="summary">${shots.length} fresh, uncropped Windows client screenshots and ${comparisons.length} side-by-side Cloud comparisons. The application is the unchanged <strong>0.19.1-alpha.1</strong> portable. Click any image to enlarge it; use the full-resolution link for original pixels.</p><nav class="nav" aria-label="Review sections"><a href="#windows">Windows captures</a><a href="#comparison">Cloud comparisons</a><a href="#limits">Evidence &amp; limits</a><a href="../../WindowsVisualReview.md">Written assessment</a><a href="../../MissingCloudWork.md">Missing Cloud work</a></nav><div class="notice"><strong>No redesign has started.</strong> Placeholders also appear on Windows; no official artwork is bundled or enabled. Native results and synthetic layouts are labeled separately. The completion screen follows explicit concessions; the Commander sample stops at turn 8.</div></header><main><section id="windows"><h2>Current Windows client</h2><div class="filters" role="group" aria-label="Filter captures"><button data-filter="all" aria-pressed="true">All ${shots.length}</button><button data-filter="constructed" aria-pressed="false">Navigation &amp; Modern</button><button data-filter="commander" aria-pressed="false">Four-player Commander</button><button data-filter="native" aria-pressed="false">Native attachments &amp; counters</button><button data-filter="visual" aria-pressed="false">Synthetic dense boards</button></div><p id="capture-count" aria-live="polite">${shots.length} captures</p><div class="grid">${figures}</div></section><section id="comparison"><h2>Windows versus Cloud</h2><p>These are different native games and deals. Compare layout, readable card identity and control hierarchy; do not treat them as pixel-identical regression pairs. Only each Windows responsive trio holds the same native decision.</p>${pairs}</section><section id="limits"><h2>Evidence and limits</h2><ul><li>Reviewed GitHub source: <code>af10451</code>. Runtime application source is unchanged from <code>07e910d</code>.</li><li>Actual archive SHA-256 verified again: <code>${pkg.sha256}</code>.</li><li>Ordinary native transport: ${constructed.commands.length} Modern and ${commander.commands.length} Commander UI submissions. No production player automation was enabled.</li><li>The native attachment witness used ${native.actions} UI submissions, an external custom-deck/hand overlay and authorized real DTO polling. It did not simulate card rules or seed battlefield objects.</li><li>The synthetic four-seat fixture contains 66 permanents and blocks gameplay POSTs. It checks exact hits, full-frame scrolling, mouse/keyboard inspection, rotation and reduced motion.</li><li>Saved player data: ${preservation.savedDecks} decks and ${preservation.inventoryRows} inventory rows verified unchanged. QA profiles are separate.</li><li>No official card artwork was available in the installed portable or ordinary profile for this review. Authorized local artwork import remains available; remote artwork remains disabled.</li><li>No full tournament, league, Commander completion, endurance, human usability or cross-platform certification is claimed.</li></ul><p><a href="evidence.json">Machine-readable evidence</a> · <a href="Gallery.md">Markdown inventory</a> · <a href="../M47/Gallery.html">All 60 published Cloud screenshots</a></p></section></main><footer>M4.8 remains pending the project owner’s visual assessment. This gallery works locally without a server, build tools or external resources.</footer><dialog id="viewer" aria-label="Full screenshot preview"><div class="viewer-bar"><strong id="viewer-title"></strong><a id="original" target="_blank" rel="noopener">Open original PNG</a><button id="close">Close · Esc</button></div><img id="full" alt=""></dialog><script>
const viewer=document.getElementById('viewer'),full=document.getElementById('full');let origin=null;
document.querySelectorAll('a.preview').forEach(a=>a.addEventListener('click',event=>{event.preventDefault();origin=a;full.src=a.href;full.alt=a.querySelector('img').alt;document.getElementById('viewer-title').textContent=full.alt;document.getElementById('original').href=a.href;viewer.showModal();document.getElementById('close').focus();}));
document.getElementById('close').addEventListener('click',()=>viewer.close());viewer.addEventListener('close',()=>origin?.focus());
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));let count=0;document.querySelectorAll('figure[data-kind]').forEach(f=>{f.hidden=button.dataset.filter!=='all'&&f.dataset.kind!==button.dataset.filter&&!(button.dataset.filter==='constructed'&&f.dataset.kind==='library');if(!f.hidden)count++;});document.getElementById('capture-count').textContent=count+' captures';}));
</script></body></html>`;
fs.writeFileSync(path.join(destination,'Gallery.html'),html);
fs.writeFileSync(path.join(destination,'Gallery.md'),'# Windows visual review — December 10, 2026\n\n[HTML gallery](Gallery.html) · [Assessment](../../WindowsVisualReview.md) · [Missing work](../../MissingCloudWork.md) · [Evidence](evidence.json)\n\n'+shots.map(s=>`- [${s.title}](${s.file}) · ${s.width} × ${s.height} · **${s.tier}**. ${s.note}`).join('\n')+'\n');
console.log(JSON.stringify({gallery:path.join(destination,'Gallery.html'),screenshots:shots.length,comparisons:comparisons.length,artifactVerified:true}));
