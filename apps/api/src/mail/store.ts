import { randomUUID } from 'node:crypto';
import { prisma } from '@cohvera/database';
import { fingerprint, MailError } from './graph';
type QueryDb = { $queryRawUnsafe: <T = any>(query: string, ...args: any[]) => Promise<T>; $executeRawUnsafe: (query: string, ...args: any[]) => Promise<number> };
type Db = QueryDb & { $transaction: (fn: (tx: QueryDb) => Promise<void>) => Promise<void> };
export class MailStore {
  constructor(private db: Db = prisma) {}
  async event(mailbox: string, id: string | null, kind: string, code: string | null = null) {
    await this.db.$executeRawUnsafe('INSERT INTO central_mail_events(mailbox,entity_id,kind,code) VALUES($1,$2,$3,$4)', mailbox,id,kind,code);
  }
  async syncLease(mailbox: string, owner: string) {
    await this.db.$executeRawUnsafe('INSERT INTO central_mail_sync(mailbox) VALUES($1) ON CONFLICT DO NOTHING',mailbox);
    const result = await this.db.$queryRawUnsafe<any[]>(`UPDATE central_mail_sync SET owner=$2,lease_until=now()+interval '5 minutes'
      WHERE mailbox=$1 AND state<>'FAILED' AND next_at<=now() AND (lease_until IS NULL OR lease_until<now()) RETURNING *`,mailbox,owner);
    return result[0];
  }
  async renew(mailbox: string, owner: string) {
    const n = await this.db.$executeRawUnsafe("UPDATE central_mail_sync SET lease_until=now()+interval '5 minutes' WHERE mailbox=$1 AND owner=$2 AND lease_until>now()",mailbox,owner);
    if (!n) throw new MailError('sync_lease_lost');
  }
  async saveMessage(mailbox: string, m: any, attachments: any[]) {
    const id = fingerprint([mailbox,m.id]);
    if (m['@removed']) { await this.db.$executeRawUnsafe('UPDATE central_mail_messages SET removed=true,updated_at=now() WHERE id=$1',id); return; }
    const html = m.body?.contentType?.toLowerCase() === 'html' ? m.body.content || '' : '';
    const text = html ? html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim() : m.body?.content || '';
    attachments.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    const hash = fingerprint([m.subject,m.from,m.toRecipients,m.ccRecipients,html,text,attachments]);
    // Message and attachments are committed together; replaying a delta page preserves prior processing for identical content.
    await this.db.$transaction(async tx => {
      await tx.$executeRawUnsafe(`INSERT INTO central_mail_messages(id,mailbox,remote_id,internet_id,conversation_id,subject,sender,recipients,cc,body_html,body_text,received_at,content_hash)
        VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9::jsonb,$10,$11,$12::timestamptz,$13)
        ON CONFLICT(mailbox,remote_id) DO UPDATE SET internet_id=EXCLUDED.internet_id,conversation_id=EXCLUDED.conversation_id,
        subject=EXCLUDED.subject,sender=EXCLUDED.sender,recipients=EXCLUDED.recipients,cc=EXCLUDED.cc,body_html=EXCLUDED.body_html,
        body_text=EXCLUDED.body_text,received_at=EXCLUDED.received_at,removed=false,updated_at=now(),
        processing_status=CASE WHEN central_mail_messages.content_hash=EXCLUDED.content_hash THEN central_mail_messages.processing_status ELSE 'NEW' END,content_hash=EXCLUDED.content_hash`,
        id,mailbox,m.id,m.internetMessageId || null,m.conversationId || null,m.subject || '',JSON.stringify(m.from || null),JSON.stringify(m.toRecipients || []),JSON.stringify(m.ccRecipients || []),html,text,m.receivedDateTime || null,hash);
      await tx.$executeRawUnsafe('DELETE FROM central_mail_attachments WHERE message_id=$1',id);
      for (const a of attachments) {
        if (!a.id) throw new MailError('attachment_id_missing');
        const supported = a['@odata.type'] === '#microsoft.graph.fileAttachment';
        const content = supported ? Buffer.from(a.contentBytes || '', 'base64') : null;
        await tx.$executeRawUnsafe(`INSERT INTO central_mail_attachments(id,message_id,remote_id,filename,content_type,content_hash,content,inline,supported)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,fingerprint([id,a.id]),id,a.id,a.name || 'bijlage',a.contentType || null,fingerprint(content?.toString('base64') || a),content,!!a.isInline,supported);
      }
    });
  }
  async checkpoint(mailbox: string, owner: string, next: string | null, delta: string | null) {
    const n = await this.db.$executeRawUnsafe(`UPDATE central_mail_sync SET cursor=$3,delta_link=COALESCE($4,delta_link),attempts=0,last_error=NULL,
      last_success=CASE WHEN $3::text IS NULL THEN now() ELSE last_success END,lease_until=now()+interval '5 minutes' WHERE mailbox=$1 AND owner=$2 AND lease_until>now()`,mailbox,owner,next,delta);
    if (!n) throw new MailError('sync_lease_lost');
  }
  async finishSync(mailbox: string, owner: string, delay: number, error: string | null, max: number, reset = false) {
    await this.db.$executeRawUnsafe(`UPDATE central_mail_sync SET owner=NULL,lease_until=NULL,next_at=now()+($3*interval '1 millisecond'),
      attempts=CASE WHEN $4::text IS NULL THEN 0 ELSE attempts+1 END,last_error=$4,
      state=CASE WHEN $4::text IS NOT NULL AND attempts+1 >= $5 THEN 'FAILED' ELSE 'READY' END,
      cursor=CASE WHEN $6 THEN NULL ELSE cursor END,delta_link=CASE WHEN $6 THEN NULL ELSE delta_link END WHERE mailbox=$1 AND owner=$2`,mailbox,owner,delay,error,max,reset);
  }
  async enqueue(mailbox: string, module: string, actor: string, key: string, payload: any) {
    const id=randomUUID(), hash=fingerprint(payload);
    await this.db.$executeRawUnsafe(`INSERT INTO central_mail_outbox(id,mailbox,module,actor_id,idempotency_key,content_hash,payload)
      VALUES($1,$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT(mailbox,idempotency_key) DO NOTHING`,id,mailbox,module,actor,key,hash,JSON.stringify(payload));
    const [job] = await this.db.$queryRawUnsafe<any[]>('SELECT id,state,content_hash,module,actor_id FROM central_mail_outbox WHERE mailbox=$1 AND idempotency_key=$2',mailbox,key);
    if (job.content_hash!==hash || job.module!==module || job.actor_id!==actor) throw new MailError('idempotency_conflict');
    return { id:job.id, state:job.state };
  }
  async claim(mailbox: string) {
    const expired = await this.db.$queryRawUnsafe<any[]>(`UPDATE central_mail_outbox SET state='UNKNOWN',last_error='worker_interrupted' WHERE mailbox=$1 AND state='SENDING' AND lease_until<now() RETURNING id`,mailbox);
    for (const row of expired) await this.event(mailbox,row.id,'send_unknown','worker_interrupted');
    const jobs=await this.db.$queryRawUnsafe<any[]>(`UPDATE central_mail_outbox SET state='SENDING',attempts=attempts+1,lease_until=now()+interval '3 minutes' WHERE id=(
      SELECT id FROM central_mail_outbox WHERE mailbox=$1 AND state IN ('QUEUED','RETRY') AND next_at<=now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,mailbox);
    return jobs[0];
  }
  async sent(id: string, state: string, code: string | null, delay=0) {
    await this.db.$executeRawUnsafe(`UPDATE central_mail_outbox SET state=$2,last_error=$3,lease_until=NULL,next_at=now()+($4*interval '1 millisecond'),
      accepted_at=CASE WHEN $2='ACCEPTED' THEN now() ELSE accepted_at END WHERE id=$1 AND state='SENDING'`,id,state,code,delay);
  }
  async pendingProof(mailbox: string) { return this.db.$queryRawUnsafe<any[]>("SELECT id FROM central_mail_outbox WHERE mailbox=$1 AND state IN ('ACCEPTED','UNKNOWN') AND sent_copy_id IS NULL AND next_at<=now() ORDER BY next_at,created_at LIMIT 100",mailbox); }
  async proofDeferred(ids: string[]) { for(const id of ids) await this.db.$executeRawUnsafe("UPDATE central_mail_outbox SET next_at=now()+interval '15 minutes' WHERE id=$1",id); }
  async proof(id: string, remoteId: string) { await this.db.$executeRawUnsafe('UPDATE central_mail_outbox SET sent_copy_id=$2 WHERE id=$1',id,remoteId); }
  async resetSync(mailbox: string) { await this.db.$executeRawUnsafe("UPDATE central_mail_sync SET attempts=0,state='READY',next_at=now(),last_error=NULL WHERE mailbox=$1",mailbox); }
  async status(mailbox: string) {
    const [sync] = await this.db.$queryRawUnsafe<any[]>('SELECT state,attempts,last_success,last_error,next_at,lease_until FROM central_mail_sync WHERE mailbox=$1',mailbox);
    const outbox=await this.db.$queryRawUnsafe<any[]>('SELECT state,COUNT(*)::int count FROM central_mail_outbox WHERE mailbox=$1 GROUP BY state',mailbox);
    return { sync:sync || null,outbox };
  }
  async list(mailbox: string, offset: number, status: string) { return this.db.$queryRawUnsafe<any[]>(`SELECT id,subject,sender,received_at,processing_status,removed,content_hash FROM central_mail_messages WHERE mailbox=$1 AND ($3='' OR processing_status=$3) ORDER BY received_at DESC NULLS LAST,id LIMIT 50 OFFSET $2`,mailbox,offset,status); }
  async message(mailbox: string, id: string) {
    const [row]=await this.db.$queryRawUnsafe<any[]>('SELECT * FROM central_mail_messages WHERE mailbox=$1 AND id=$2',mailbox,id); if (!row) return null;
    const attachments=await this.db.$queryRawUnsafe<any[]>('SELECT id,filename,content_type,inline,supported,octet_length(content) size FROM central_mail_attachments WHERE message_id=$1',id);
    return {...row,attachments};
  }
  async attachment(mailbox: string, id: string) { const [row]=await this.db.$queryRawUnsafe<any[]>('SELECT a.* FROM central_mail_attachments a JOIN central_mail_messages m ON m.id=a.message_id WHERE m.mailbox=$1 AND a.id=$2',mailbox,id); return row; }
  async acknowledge(mailbox: string,id: string,hash: string) { return this.db.$executeRawUnsafe("UPDATE central_mail_messages SET processing_status='PROCESSED' WHERE mailbox=$1 AND id=$2 AND content_hash=$3 AND removed=false",mailbox,id,hash); }
  async job(mailbox: string,id: string) { const [row]=await this.db.$queryRawUnsafe<any[]>('SELECT id,module,state,attempts,accepted_at,sent_copy_id,last_error,created_at FROM central_mail_outbox WHERE mailbox=$1 AND id=$2',mailbox,id);return row; }
}
