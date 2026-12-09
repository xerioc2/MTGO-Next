// External owned-desktop validation. No account secrets or gameplay strategy is packaged.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const passwords=new Map();
export async function signIn(c,host,p){
 const address=await host.locator('#server-address').textContent(),pin=(await host.locator('#server-fingerprint').inputValue()).replaceAll(' ','');
 await p.page.getByLabel('Account server address',{exact:true}).fill(address);await p.page.getByLabel('Account server fingerprint',{exact:true}).fill(pin);await c.postButton(p,'Review Account Server','/api/multiplayer/server/review');await p.page.getByLabel('I verified the account server fingerprint',{exact:true}).check();
 await p.page.getByLabel('Private account username',{exact:true}).fill('m40-upgrade-'+p.index);await p.page.getByLabel('Private account password',{exact:true}).fill(passwords.get(p.index));await p.page.getByLabel('Remember my private account',{exact:true}).check();await c.postButton(p,'Sign In','/api/multiplayer/accounts/sign-in');
 const identity=(await c.get(p,'/multiplayer')).lobby.identity;assert.equal(identity.persistentAccount,true);if(p.identity)assert.equal(identity.playerId,p.identity.playerId);p.identity=identity;
 const credential=JSON.parse(fs.readFileSync(path.join(c.root,'player-'+p.index,'multiplayer-private','player.json'),'utf8'));assert.equal(typeof credential.protected,'string');assert.equal(credential.accessToken,undefined);assert.ok(!JSON.stringify(credential).includes(passwords.get(p.index)));
}
export async function enroll(c,host,p){
 await host.getByRole('button',{name:'Issue Player Access Code',exact:true}).click();const code=await host.getByLabel('Personal player access code '+(p.index+1),{exact:true}).inputValue();passwords.set(p.index,crypto.randomUUID()+'-private');
 await p.page.getByLabel('Account server address',{exact:true}).fill(await host.locator('#server-address').textContent());await p.page.getByLabel('Account server fingerprint',{exact:true}).fill((await host.locator('#server-fingerprint').inputValue()).replaceAll(' ',''));await c.postButton(p,'Review Account Server','/api/multiplayer/server/review');await p.page.getByLabel('I verified the account server fingerprint',{exact:true}).check();
 await p.page.getByLabel('Private account username',{exact:true}).fill('m40-upgrade-'+p.index);await p.page.getByLabel('Private account password',{exact:true}).fill(passwords.get(p.index));await p.page.getByText('Create a private-server account',{exact:true}).click();await p.page.getByLabel('Account display name',{exact:true}).fill('Upgrade Human '+(p.index+1));await p.page.getByLabel('Account enrollment code',{exact:true}).fill(code);await c.postButton(p,'Create Account','/api/multiplayer/accounts/register');assert.equal(await p.page.getByLabel('Private account password',{exact:true}).inputValue(),'');await signIn(c,host,p);
}
