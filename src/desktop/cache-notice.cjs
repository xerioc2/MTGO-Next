'use strict';
const fs=require('node:fs'),path=require('node:path');
function noLinks(file){for(let current=path.resolve(file);;){try{if(fs.lstatSync(current).isSymbolicLink())throw Error('Invalid native cache notice path');}catch(e){if(e.code!=='ENOENT')throw e;}const parent=path.dirname(current);if(parent===current)return;current=parent;}}
exports.readCacheNotice=function(data){
 const file=path.join(data,'native-cache-refresh.json');noLinks(file);let fd;
 try{fd=fs.openSync(file,'r');const size=fs.fstatSync(fd).size;if(size<2||size>16384)throw Error('Invalid native cache refresh notice');const bytes=Buffer.alloc(size);if(fs.readSync(fd,bytes,0,size,0)!==size)throw Error('Incomplete native cache refresh notice');const value=JSON.parse(bytes.toString('utf8'));
  const backupRoot=path.resolve(data,'engine-backups'),backup=typeof value.backupDirectory==='string'?path.resolve(value.backupDirectory):'';
  if(value.version!==1||!Number.isInteger(value.count)||value.count<1||value.count>4||typeof value.at!=='string'||value.at.length>50||!Number.isFinite(Date.parse(value.at))||!backup.startsWith(backupRoot+path.sep)||!/^config-refresh-[0-9TZ]+-[a-f0-9]{32}$/.test(path.relative(backupRoot,backup)))throw Error('Invalid native cache refresh notice');
  noLinks(backup);return {at:value.at,count:value.count,backupDirectory:backup};
 }catch(e){if(e.code==='ENOENT')return null;throw Error('Native cache refresh details are unavailable.');}finally{if(fd!==undefined)fs.closeSync(fd);}
};
