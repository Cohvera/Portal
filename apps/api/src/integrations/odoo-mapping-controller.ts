import {BadRequestException,Body,ConflictException,Controller,Get,Inject,Param,Post} from '@nestjs/common';
import {prisma} from '@cohvera/database';
import {isOdooCompany,type OdooCompanyIdentity} from '@cohvera/contracts';
import {context,membership} from '../auth/context';
import {currentProjectListWhere} from '../project-visibility';
import {OdooMiddleware} from './odoo';
import {OdooError} from './odoo-client';
import {assertRemoteCompany} from './odoo-projects';
import {mappingKey,mappingRows,parseStageOptions} from './odoo-mapping';
@Controller('companies/:companyCode/middleware/odoo')
export class OdooMappingController {
 constructor(@Inject(OdooMiddleware) private readonly middleware:OdooMiddleware){}
 private async options(code:string){
  if(!isOdooCompany(code))throw new BadRequestException('Selecteer Warco, Q-Home of Tomme.');
  const connection=await prisma.odooConnection.findUnique({where:{companyCode:code}});
  if(!connection?.testedAt)throw new BadRequestException('Sla de Odoo-verbinding op en test deze eerst.');
  try{
   const client=await this.middleware.client(code);
   const catalog=await client.call<{company:OdooCompanyIdentity;mappingSupported:boolean;stages:unknown}>('project.project','cohvera_stages',{company_code:code});
   assertRemoteCompany(catalog.company,{code,id:connection.odooCompanyId});
   if(catalog.mappingSupported!==true)throw new OdooError('Werk de Odoo-connector bij naar v0.4.0 voor fasenmapping.');
   const stages=parseStageOptions(catalog.stages,connection.odooCompanyId);
   const [projects,saved]=await Promise.all([
    prisma.project.findMany({where:await currentProjectListWhere(code),select:{status:true,externalSource:true,sourceStatusLabel:true,sourceStatusCode:true,sourceExtraFields:true}}),
    prisma.odooStatusMapping.findMany({where:{companyCode:code}}),
   ]);
   return {connection,stages,rows:mappingRows(projects,saved)};
  }catch(e){if(e instanceof BadRequestException)throw e;throw new BadRequestException(e instanceof OdooError?e.message:'Fasen ophalen is niet gelukt. Controleer de Odoo-connector en bedrijfsrechten.');}
 }
 @Get('status-mappings')
 async get(@Param('companyCode')code:string){
  membership(code,'projects.read');const {connection,rows,stages}=await this.options(code);
  return {mode:connection.statusMappingMode,revision:connection.statusMappingRevision,rows,stages};
 }
 @Post('status-mappings')
 async save(@Param('companyCode')code:string,@Body()body:unknown){
  membership(code,'projects.manage');const actor=context().actor;
  const b=body as {mode?:unknown;revision?:unknown;rows?:unknown};
  if(!b||!['automatic','manual'].includes(String(b.mode))||!Number.isSafeInteger(b.revision)||Number(b.revision)<0||!Array.isArray(b.rows)||b.rows.length>1000)throw new BadRequestException('Controleer de mappinginstellingen.');
  const {connection,rows,stages}=await this.options(code);
  const known=new Map(rows.map(r=>[mappingKey(r.source,r.key),r])),allowed=new Map(stages.map(s=>[s.id,s])),seen=new Set<string>();
  const selected=(b.rows as {source?:unknown;key?:unknown;stageId?:unknown}[]).flatMap(r=>{
   if(!r||typeof r.source!=='string'||typeof r.key!=='string')throw new BadRequestException('Ongeldige bronstatus.');
   const key=mappingKey(r.source,r.key),source=known.get(key);
   if(!source||seen.has(key))throw new BadRequestException('Onbekende of dubbele bronstatus. Vernieuw de lijst.');
   seen.add(key);if(r.stageId===null)return [];
   if(!Number.isSafeInteger(r.stageId))throw new BadRequestException('Selecteer een geldige Odoo-fase.');
   const stage=allowed.get(Number(r.stageId));
   if(!stage||stage.hasEmailTemplate)throw new BadRequestException('Deze fase is niet beschikbaar voor dit bedrijf of heeft een automatische e-mail.');
   return [{companyCode:code,source:source.source,sourceStatusKey:source.key,sourceStatusLabel:source.label,odooStageId:stage.id,odooStageName:stage.name}];
  });
  if(seen.size!==rows.length)throw new BadRequestException('De bronstatussen zijn gewijzigd. Vernieuw de lijst voor je opslaat.');
  await prisma.$transaction(async tx=>{
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${code}), 2061203)`;
   const updated=await tx.odooConnection.updateMany({where:{companyCode:code,apiKey:connection.apiKey,origin:connection.origin,database:connection.database,odooCompanyId:connection.odooCompanyId,statusMappingRevision:Number(b.revision),OR:[{leaseUntil:null},{leaseUntil:{lte:new Date()}}]},data:{statusMappingMode:String(b.mode),statusMappingRevision:{increment:1},enabled:false,nextSyncAt:null}});
   if(!updated.count)throw new ConflictException('Er loopt een synchronisatie of de instellingen zijn gewijzigd. Vernieuw de pagina en probeer opnieuw.');
   await tx.odooStatusMapping.deleteMany({where:{companyCode:code}});
   if(selected.length)await tx.odooStatusMapping.createMany({data:selected});
   await tx.auditLog.create({data:{companyId:connection.companyId,userId:actor.id,action:'odoo.status-mapping.updated',metadata:{mode:String(b.mode),mappings:selected.map(({companyCode,...r})=>r),automaticSyncPaused:true}}});
  });
  return {saved:true,automaticSyncPaused:true};
 }
}
