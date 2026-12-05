import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OdooClient,odooOrigin,seal,unseal} from './odoo-client';
import {assertRemoteCompany,parseExchange,parseSnapshot,snapshot} from './odoo-projects';
const data={name:'Project',customer:'Klant',owner:'Remko',status:'Actief',dueDate:null};
test('outbound project status is the visible Plenion or Teamleader source status',()=>{
 for(const externalSource of ['PLENION','TEAMLEADER']){
  const project={...data,externalSource,sourceStatusLabel:'07 - In uitvoering'};
  assert.equal(snapshot(project).status,'07 - In uitvoering');
  assert.equal(snapshot(project,false).status,'Actief');
 }
 assert.equal(snapshot({...data,externalSource:'ODOO',sourceStatusLabel:'ignored'}).status,'Actief');
});
test('JSON-2 uses fixed server origin, credentials and company scope',async()=>{
 const send:typeof fetch=async(url,init)=>{
  assert.equal(String(url),'https://odoo.cohvera.be/json/2/project.project/cohvera_exchange');
  assert.equal((init!.headers as Record<string,string>).Authorization,'Bearer secret');
  assert.equal((init!.headers as Record<string,string>)['X-Odoo-Database'],'cohvera');
  assert.deepEqual(JSON.parse(init!.body as string).context,{allowed_company_ids:[7],lang:'nl_BE'});
  assert.equal(init!.redirect,'error');
  return new Response(JSON.stringify({ok:true}));
 };
 const client=new OdooClient({database:'cohvera',companyId:7,apiKey:'secret'},send);
 assert.deepEqual(await client.call('project.project','cohvera_exchange',{context:{allowed_company_ids:[99]}}),{ok:true});
 await assert.rejects(client.call('../admin','read'));
 await assert.rejects(client.call('project.project','_private'));
});
test('remote errors never echo secrets or arbitrary remote exception text',async()=>{
 for(const status of [400,401,403,404,500]){
  const client=new OdooClient({database:'db',companyId:1,apiKey:'private-key'},async()=>new Response('private-key secret traceback',{status}));
  await assert.rejects(client.call('project.project','read'),e=>e instanceof Error&&!/private-key|traceback/.test(e.message));
 }
});
test('network failures and malformed JSON are sanitised',async()=>{
 for(const send of [async()=>{throw new Error('private-key');},async()=>new Response('invalid')]){
  const client=new OdooClient({database:'db',companyId:1,apiKey:'private-key'},send);
  await assert.rejects(client.call('project.project','read'),e=>e instanceof Error&&!e.message.includes('private-key'));
 }
});
test('API key is encrypted with authenticated encryption and tampering is rejected',()=>{
 const before=process.env.ODOO_TOKEN_ENCRYPTION_KEY;
 try{
  process.env.ODOO_TOKEN_ENCRYPTION_KEY='ab'.repeat(32);
  const token=seal('private-key');assert.equal(unseal(token),'private-key');assert.ok(!token.includes('private-key'));
  assert.notEqual(seal('private-key'),token);
  const bytes=Buffer.from(token,'base64');bytes[15]^=1;assert.throws(()=>unseal(bytes.toString('base64')));
  process.env.ODOO_TOKEN_ENCRYPTION_KEY='';assert.throws(()=>seal('private-key'));
 }finally{if(before===undefined)delete process.env.ODOO_TOKEN_ENCRYPTION_KEY;else process.env.ODOO_TOKEN_ENCRYPTION_KEY=before;}
});
test('origin rejects credentials, HTTP and paths',()=>{
 const before=process.env.ODOO_URL;
 try{for(const url of ['http://odoo.cohvera.be','https://user:pass@odoo.cohvera.be','https://odoo.cohvera.be/path']){process.env.ODOO_URL=url;assert.throws(()=>odooOrigin());}}
 finally{if(before===undefined)delete process.env.ODOO_URL;else process.env.ODOO_URL=before;}
});
test('remote snapshots and outcomes must satisfy the contract before local mutation',()=>{
 assert.deepEqual(parseSnapshot({...data,unexpected:'ignored'}),data);
 for(const bad of [{...data,name:''},{...data,dueDate:'2026-02-31'},{...data,dueDate:'garbage'},{...data,owner:3}])assert.throws(()=>parseSnapshot(bad));
 assert.throws(()=>parseExchange({company:{id:7,code:'TOMME'},id:-1,state:'updated',data,conflicts:[]},{id:7,code:'TOMME'}));
 assert.throws(()=>parseExchange({company:{id:7,code:'TOMME'},id:1,state:'updated',data,conflicts:['apiKey']},{id:7,code:'TOMME'}));
 assert.equal(parseExchange({company:{id:7,code:'TOMME'},id:1,state:'unchanged',data,conflicts:[]},{id:7,code:'TOMME'}).id,1);
});
