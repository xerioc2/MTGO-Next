import {Action,Snapshot} from './models';
// Presentation labels only. Never create, suppress or submit an engine response.
export function isMulligan(state:Snapshot|null){return !!state&&/^GAME_ASK:\s*Mulligan\b/.test(state.scenario)&&state.engine?.decision?.category==='question';}
export function actionLabel(state:Snapshot|null,action:Action){return isMulligan(state)?action.id==='boolean:true'?'Mulligan':action.id==='boolean:false'?'Keep hand':action.label:action.label;}
