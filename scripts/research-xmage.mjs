// Read-only upstream inspection. Source snapshots remain ignored local research artifacts.
import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{dirname}from'node:path';
const root='.local/xmage-research';const sha=readFileSync(root+'/commit.txt','utf8').replace(/^\uFEFF/,'').trim();
const files=['LICENSE.txt','pom.xml','readme.md','Mage/pom.xml','Mage.Common/pom.xml','Mage.Server/pom.xml','Mage.Client/pom.xml','Mage.Sets/pom.xml','Mage.Tests/pom.xml',
'Mage.Common/src/main/java/mage/remote/SessionImpl.java','Mage.Common/src/main/java/mage/remote/Session.java','Mage.Common/src/main/java/mage/interfaces/MageServer.java','Mage.Common/src/main/java/mage/interfaces/callback/CallbackClient.java','Mage.Common/src/main/java/mage/interfaces/callback/ClientCallback.java',
'Mage.Client/src/main/java/mage/client/SessionHandler.java','Mage.Client/src/main/java/mage/client/remote/CallbackClientImpl.java','Mage.Common/src/main/java/mage/view/GameView.java','Mage.Common/src/main/java/mage/view/PlayerView.java','Mage.Common/src/main/java/mage/view/CardView.java',
'Mage.Server/src/main/java/mage/server/MageServerImpl.java','Mage.Server/src/main/java/mage/server/Main.java','Mage.Server/release/config/config.xml','Mage.Server/src/main/java/mage/server/game/GameCallback.java',
'Mage.Tests/src/test/java/org/mage/test/load/LoadCallbackClient.java','Mage.Tests/src/test/java/org/mage/test/serverside/GameViewTest.java'];
for(let start=0;start<files.length;start+=5)await Promise.all(files.slice(start,start+5).map(async file=>{const r=await fetch(`https://raw.githubusercontent.com/magefree/mage/${sha}/${file}`);if(!r.ok){console.log(r.status+' '+file);return}const p=root+'/source/'+file;mkdirSync(dirname(p),{recursive:true});writeFileSync(p,await r.text());}));
console.log('Pinned source inspected: '+sha);
