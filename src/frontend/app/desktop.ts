declare global {
  interface Window {mtgoDesktop?:Readonly<{playerMode:boolean;version:string;cacheRefreshInfo?:()=>Promise<{at:string;count:number;backupDirectory:string}|null>;repairSession:()=>Promise<void>;toggleFullscreen?:()=>Promise<void>;openMultiplayerWindow?:()=>Promise<void>;openBroadcastWindow?:(eventId:string,pairId?:string)=>Promise<void>;hostMultiplayer?:()=>Promise<void>;openOffline?:()=>Promise<void>;copyPrivateCode?:(value:string)=>Promise<void>}>;}
}
export function pairingHelp(){return window.mtgoDesktop?'Use Reconnect in the MTGO Next application menu.':'Run scripts/Open-Client.ps1 to pair this browser.';}
