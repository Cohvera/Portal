import { Body, Controller, Get, Post, Param, Query, Res, BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import { context } from '../auth/context';
import { isPortalAdmin } from '../auth/policy';
import { GraphMail, MailError } from './graph';
import { MailStore } from './store';
import { sendPayload } from './service';
export function mailAccess(operation:'read'|'process'|'send'|'manage',module='portal') {
  const ctx=context();
  const modules=(process.env.MAIL_ALLOWED_MODULES||'portal,inventory').split(',').map(s=>s.trim());
  if(!modules.includes(module))throw new ForbiddenException('Deze module mag de mailservice niet gebruiken.');
  const permission='mail.warehouse.'+operation;
  if(!isPortalAdmin(ctx.roles)&&!ctx.actor.memberships.some(m=>m.company.isActive&&m.role.permissions.some(p=>p.permission.key===permission)))
    throw new ForbiddenException('Geen toegang tot deze mailboxfunctie.');
  return ctx.actor.id;
}
@Controller('mail')
export class MailController {
  private store=new MailStore();
  @Get('status') async status(){mailAccess('read');const g=new GraphMail(),c=g.config;return {...await this.store.status(c.address),enabled:c.enabled,mailbox:c.address,configured:!!(c.tenant&&c.client&&c.secret)};}
  @Post('sync/retry') async retry(){mailAccess('manage');await this.store.resetSync(new GraphMail().config.address);return {scheduled:true};}
  @Get('messages') async list(@Query('offset') offset='0',@Query('status') status=''){
    mailAccess('read');if(!/^\d{1,8}$/.test(offset)||!['','NEW','PROCESSED'].includes(status))throw new BadRequestException('Ongeldig filter.');
    return this.store.list(new GraphMail().config.address,Number(offset),status);
  }
  @Get('messages/:id') async message(@Param('id') id:string){mailAccess('read');const row=await this.store.message(new GraphMail().config.address,id);if(!row)throw new NotFoundException();return row;}
  @Get('attachments/:id') async attachment(@Param('id') id:string,@Res() response:Response){
    mailAccess('read');const row=await this.store.attachment(new GraphMail().config.address,id);if(!row||!row.supported)throw new NotFoundException();
    response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Content-Security-Policy',"sandbox; default-src 'none'");
    response.setHeader('Content-Type','application/octet-stream');response.setHeader('Content-Disposition',`attachment; filename*=UTF-8''${encodeURIComponent(row.filename)}`);response.send(row.content);
  }
  @Post('messages/:id/processed') async acknowledge(@Param('id') id:string,@Body() body:{contentHash:string;module:string}){
    if(!body || typeof body!=='object')throw new BadRequestException();
    const actor=mailAccess('process',body.module);if(typeof body.contentHash!=='string')throw new BadRequestException();const mailbox=new GraphMail().config.address;
    if(!await this.store.acknowledge(mailbox,id,body.contentHash))throw new ConflictException('De mail is intussen gewijzigd of verwijderd.');
    await this.store.event(mailbox,id,'processed',`${body.module}:${actor}`);return {processed:true};
  }
  @Post('outbox') async enqueue(@Body() body:{module:string;idempotencyKey:string;mail:unknown}){
    if(!body || typeof body!=='object')throw new BadRequestException();
    const actor=mailAccess('send',body.module);const graph=new GraphMail();
    if(!graph.config.enabled)throw new ConflictException('De mailservice staat uit.');
    if(!body.module||typeof body.idempotencyKey!=='string'||!/^[A-Za-z0-9_.:-]{8,128}$/.test(body.idempotencyKey))throw new BadRequestException('Gebruik een vaste unieke idempotentiesleutel.');
    let payload: ReturnType<typeof sendPayload>;
    try {payload=sendPayload(body.mail);}catch{throw new BadRequestException('Ongeldige mail of te grote bijlagen.');}
    let job;
    try {job=await this.store.enqueue(graph.config.address,body.module,actor,body.idempotencyKey,payload);}
    catch(e){if(e instanceof MailError&&e.code==='idempotency_conflict')throw new ConflictException('Deze sleutel hoort al bij een andere verzending.');throw e;}
    await this.store.event(graph.config.address,job.id,'queued',`${body.module}:${actor}`);return job;
  }
  @Get('outbox/:id') async job(@Param('id') id:string){mailAccess('send');const row=await this.store.job(new GraphMail().config.address,id);if(!row)throw new NotFoundException();return row;}
}
