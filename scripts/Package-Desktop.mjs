import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {packager} from '../src/desktop/node_modules/@electron/packager/dist/index.js';
const stage=path.resolve(process.argv[2]),runtime=path.join(stage,'runtime'),app=path.join(stage,'app');
const version=JSON.parse(fs.readFileSync(path.join(app,'package.json'),'utf8')).version;
if(!stage.startsWith(path.resolve('.local')+path.sep))throw Error('Package stage must remain in workspace .local');
fs.copyFileSync('src/desktop/Configure-LanFirewall.ps1',path.join(runtime,'gateway','Configure-LanFirewall.ps1'));
const files={};function tree(root){for(const e of fs.readdirSync(root,{withFileTypes:true})){const file=path.join(root,e.name);if(e.isSymbolicLink())throw Error('Runtime links are not supported');if(e.isDirectory())tree(file);else files[path.relative(runtime,file).replaceAll('\\','/')]=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}}
tree(runtime);fs.writeFileSync(path.join(runtime,'manifest.json'),JSON.stringify({version:1,files},null,2)+'\n');
const outputs=await packager({dir:app,out:path.join(stage,'distribution'),name:'MTGO Next',platform:'win32',arch:'x64',electronVersion:'45.6.1',appVersion:version,asar:true,extraResource:[runtime],prune:true,overwrite:false,win32metadata:{CompanyName:'MTGO Next independent project',FileDescription:'MTGO Next local Magic client',ProductName:'MTGO Next'}});
fs.copyFileSync('src/desktop/PORTABLE-README.txt',path.join(outputs[0],'READ ME.txt'));
for(const name of ['MTGO Next Multiplayer.exe','MTGO Next Server.exe'])fs.copyFileSync(path.join(outputs[0],'MTGO Next.exe'),path.join(outputs[0],name));
fs.writeFileSync(path.join(stage,'package-result.json'),JSON.stringify({directory:outputs[0],runtimeFiles:Object.keys(files).length,version,playerMode:true},null,2)+'\n');console.log(JSON.stringify({directory:outputs[0],runtimeFiles:Object.keys(files).length}));
