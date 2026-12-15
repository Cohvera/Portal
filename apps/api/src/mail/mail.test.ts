import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { GraphMail, MailError, mailConfig, retryDelay, fingerprint } from './graph';
import { MailStore } from './store';
import { CentralMail, sendFailure, sendPayload } from './service';
import { authContext } from '../auth/context';
import { mailAccess } from './controller';
const config=()=>mailConfig({MAIL_ENABLED:'true',ENTRA_TENANT_ID:'tenant',ENTRA_CLIENT_ID:'client',ENTRA_CLIENT_SECRET:'never-log-this'});
const json=(value:unknown,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers});
const sample=()=>({subject:'Test',body:'<p>Test</p>',contentType:'HTML',to:['remko@cohvera.be'],cc:['cc@example.test'],bcc:['bcc@example.test'],attachments:[{name:'document.pdf',contentType:'application/pdf',contentBytes:Buffer.from('%PDF-demo').toString('base64')}]});
test('app token cached, no session or /me, attachments and same-mailbox nextLink',async()=>{
  const calls:string[]=[];
  const graph=new GraphMail(config(),(async(url:any,options:any)=>{calls.push(String(url));
    if(String(url).includes('/oauth2/')){assert.equal(new URLSearchParams(options.body).get('grant_type'),'client_credentials');return json({access_token:'token',expires_in:3600});}
    assert.equal(options.headers.Authorization,'Bearer token');return json({value:[]});}) as typeof fetch);
  await graph.call('mailFolders/inbox/messages');await graph.call('mailFolders/inbox/messages');
  assert.equal(calls.filter(s=>s.includes('/oauth2/')).length,1);assert(!calls.some(s=>s.includes('/me/')));
  assert(graph.url('https://graph.microsoft.com/v1.0/users/warehouse@cohvera.be/mailFolders/inbox/messages/delta?$skiptoken=x').includes('skiptoken'));
  assert.throws(()=>graph.url('https://evil.example/steal'),/invalid_graph_link/);
  assert.throws(()=>graph.mailbox('other@cohvera.be'),/mailbox_forbidden/);
  assert.throws(()=>graph.url('messages/../../other/attachments'));
});
test('token renewal before expiry, 401 once, safe provider errors',async()=>{
  let tokens=0,gets=0;
  const graph=new GraphMail(config(),(async(url:any)=>{
    if(String(url).includes('/oauth2/')){tokens++;return json({access_token:'t'+tokens,expires_in:tokens===1?60:3600});}
    gets++;return gets===1?json({},401):json({value:[]});}) as typeof fetch);
  await graph.call('mailFolders/inbox/messages');assert.equal(tokens,2);await graph.call('mailFolders/inbox/messages');assert.equal(tokens,2);
});
test('send acceptance, throttling and uncertain results remain distinct',async()=>{
  assert.equal(sendFailure(new MailError('graph_http_429',60000),1,5).state,'RETRY');
  assert.equal(sendFailure(new MailError('graph_connection_failed',0,true),1,5).state,'UNKNOWN');
  assert.equal(sendFailure(new MailError('graph_http_503',0,true),1,5).state,'UNKNOWN');
  assert.equal(sendFailure(new MailError('graph_http_403'),1,5).state,'FAILED');
  assert.equal(sendFailure(new MailError('graph_http_429'),5,5).state,'FAILED');
  assert(retryDelay(1,'120')>=120000);assert(retryDelay(1,new Date(Date.now()+90000).toUTCString())>88000);
  const graph=new GraphMail(config(),(async(url:any)=>String(url).includes('/oauth2/')?json({access_token:'x',expires_in:3600}):new Response(null,{status:202})) as typeof fetch);
  assert.deepEqual(await graph.call('sendMail',sendPayload(sample())),{accepted:true});
});
test('send payload: HTML/Text, multiple recipients, BCC and bounded attachment data',()=>{
  const payload=sendPayload(sample());assert.equal(payload.saveToSentItems,true);assert.equal(payload.message.bccRecipients.length,1);
  assert.equal(sendPayload({...sample(),contentType:'Text'}).message.body.contentType,'Text');
  assert.throws(()=>sendPayload({...sample(),from:'other@cohvera.be'}));
  assert.throws(()=>sendPayload({...sample(),attachments:[{...sample().attachments[0],contentBytes:'not base64'}]}));
});
test('portal access is denied without mail permission, wrong modules are denied',()=>{
  assert.throws(()=>mailAccess('read'));
  const actor:any={id:'a',isActive:true,memberships:[]};
  authContext.run({actor,roles:['Portal.User'],mode:'entra'},()=>assert.throws(()=>mailAccess('send')));
  authContext.run({actor,roles:['Portal.Admin'],mode:'entra'},()=>{assert.equal(mailAccess('read'),'a');assert.throws(()=>mailAccess('send','unknown'));});
});

