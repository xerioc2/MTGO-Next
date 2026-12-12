import {Action,Snapshot,MatchInfo} from './models';
// Presentation labels only. Never create, suppress or submit an engine response.
export function isMulligan(state:Snapshot|null){return !!state&&/^GAME_ASK:\s*Mulligan\b/.test(state.scenario)&&state.engine?.decision?.category==='question';}
export function actionLabel(state:Snapshot|null,action:Action){return isMulligan(state)?action.id==='boolean:true'?'Mulligan':action.id==='boolean:false'?'Keep hand':action.label:action.label;}
// Presentation only: retain pending/uncertain messages until native match status confirms completion.
export function matchNotice(message:string,match:MatchInfo|null):string {
 if(!message.startsWith('Match request queued'))return message;
 return match&&(match.status==='finished'||match.controlPending===false&&['playing','sideboarding','terminated','failed','eliminated','gameOver'].includes(match.status))?'':message;
}
export function decisionHelp(state:Snapshot|null):string {
 const d=state?.engine?.decision;if(!d)return 'Waiting for the next native decision. No action is submitted automatically.';
 if(d.status==='unsupported')return `This native interaction (${d.nativeMethod??d.category}) is not supported by this client. The game is paused here; no choice was skipped or substituted.`;
 if(d.status==='disconnected')return 'Connection interrupted. Synchronize or use the available recovery control; a previous action will not be replayed.';
 if(d.status!=='open')return state?.priorityPlayer&&state.priorityPlayer!==state.engine?.playerId?'Waiting for the opponent or another player. Their decisions remain private.':'Waiting for native confirmation. Do not repeat an action whose outcome is uncertain.';
 return ({priority:'Pass advances this priority point only. To respond to your own spell or ability, enable Hold priority before selecting that play. H toggles hold when priority is yours. Inspecting a card does not play it.',mana:'Pay using the exact sources or mana options XMage offers. The engine decides the remaining cost. Mana undo is not available; cancel only when a native cancel option is offered.',target:'Choose offered objects from the table, zone gallery or complete option list. Each selection is sent to XMage. Finish or remove selections only with the offered controls.',choice:'Choose an exact native mode, replacement, cost or other offered option. Browsing or searching choices does not answer the prompt.',amount:'Enter amounts within the native bounds. Confirm only when each amount and the native total are valid.',triggerOrder:'Order the offered native triggers explicitly. Preferences never answer targets, costs or optional questions.'} as Record<string,string>)[d.category]??'Use the exact options offered by XMage. The client does not choose costs, targets or combat for you.';
}
