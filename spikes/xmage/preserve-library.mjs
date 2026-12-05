// Read-only baseline of the owned application library before a portable upgrade test.
import fs from 'node:fs';import path from 'node:path';import {DatabaseSync} from 'node:sqlite';
const source=path.join(process.env.APPDATA,'MTGO Next','library.sqlite'),root=path.resolve('.local/delivery-preserve',new Date().toISOString().replaceAll(/[:.]/g,'-'));fs.mkdirSync(root,{recursive:true});
const db=new DatabaseSync(source,{readOnly:true});let baseline;try{baseline={at:new Date().toISOString(),rows:db.prepare('select id,revision,data from decks order by id').all().map(r=>({...r})),inventory:db.prepare('select * from inventory order by card_id').all().map(r=>({...r}))};}finally{db.close();}
for(const suffix of ['','-wal','-shm'])if(fs.existsSync(source+suffix))fs.copyFileSync(source+suffix,path.join(root,'library.sqlite'+suffix));
const file=path.join(root,'baseline.json');fs.writeFileSync(file,JSON.stringify(baseline,null,2)+'\n');fs.writeFileSync('.local/library-preservation-current.json',JSON.stringify({root,source,baseline:file},null,2)+'\n');console.log(JSON.stringify({decks:baseline.rows.length,inventoryRows:baseline.inventory.length,backup:root}));
