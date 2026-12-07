// Presentation-only regression for a many-object native damage form. No game,
// engine decision, credentials, mock outcome or live service is involved.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {chromium} from '../../.local/xmage-browser/node_modules/playwright/index.mjs';
const root=path.resolve('.local/decision-layout/'+new Date().toISOString().replaceAll(/[:.]/g,'-'));fs.mkdirSync(root,{recursive:true});
const current=JSON.parse(fs.readFileSync('.local/m361-package.json')),previous=JSON.parse(fs.readFileSync('.local/m361-c3-package.json'));
const app=await chromium.launch({channel:'chrome',headless:true}),results=[];
try{const page=await app.newPage({viewport:{width:1920,height:1080}});
 for(const [label,pkg]of [['C3',previous],['C4',current]]){
  const frontend=path.join(pkg.directory,'resources/runtime/frontend'),css=fs.readFileSync(path.join(frontend,fs.readdirSync(frontend).find(f=>/^styles-.*\.css$/.test(f))),'utf8');
  await page.setContent('<style>'+css+'</style><div class="shell table-focus"><aside class="sidebar"></aside><main><header></header><div class="content"><section class="match-experience playing"><div></div><div class="battlefield-stage"><div></div><aside class="match-controls"><section class="decision-controls"><h2>Assign combat damage</h2>'+Array.from({length:27},(_,i)=>'<label>Visible native object '+i+'<input type="number" value="0"></label>').join('')+'<p>Total permitted: 1–1</p><mtgo-decision-options><div class="engine-action-list"><button data-submit>Submit damage</button></div></mtgo-decision-options></section><section class="stack-panel">Stack</section><section class="recent-events">Recent events</section></aside></div></section></div></main></div>');
  const button=page.locator('[data-submit]');await button.scrollIntoViewIfNeeded();const hit=await button.evaluate(el=>{const b=el.getBoundingClientRect();return {width:b.width,height:b.height,hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),ownerHeight:el.closest('mtgo-decision-options').getBoundingClientRect().height};});
  results.push({label,artifactSha256:pkg.sha256,...hit});console.log(JSON.stringify(results.at(-1)));if(label==='C4'){assert.equal(hit.hit,true);await button.click();}
 }
 assert.equal(results[0].hit,false,'The regression fixture must reproduce the earlier clipping defect');
 const result={passed:true,presentationOnly:true,nativeGame:false,viewport:{width:1920,height:1080},results};fs.writeFileSync('.local/m361/decision-layout.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await app.close();}
