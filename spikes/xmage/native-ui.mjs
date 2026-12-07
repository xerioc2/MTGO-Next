// External QA presentation gesture only; never submits or retries a game action.
export async function revealNativeAction(page,id){
 const selector='button[data-action-id='+JSON.stringify(id)+']',fold=page.locator('.priority-alternatives:not([open])');
 if(await fold.count()&&await fold.locator(selector).count())await fold.locator(':scope > summary').click();
}
