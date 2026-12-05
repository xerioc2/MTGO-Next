// Activate the real Angular button within one browser task. This avoids a stream
// expiry cancelling a pointer gesture between mouse-down and mouse-up.
// A started fetch is never retried, regardless of its eventual transport result.
export async function activateOfferedAction(page,context){
    return page.evaluate(c=>{
        const meta=document.querySelector('.match-meta'),controls=document.querySelector('.decision-controls');
        const button=[...document.querySelectorAll('button[data-action-id]')].find(b=>b.getAttribute('data-action-id')===c.actionId),revision=Number(meta?.textContent?.match(/Snapshot #(\d+)/)?.[1]);
        if(meta?.dataset.sessionId!==c.session||meta?.dataset.gameId!==c.game||meta?.dataset.decisionId!==c.decision||!Number.isFinite(revision)||revision<c.sequence||controls?.getAttribute('aria-busy')!=='false'||!button||button.disabled)return {started:false};
        if(window.__m26?.lastDecision&&window.__m26.lastDecision!==c.decision)return {started:false};
        let submission=null;const original=window.fetch;
        window.fetch=function(input,init){
            if(String(input).endsWith('/api/xmage/commands')&&init?.method==='POST'){
                const body=JSON.parse(init.body);submission={id:body.id,session:body.engine.sessionId,decision:body.engine.decisionId};
            }
            return original.apply(this,arguments);
        };
        try{if(window.__m26)window.__m26.pointer=performance.now();button.click();}finally{window.fetch=original;}
        return {started:submission!==null,submission};
    },context);
}
