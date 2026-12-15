import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { GraphMail, MailError, retryDelay } from './graph';
import { MailStore } from './store';
const email=z.string().email().max(254);
const attachment=z.object({name:z.string().min(1).max(255),contentType:z.string().min(1).max(150),contentBytes:z.string().max(3_400_000)}).strict();
const outgoing=z.object({subject:z.string().min(1).max(998),body:z.string().max(200_000),contentType:z.enum(['HTML','Text']),
  to:z.array(email).min(1).max(50),cc:z.array(email).max(50).default([]),bcc:z.array(email).max(50).default([]),attachments:z.array(attachment).max(20).default([])}).strict();
export function sendPayload(input: unknown) {
  const data=outgoing.parse(input); let bytes=0;
  if (data.to.length+data.cc.length+data.bcc.length>100) throw new MailError('too_many_recipients');
  for(const a of data.attachments) {
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(a.contentBytes)) throw new MailError('invalid_attachment_base64');
    bytes+=Buffer.byteLength(a.contentBytes,'base64');
  }
  if (bytes>2_500_000) throw new MailError('attachments_too_large');
  const recipients=(list:string[])=>list.map(address=>({emailAddress:{address}}));
  return {message:{subject:data.subject,body:{contentType:data.contentType,content:data.body},toRecipients:recipients(data.to),ccRecipients:recipients(data.cc),bccRecipients:recipients(data.bcc),
    attachments:data.attachments.map(a=>({'@odata.type':'#microsoft.graph.fileAttachment',...a}))},saveToSentItems:true};
}
export function sendFailure(error: unknown, attempts: number, max: number) {
  const e=error instanceof MailError?error:new MailError('unexpected_failure',0,true);
  const retryable=/^(graph_http_429|token_connection_failed|token_temporarily_unavailable)$/.test(e.code);
  return {state:e.ambiguous?'UNKNOWN':retryable&&attempts<max?'RETRY':'FAILED',code:e.code,delay:Math.max(retryDelay(attempts),e.retryAfter)};
}
export class CentralMail {
  constructor(public graph=new GraphMail(),public store=new MailStore()) {}
  async sync() {
    const c=this.graph.config,owner=randomUUID(),state=await this.store.syncLease(c.address,owner); if(!state)return;
    try {
      let path=state.cursor || state.delta_link || 'mailFolders/inbox/messages/delta?$select=id,internetMessageId,conversationId,subject,from,toRecipients,ccRecipients,body,receivedDateTime,hasAttachments&$top=50';
      // A bounded batch lets sending and graceful shutdown run even during the first large Inbox import.
      for(let pageNumber=0;pageNumber<10;pageNumber++) {
        const page=await this.graph.call(path);
        if(!Array.isArray(page.value)||(!page['@odata.nextLink']&&!page['@odata.deltaLink']))throw new MailError('invalid_delta_page');
        if(page['@odata.nextLink'])this.graph.url(page['@odata.nextLink']);
        if(page['@odata.deltaLink'])this.graph.url(page['@odata.deltaLink']);
        for(const m of page.value) {
          if(typeof m.id!=='string')throw new MailError('message_id_missing');
          await this.store.renew(c.address,owner);
          const files=m['@removed']?[]:await this.graph.attachments(m.id);
          await this.store.saveMessage(c.address,m,files);
        }
        await this.store.checkpoint(c.address,owner,page['@odata.nextLink']||null,page['@odata.deltaLink']||null);
        if(!page['@odata.nextLink'])break;
        path=page['@odata.nextLink'];
      }
      await this.store.finishSync(c.address,owner,c.interval*1000,null,c.retries);
    } catch(error) {
      const e=error instanceof MailError?error:new MailError('sync_storage_or_processing_failed');
      const reset=e.code==='graph_http_410';
      await this.store.finishSync(c.address,owner,Math.max(c.interval*1000,retryDelay(state.attempts+1),e.retryAfter),e.code,c.retries,reset);
      await this.store.event(c.address,null,'sync_failed',e.code);
    }
  }
  async sendOne() {
    const c=this.graph.config,job=await this.store.claim(c.address);if(!job)return false;
    // Claim is durable before dispatch. Any crash while SENDING becomes UNKNOWN after the lease expires.
    try {
      await this.graph.call('sendMail',{...job.payload,message:{...job.payload.message,internetMessageHeaders:[{name:'x-cohvera-job-id',value:job.id}]}});
      await this.store.sent(job.id,'ACCEPTED',null);
      await this.store.event(c.address,job.id,'send_accepted');
    } catch(error) {
      const result=sendFailure(error,job.attempts,c.retries);
      await this.store.sent(job.id,result.state,result.code,result.delay);
      await this.store.event(c.address,job.id,'send_'+result.state.toLowerCase(),result.code);
    }
    return true;
  }
  async reconcile() {
    const c=this.graph.config,jobs=await this.store.pendingProof(c.address);if(!jobs.length)return;
    const pending=new Set(jobs.map(j=>j.id));
    await this.store.proofDeferred(jobs.map(j=>j.id));
    try {
      let path:string|undefined='mailFolders/sentitems/messages?$select=id,internetMessageHeaders,sentDateTime&$top=50&$orderby=sentDateTime%20desc';
      for(let i=0;path&&i<10&&pending.size;i++) {
        const page=await this.graph.call(path);if(!Array.isArray(page.value))throw new MailError('invalid_sent_items');
        for(const m of page.value) { const id=m.internetMessageHeaders?.find((h:any)=>h.name?.toLowerCase()==='x-cohvera-job-id')?.value;
          if(pending.has(id)){await this.store.proof(id,m.id);pending.delete(id);await this.store.event(c.address,id,'sent_copy_found');} }
        path=page['@odata.nextLink'];
      }
    } catch { await this.store.event(c.address,null,'sent_copy_check_failed','sent_items_unavailable'); }
  }
}
