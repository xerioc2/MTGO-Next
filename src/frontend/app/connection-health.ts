export type ConnectionFault = 'backend'|'authentication'|'pairing'|'engine'|'session'|'synchronization';
export class LocalServiceError extends Error {
  constructor(readonly fault:ConnectionFault,message:string,readonly status?:number){super(message);}
}
export function responseFailure(status:number,problem:{code?:string;error?:string}|null):LocalServiceError {
  if(status===401){const expired=problem?.code!=='pairing_required';return new LocalServiceError(expired?'authentication':'pairing',expired?'Authentication expired. Run scripts/Open-Client.ps1 to pair this browser again.':'Browser pairing required. Run scripts/Open-Client.ps1.',status);}
  if(status===503&&problem?.code==='backend_unavailable')return new LocalServiceError('backend',problem.error??'Could not reach the local API. Start the backend and synchronize.',status);
  if(status===503&&problem?.code==='engine_unavailable')return new LocalServiceError('engine',problem.error??'XMage engine unavailable. Start the local engine and synchronize.',status);
  return new LocalServiceError('synchronization',problem?.error??'Local service returned '+status+'. Synchronize before acting.',status);
}
export function transportFailure():LocalServiceError {
  return new LocalServiceError('backend',navigator.onLine?'Could not reach the local API. Check that the backend is running, then synchronize.':'Browser network is offline. Reconnect, then synchronize.');
}
export const faultLabels:Record<ConnectionFault,string>={backend:'Backend unavailable',authentication:'Authentication expired',pairing:'Browser pairing required',engine:'Engine unavailable',session:'Session disconnected',synchronization:'Synchronization required'};
