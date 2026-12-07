// M3.7 validates account-owned gameplay, not M3.6.2's separate 40-object layout fixture.
import assert from 'node:assert/strict';import * as previous from './m362-observer.mjs';
export const desktop=previous.desktop,before=previous.before,views=previous.views;
export async function finish(c){
 if(!c.report.commanderFour)return previous.finish(c);
 assert.ok(c.report.targetCoverageComplete||c.report.completeMatch,'Commander must satisfy its declared native gameplay purpose');
 if(c.report.targetCoverageComplete){assert.ok(c.report.spellPlayerTargets?.length>=2);assert.ok(c.report.natural?.combatDefenders?.length>=2);}
 c.report.accountCommanderViewport=[];
 for(const p of c.players){const metrics=await p.page.evaluate(()=>({width:innerWidth,height:innerHeight,pageOverflow:Math.max(0,document.documentElement.scrollHeight-document.documentElement.clientHeight),zoneDocks:document.querySelectorAll('.zone-dock').length}));assert.ok(metrics.pageOverflow<=1);c.report.accountCommanderViewport.push({player:p.index,...metrics});}
}
