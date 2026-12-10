// The desktop allows only this event-scoped surface, optionally selecting one public pairing.
export function isBroadcastRoute(hash:string):boolean{
 const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
 return new RegExp('^#broadcast='+uuid+'(?:&pair='+uuid+')?$').test(hash);
}