test('PostgreSQL persistence: delta replay, restart, PDF, outbox leases, dedup and ambiguity', {skip:!process.env.MAIL_TEST_PGLITE_MODULE},async()=>{
  // Optional disposable PostgreSQL/WASM engine. No dependency or change to the production runtime.
  const {PGlite}=await import(process.env.MAIL_TEST_PGLITE_MODULE!);
  const pg=new PGlite();await pg.exec(await readFile(resolve(__dirname,'../../../../packages/database/prisma/migrations/20261215120000_central_mail/migration.sql'),'utf8'));
  const wrap=(db:any):any=>({$queryRawUnsafe:async(sql:string,...args:any[])=>(await db.query(sql,args)).rows,
    $executeRawUnsafe:async(sql:string,...args:any[])=>(await db.query(sql,args)).affectedRows,
    $transaction:async(fn:any)=>db.transaction((tx:any)=>fn(wrap(tx)))});
  const store=new MailStore(wrap(pg)),c=config();
  const m={id:'remote-1',subject:'Warehouse PDF',body:{contentType:'html',content:'<p>Order</p>'},from:{emailAddress:{address:'supplier@example.test'}},toRecipients:[],ccRecipients:[],receivedDateTime:'2026-12-15T10:00:00Z'};
  const pdf={id:'a1','@odata.type':'#microsoft.graph.fileAttachment',name:'bon.pdf',contentType:'application/pdf',contentBytes:Buffer.from('%PDF-test').toString('base64')};
  await store.saveMessage(c.address,m,[pdf]);let messages=await store.list(c.address,0,'');assert.equal(messages.length,1);
  const id=messages[0].id;await store.acknowledge(c.address,id,messages[0].content_hash);
  await new MailStore(wrap(pg)).saveMessage(c.address,m,[pdf]);messages=await store.list(c.address,0,'PROCESSED');assert.equal(messages.length,1);
  const detail=await store.message(c.address,id);assert.equal(detail.attachments.length,1);
  assert.equal(Buffer.from((await store.attachment(c.address,detail.attachments[0].id)).content).toString(),'%PDF-test');
  await store.saveMessage(c.address,{...m,subject:'changed'},[pdf]);assert.equal((await store.list(c.address,0,'NEW')).length,1);
  assert.equal(await store.acknowledge(c.address,id,messages[0].content_hash),0);
  const lease=await store.syncLease(c.address,'owner');assert(lease);assert.equal(await store.syncLease(c.address,'other'),undefined);
  const next='https://graph.microsoft.com/v1.0/users/warehouse%40cohvera.be/mailFolders/inbox/messages/delta?$skiptoken=next';
  await store.checkpoint(c.address,'owner',next,null);await store.finishSync(c.address,'owner',0,null,5);
  assert.equal((await store.syncLease(c.address,'restart')).cursor,next);
  await store.finishSync(c.address,'restart',0,null,5);
  const payload=sendPayload(sample());const job=await store.enqueue(c.address,'inventory','actor','stable-key',payload);
  assert.equal((await store.enqueue(c.address,'inventory','actor','stable-key',payload)).id,job.id);
  await assert.rejects(()=>store.enqueue(c.address,'inventory','actor','stable-key',{...payload,extra:true}),/idempotency_conflict/);
  const claimed=await store.claim(c.address);assert.equal(claimed.id,job.id);assert.equal(await store.claim(c.address),undefined);
  await pg.query("UPDATE central_mail_outbox SET lease_until=now()-interval '1 second' WHERE id=$1",[job.id]);
  assert.equal(await new MailStore(wrap(pg)).claim(c.address),undefined);assert.equal((await store.job(c.address,job.id)).state,'UNKNOWN');
  const job2=await store.enqueue(c.address,'inventory','actor','stable-key-2',payload);let sends=0;
  const graph=new GraphMail(c,(async(url:any)=>{if(String(url).includes('/oauth2/'))return json({access_token:'x',expires_in:3600});sends++;throw Error('timeout');}) as typeof fetch);
  await new CentralMail(graph,store).sendOne();assert.equal((await store.job(c.address,job2.id)).state,'UNKNOWN');
  await new CentralMail(graph,new MailStore(wrap(pg))).sendOne();assert.equal(sends,1);
  const job3=await store.enqueue(c.address,'inventory','actor','stable-key-3',payload);
  const acceptedGraph=new GraphMail(c,(async(url:any)=>String(url).includes('/oauth2/')?json({access_token:'x',expires_in:3600}):new Response(null,{status:202})) as typeof fetch);
  await new CentralMail(acceptedGraph,store).sendOne();assert.equal((await store.job(c.address,job3.id)).state,'ACCEPTED');

  // Throttling survives a service restart and respects the due time.
  const job4=await store.enqueue(c.address,'inventory','actor','stable-key-4',payload);
  const throttled=new GraphMail(c,(async(url:any)=>String(url).includes('/oauth2/')?json({access_token:'x',expires_in:3600}):json({},429,{'Retry-After':'120'})) as typeof fetch);
  await new CentralMail(throttled,store).sendOne();assert.equal((await store.job(c.address,job4.id)).state,'RETRY');
  assert.equal(await new MailStore(wrap(pg)).claim(c.address),undefined);

  // Delta-page checkpoint persists before the next page fails. A new worker resumes there.
  await pg.query('DELETE FROM central_mail_sync');let round=0;const paths:string[]=[];
  const delta='https://graph.microsoft.com/v1.0/users/warehouse%40cohvera.be/mailFolders/inbox/messages/delta?$deltatoken=finished';
  const syncGraph=new GraphMail(c,(async(url:any)=>{
    const path=String(url);paths.push(path);
    if(path.includes('/oauth2/'))return json({access_token:'x',expires_in:3600});
    if(path.includes('/attachments'))return json({value:[pdf]});
    if(path.includes('$skiptoken=next'))return round===0?json({},503):json({value:[m],'@odata.deltaLink':delta});
    return json({value:[m],'@odata.nextLink':next});
  }) as typeof fetch);
  await new CentralMail(syncGraph,store).sync();
  assert.equal((await pg.query('SELECT cursor FROM central_mail_sync')).rows[0].cursor,next);
  await store.resetSync(c.address);round=1;paths.length=0;
  await new CentralMail(syncGraph,new MailStore(wrap(pg))).sync();assert.equal(paths[0],next);
  assert.equal((await pg.query('SELECT delta_link FROM central_mail_sync')).rows[0].delta_link,delta);
  assert.equal((await pg.query('SELECT COUNT(*)::int n FROM central_mail_attachments')).rows[0].n,1);
  const proofGraph=new GraphMail(c,(async(url:any)=>String(url).includes('/oauth2/')?json({access_token:'x',expires_in:3600}):json({value:[{id:'sent-copy',internetMessageHeaders:[{name:'x-cohvera-job-id',value:job3.id}]}]})) as typeof fetch);
  await new CentralMail(proofGraph,store).reconcile();assert.equal((await store.job(c.address,job3.id)).sent_copy_id,'sent-copy');
  await pg.close();
});
