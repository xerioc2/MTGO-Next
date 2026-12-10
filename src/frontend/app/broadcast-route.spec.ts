import {describe,it,expect}from'vitest';import {isBroadcastRoute}from'./broadcast-route';
const event='11111111-1111-4111-8111-111111111111',pair='22222222-2222-4222-8222-222222222222';
describe('desktop broadcast bootstrap route',()=>{
 it('selects the isolated root for the original event URL',()=>expect(isBroadcastRoute('#broadcast='+event)).toBe(true));
 it('selects the isolated root for a dashboard-selected pairing',()=>expect(isBroadcastRoute('#broadcast='+event+'&pair='+pair)).toBe(true));
 it('keeps ordinary application URLs on their normal root',()=>{for(const h of ['','#match','#competitions='+event])expect(isBroadcastRoute(h)).toBe(false);});
 it('rejects malformed event and pairing identifiers',()=>{for(const h of ['#broadcast=invalid','#broadcast='+event+'&pair=invalid','#broadcast=------------------------------------'])expect(isBroadcastRoute(h)).toBe(false);});
 it('rejects extra fields, duplicate scope and another event',()=>{for(const h of ['#broadcast='+event+'&pair='+pair+'&other=1','#broadcast='+event+'&broadcast='+pair,'#broadcast='+event+'&event='+pair])expect(isBroadcastRoute(h)).toBe(false);});
 it('rejects URL/JavaScript payloads and alternate parameter ordering',()=>{for(const h of ['#broadcast=javascript:alert(1)','#broadcast='+event+'&pair=https://example.com','#pair='+pair+'&broadcast='+event])expect(isBroadcastRoute(h)).toBe(false);});
});
