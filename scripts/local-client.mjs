// Test/CLI consumer only. Never imported into Angular or served as an application asset.
import {readFileSync} from 'node:fs';
const credentialUrl=new URL('../.local/app-private/access.json',import.meta.url);
export const rawFetch=globalThis.fetch.bind(globalThis);
export async function localFetch(input,init={}){
 const url=new URL(typeof input==='string'?input:input.url);
 if(['http://localhost:4200','http://127.0.0.1:5274'].includes(url.origin)&&url.pathname.startsWith('/api/')){
  const {automationToken}=JSON.parse(readFileSync(credentialUrl,'utf8'));
  const headers=new Headers(init.headers);if(!headers.has('Authorization'))headers.set('Authorization','Bearer '+automationToken);
  return rawFetch(input,{...init,headers});
 }
 return rawFetch(input,init);
}
export async function pairPage(page){
 await page.goto('about:blank'); // Force a fresh document; a fragment-only navigation does not run Angular bootstrap again.
 const r=await localFetch('http://127.0.0.1:5274/api/auth/grant',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 if(!r.ok)throw Error('Local browser pairing unavailable');
 const {pairingCode}=await r.json();
 const paired=page.waitForResponse(response=>response.url().endsWith('/api/auth/pair')&&response.status()===200);
 const loaded=page.waitForResponse(response=>response.url().endsWith('/api/state')&&response.status()===200);
 await Promise.all([paired,loaded,page.goto('http://localhost:4200/#mtgo-pair='+encodeURIComponent(pairingCode),{waitUntil:'domcontentloaded'})]);
}
export async function closeBrowser(browser){
 for(const context of browser.contexts())try{await context.request.post('http://localhost:4200/api/auth/logout',{headers:{Origin:'http://localhost:4200'},data:{}});}catch{}
 await browser.close();
}
globalThis.fetch=localFetch;
