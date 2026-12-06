// External QA precondition: select an actually completed Aggro run on the exact current artifact.
import fs from 'node:fs';import path from 'node:path';
const pkg=JSON.parse(fs.readFileSync('.local/m33-package.json','utf8'));const sourceSha=process.argv.find(a=>a.startsWith('--source-sha='))?.slice(13)??pkg.sha256;let proof;
for(const name of fs.readdirSync('.local/m33-gameplay-qa').filter(n=>/^2026/.test(n)).sort()){
 const root=path.resolve('.local/m33-gameplay-qa',name),result=path.join(root,'report.json');if(!fs.existsSync(result))continue;const r=JSON.parse(fs.readFileSync(result));
 const run=r.runs?.find(x=>x.name==='Aggro'&&x.completeMatch);if(r.archiveSha256===sourceSha&&run)proof={root,result,completedAggro:true,archiveSha256:r.archiveSha256,targetArchiveSha256:pkg.sha256,sourceReportPassed:r.passed};
}
if(!proof)throw Error('Complete the current portable Aggro match before recovery/lifecycle checks');
if(process.argv.includes('--clone-profile')){
 const {DatabaseSync,backup}=await import('node:sqlite');const fresh=path.resolve('.local/m33-recovery-qa',new Date().toISOString().replaceAll(/[:.]/g,'-'));fs.mkdirSync(fresh,{recursive:true});const db=new DatabaseSync(path.join(proof.root,'library.sqlite'),{readOnly:true});try{await backup(db,path.join(fresh,'library.sqlite'));}finally{db.close();}proof.sourceProfile=proof.root;proof.root=fresh;
}
fs.writeFileSync('.local/m33-aggro-proof.json',JSON.stringify(proof,null,2)+'\n');console.log('Selected completed final-artifact Aggro baseline; aggregate source-report status retained separately.');
