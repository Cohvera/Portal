import {BadRequestException,Body,ConflictException,Controller,Get,Inject,Injectable,Logger,OnModuleDestroy,OnModuleInit,Param,Post} from '@nestjs/common';
import {createHash,randomUUID} from 'node:crypto';
import {prisma} from '@cohvera/database';
import {isOdooCompany,odooCompanies,odooProtocol,sourceOwnsProjectStatus,type OdooCompanyIdentity} from '@cohvera/contracts';
import {membership,portalAdmin} from '../auth/context';
import {currentProjectListWhere} from '../project-visibility';
import {encryptionKey,OdooClient,OdooError,odooOrigin,seal,unseal} from './odoo-client';
import {assertRemoteCompany,parseExchange,parseSnapshot,snapshot} from './odoo-projects';
import {mappingKey,parseStageOptions,sourceStatusIdentity} from './odoo-mapping';
const INTERVAL=15*60000,LEASE=15*60000;
const idle=(now:Date)=>({OR:[{leaseUntil:null},{leaseUntil:{lte:now}}]});
const safeError=(e:unknown)=>e instanceof OdooError?e.message:'Synchronisatie onderbroken. Controleer configuratie en database. Reeds bevestigde projecten blijven behouden; opnieuw proberen is veilig.';
function supported(code:string){if(!isOdooCompany(code))throw new BadRequestException('Odoo Enterprise is ingericht voor Warco, Q-Home en Tomme. Selecteer een van deze bedrijven.');}

@Injectable()
export class OdooMiddleware implements OnModuleInit,OnModuleDestroy {
  private timer?:NodeJS.Timeout;
  private checking=false;
  private readonly logger=new Logger(OdooMiddleware.name);
  onModuleInit(){this.timer=setInterval(()=>void this.tick(),30000);this.timer.unref();}
  onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
  async tick(){
    if(this.checking)return;
    this.checking=true;
    try{
      const rows=await prisma.odooConnection.findMany({where:{companyCode:{in:Object.keys(odooCompanies)},enabled:true,testedAt:{not:null},nextSyncAt:{lte:new Date()},...idle(new Date())},select:{companyCode:true}});
      for(const row of rows)await this.start(row.companyCode,false,true);
    }catch{this.logger.warn('Odoo-planner kon niet controleren. Controleer de database en migraties.');}
    finally{this.checking=false;}
  }
  async client(code:string){
    supported(code);
    const row=await prisma.odooConnection.findUniqueOrThrow({where:{companyCode:code},include:{company:{select:{code:true,isActive:true}}}});
    if(row.company.code!==code||!row.company.isActive)throw new OdooError('De Odoo-verbinding hoort niet bij dit actieve Portal-bedrijf.');
    if(row.origin!==odooOrigin())throw new OdooError('Het Odoo-serveradres is gewijzigd. Migreer de verbinding voordat je opnieuw synchroniseert.');
    return new OdooClient({database:row.database,companyId:row.odooCompanyId,apiKey:unseal(row.apiKey)});
  }
  async start(code:string,preview:boolean,automatic=false){
    supported(code);
    const company=await prisma.company.findUnique({where:{code},select:{isActive:true}});
    if(!company?.isActive)throw new BadRequestException('Bedrijf is niet actief.');
    const now=new Date(),leaseId=randomUUID();
    const claimed=await prisma.$transaction(async tx=>{
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${code}), 2061203)`;
      return tx.odooConnection.updateMany({where:{companyCode:code,testedAt:{not:null},...(automatic?{enabled:true,nextSyncAt:{lte:now}}:{}),...idle(now)},data:{leaseId,leaseUntil:new Date(now.getTime()+LEASE),nextSyncAt:new Date(now.getTime()+INTERVAL)}});
    });
    if(!claimed.count){if(automatic)return;throw new ConflictException('Test eerst de verbinding of wacht tot de lopende synchronisatie klaar is.');}
    void this.run(code,leaseId,preview).catch(()=>this.logger.error('Odoo-resultaat kon niet worden opgeslagen. Controleer de database.'));
    return {accepted:true};
  }
  private async run(code:string,leaseId:string,preview:boolean){
    let runId:string|undefined,processed=0,conflicts=0,error:string|null=null;
    const details:{name:string;action:string;fields:string[]}[]=[];
    const detail=(name:string,action:string,fields:string[]=[])=>{if(details.length<100)details.push({name,action,fields});};
    try{
      await prisma.odooSyncRun.updateMany({where:{companyCode:code,finishedAt:null},data:{finishedAt:new Date(),error:'Vorige synchronisatie onderbroken. Deze poging hervat via de vaste projectcodes.'}});
      const run=await prisma.odooSyncRun.create({data:{companyCode:code,preview}});runId=run.id;
      const client=await this.client(code);
      const company=await prisma.company.findUniqueOrThrow({where:{code}});
      const connection=await prisma.odooConnection.findUniqueOrThrow({where:{companyCode:code}});
      if(connection.companyId!==company.id)throw new OdooError('De Odoo-verbinding hoort bij een ander Portal-bedrijf.');
      const expected={code,id:connection.odooCompanyId};
      const manual=connection.statusMappingMode==='manual';
      const mappings=manual?await prisma.odooStatusMapping.findMany({where:{companyCode:code}}):[];
      const byStatus=new Map(mappings.map(m=>[mappingKey(m.source,m.sourceStatusKey),m.odooStageId]));
      const available=new Map<number,{hasEmailTemplate:boolean}>();
      if(manual){
        const catalog=await client.call<{company:OdooCompanyIdentity;mappingSupported:boolean;stages:unknown}>('project.project','cohvera_stages',{company_code:code});
        assertRemoteCompany(catalog.company,expected);
        if(catalog.mappingSupported!==true)throw new OdooError('Werk de Odoo-connector bij naar v0.4.0 voor fasenmapping.');
        for(const stage of parseStageOptions(catalog.stages,connection.odooCompanyId))available.set(stage.id,stage);
      }
      const check=async(db:Pick<typeof prisma,'odooConnection'>=prisma)=>{
        const now=new Date();
        const renewed=await db.odooConnection.updateMany({where:{companyCode:code,leaseId,leaseUntil:{gt:now}},data:{leaseUntil:new Date(now.getTime()+LEASE)}});
        if(!renewed.count)throw new OdooError('Synchronisatielease verlopen. Start opnieuw.');
      };
      // Only Odoo projects explicitly marked for this Portal company are imported.
      let after=0;
      while(true){
        await check();
        const rows=await client.call<{company:OdooCompanyIdentity;id:number;data:unknown}[]>('project.project','cohvera_candidates',{company_code:code,after_id:after});
        if(!Array.isArray(rows)||rows.length>100)throw new OdooError('Ongeldige Odoo-projectselectie.');
        if(!rows.length)break;
        for(const row of rows){
          assertRemoteCompany(row.company,expected);
          if(!Number.isSafeInteger(row.id)||row.id<=after)throw new OdooError('Ongeldige Odoo-projectvolgorde.');
          after=row.id;const data=parseSnapshot(row.data);
          detail(data.name,'Odoo → Portal: nieuw project');
          if(preview){processed++;continue;}
          const id='odoo-'+createHash('sha256').update(code+':'+row.id).digest('hex').slice(0,32);
          await prisma.$transaction(async tx=>{
            await check(tx);
            const p=await tx.project.upsert({where:{companyId_externalSource_externalId:{companyId:company.id,externalSource:'ODOO',externalId:String(row.id)}},
              create:{id,companyId:company.id,externalSource:'ODOO',externalId:String(row.id),...data,dueDate:data.dueDate?new Date(data.dueDate):null},update:{}});
            await tx.odooProjectLink.upsert({where:{companyCode_projectId:{companyCode:code,projectId:p.id}},create:{companyCode:code,companyId:company.id,projectId:p.id,remoteId:row.id,baseline:data},update:{}});
          });
        }
      }
      const projects=await prisma.project.findMany({where:await currentProjectListWhere(code),orderBy:{id:'asc'}});
      for(const p of projects){
        await check();
        const link=await prisma.odooProjectLink.findUnique({where:{companyCode_projectId:{companyCode:code,projectId:p.id}}});
        const local=snapshot(p);
        if(p.companyId!==company.id||(link&&link.companyId!==company.id))throw new OdooError('Project en Odoo-koppeling horen niet bij hetzelfde Portal-bedrijf.');
        const statusReadonly=sourceOwnsProjectStatus(p);
        const identity=sourceStatusIdentity(p),mappedStageId=manual&&identity?byStatus.get(mappingKey(identity.source,identity.key)):undefined;
        if(manual&&statusReadonly&&(!mappedStageId||!available.has(mappedStageId)||available.get(mappedStageId)!.hasEmailTemplate)){
          const issue=`Geen beschikbare Odoo-fase gekoppeld aan ${p.externalSource}-status “${local.status}”. Stel de statusmapping in de Odoo-middleware in. Dit project is overgeslagen.`;
          conflicts++;detail(p.name,issue);
          if(!preview)await prisma.$transaction(async tx=>{
            await check(tx);
            await tx.odooProjectLink.upsert({where:{companyCode_projectId:{companyCode:code,projectId:p.id}},create:{companyCode:code,companyId:company.id,projectId:p.id,issue},update:{issue}});
          });
          continue;
        }
        const result=parseExchange(await client.call('project.project','cohvera_exchange',{company_code:code,portal_id:p.id,remote_id:link?.remoteId??null,data:local,base:link?.baseline??null,dry_run:preview,status_readonly:statusReadonly,...(mappedStageId?{mapped_stage_id:mappedStageId}:{})}),expected);
        if(mappedStageId&&result.state!=='conflict'&&result.phase?.targetId!==mappedStageId)throw new OdooError('Odoo heeft de gekozen fasenmapping niet bevestigd. Controleer de connectorversie.');
        if(statusReadonly&&result.state!=='conflict'&&result.data.status!==local.status)throw new OdooError('Odoo mag de bronstatus van Plenion of Teamleader niet wijzigen. Werk de connector bij en controleer de statuskoppeling.');
        if(result.state==='conflict')conflicts++;
        detail(p.name,result.state==='conflict'?'Conflict':result.state==='created'?'Portal → Odoo: nieuw project':JSON.stringify(local)!==JSON.stringify(result.data)?'Odoo → Portal: gewijzigd':result.state==='updated'?'Portal → Odoo: gewijzigd':'Ongewijzigd',result.conflicts);
        if(mappedStageId&&result.phase)detail(p.name,`Odoo-fase: ${result.phase.name||'Geen fase'} → ${result.phase.targetName} (bron: ${local.status})`);
        if(preview){processed++;continue;}
        if(result.state==='conflict'){
          const issue=statusReadonly&&result.conflicts.includes('status')
            ? `De status wordt beheerd in ${p.externalSource}. De afwijkende Odoo-fase is niet overgenomen. Controleer de bronstatus en zet de Odoo-fase gelijk voordat je opnieuw synchroniseert. Er wordt niet teruggeschreven naar ${p.externalSource}.`
            : `Conflicterende velden: ${result.conflicts.join(', ')}. Maak de waarden aan beide kanten gelijk en synchroniseer opnieuw.`;
          await prisma.$transaction(async tx=>{
            await check(tx);
            await tx.odooProjectLink.upsert({where:{companyCode_projectId:{companyCode:code,projectId:p.id}},create:{companyCode:code,companyId:company.id,projectId:p.id,remoteId:result.id,issue},update:{issue}});
          });
          continue;
        }
        if(!result.id)throw new OdooError('Odoo-projectcode ontbreekt na synchronisatie.');
        await prisma.$transaction(async tx=>{
          await check(tx);
          // Compare-and-set protects edits made in Portal while the Odoo request was in flight.
          const updated=await tx.project.updateMany({where:{id:p.id,companyId:company.id,...snapshot(p,false),dueDate:p.dueDate,externalSource:p.externalSource,sourceStatusLabel:p.sourceStatusLabel},data:{...result.data,...(statusReadonly?{status:p.status}:{}),dueDate:result.data.dueDate?new Date(result.data.dueDate):null}});
          if(!updated.count)throw new OdooError('Een project is tijdens synchroniseren gewijzigd. Start opnieuw; de wijziging blijft behouden.');
          await tx.odooProjectLink.upsert({where:{companyCode_projectId:{companyCode:code,projectId:p.id}},create:{companyCode:code,companyId:company.id,projectId:p.id,remoteId:result.id,baseline:result.data},update:{remoteId:result.id,baseline:result.data,issue:null}});
        });
        processed++;
      }
    }catch(e){error=safeError(e);}
    finally{
      await prisma.$transaction(async tx=>{
        if(runId)await tx.odooSyncRun.update({where:{id:runId},data:{finishedAt:new Date(),processed,conflicts,error,details}});
        await tx.odooConnection.updateMany({where:{companyCode:code,leaseId},data:{leaseId:null,leaseUntil:null,lastError:error,nextSyncAt:new Date(Date.now()+INTERVAL),...(!preview&&!error&&!conflicts?{lastSuccessAt:new Date()}: {})}});
      });
    }
  }
}

@Controller('companies/:companyCode/middleware/odoo')
export class OdooController {
  constructor(@Inject(OdooMiddleware) private readonly middleware:OdooMiddleware){}
  @Get()
  async status(@Param('companyCode')code:string){
    membership(code,'projects.read');supported(code);
    let configured=true,url='Ongeldige serverconfiguratie';
    try{url=odooOrigin();encryptionKey();}catch{configured=false;}
    const [row,runs,issues]=await Promise.all([
      prisma.odooConnection.findUnique({where:{companyCode:code},select:{database:true,odooCompanyId:true,enabled:true,testedAt:true,leaseUntil:true,lastSuccessAt:true,lastError:true,nextSyncAt:true}}),
      prisma.odooSyncRun.findMany({where:{companyCode:code},orderBy:{startedAt:'desc'},take:20}),
      prisma.odooProjectLink.findMany({where:{companyCode:code,issue:{not:null}},select:{projectId:true,remoteId:true,issue:true},take:100}),
    ]);
    return {configured,url,edition:'enterprise',company:{code,name:isOdooCompany(code)?odooCompanies[code]:code},connection:row,running:!!row?.leaseUntil&&row.leaseUntil>new Date(),runs,issues};
  }
  @Post('configure')
  async configure(@Param('companyCode')code:string,@Body()body:unknown){
    membership(code,'projects.manage');portalAdmin();supported(code);
    const b=body as {database?:unknown;companyId?:unknown;apiKey?:unknown};
    if(!b||typeof b.database!=='string'||!/^[A-Za-z0-9_.-]{1,128}$/.test(b.database)||!Number.isSafeInteger(b.companyId)||Number(b.companyId)<1||typeof b.apiKey!=='string'||b.apiKey.length>4096||/[\r\n]/.test(b.apiKey))throw new BadRequestException('Controleer databasenaam, Odoo-bedrijfsnummer en API-sleutel.');
    return prisma.$transaction(async tx=>{
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${code}), 2061203)`;
      const company=await tx.company.findUniqueOrThrow({where:{code}});
      const row=await tx.odooConnection.findUnique({where:{companyCode:code}});
      if(row?.leaseUntil&&row.leaseUntil>new Date())throw new ConflictException('Wacht tot de synchronisatie klaar is.');
      if(row&&(row.origin!==odooOrigin()||row.database!==b.database||row.odooCompanyId!==b.companyId)&&(await tx.odooProjectLink.count({where:{companyCode:code}})||await tx.odooStatusMapping.count({where:{companyCode:code}})))throw new ConflictException('Er bestaan projectkoppelingen of fasenmappings. Een ander Odoo-adres, database of bedrijf vereist een gecontroleerde migratie.');
      if(!b.apiKey&&!row)throw new BadRequestException('Vul de Odoo-API-sleutel in.');
      const data={companyId:company.id,origin:odooOrigin(),database:b.database as string,odooCompanyId:Number(b.companyId),...(b.apiKey?{apiKey:seal(b.apiKey as string)}:{}),enabled:false,testedAt:null,nextSyncAt:null};
      await tx.odooConnection.upsert({where:{companyCode:code},create:{...data,companyCode:code,apiKey:data.apiKey??''},update:data});
      return {saved:true};
    }).catch((e:unknown)=>{if((e as {code?:string})?.code==='P2002')throw new ConflictException('Dit Odoo-bedrijf is al aan een ander Portal-bedrijf gekoppeld. Warco, Q-Home en Tomme moeten elk hun eigen Odoo-bedrijfsnummer gebruiken.');throw e;});
  }
  @Post('test')
  async test(@Param('companyCode')code:string){
    membership(code,'projects.manage');portalAdmin();supported(code);
    const row=await prisma.odooConnection.findUnique({where:{companyCode:code}});
    if(!row)throw new BadRequestException('Sla eerst de verbinding op.');
    try{
      const client=await this.middleware.client(code);
      const result=await client.call<{protocol:number;edition:string;features?:{project_stages?:boolean;source_status_guard?:boolean};company:OdooCompanyIdentity}>('project.project','cohvera_capabilities',{company_code:code});
      if(result.protocol!==odooProtocol||result.edition!=='enterprise')throw new OdooError('Installeer de Cohvera-uitbreiding voor Odoo 20 Enterprise (protocol 2).');
      if(!result.features?.project_stages||!result.features?.source_status_guard)throw new OdooError('Werk de Odoo-connector bij naar v0.3.0 of nieuwer voor projectfasen en bescherming van bronstatussen.');
      assertRemoteCompany(result.company,{code,id:row.odooCompanyId});
      const saved=await prisma.odooConnection.updateMany({where:{companyCode:code,origin:row.origin,apiKey:row.apiKey,database:row.database,odooCompanyId:row.odooCompanyId,...idle(new Date())},data:{testedAt:new Date(),lastError:null}});
      if(!saved.count)throw new OdooError('Instellingen zijn gewijzigd of er loopt een synchronisatie. Test opnieuw.');
      return {connected:true};
    }catch(e){throw new BadRequestException(safeError(e));}
  }
  @Post('preview')
  async preview(@Param('companyCode')code:string){membership(code,'projects.manage');return this.middleware.start(code,true);}
  @Post('sync')
  async sync(@Param('companyCode')code:string){membership(code,'projects.manage');return this.middleware.start(code,false);}
  @Post('automatic')
  async automatic(@Param('companyCode')code:string,@Body()body:{enabled?:unknown}){
    membership(code,'projects.manage');portalAdmin();supported(code);
    if(typeof body?.enabled!=='boolean')throw new BadRequestException('Kies aan of uit.');
    const saved=await prisma.odooConnection.updateMany({where:{companyCode:code,...(body.enabled?{testedAt:{not:null}}:{})},data:{enabled:body.enabled,nextSyncAt:body.enabled?new Date():null}});
    if(!saved.count)throw new BadRequestException('Test eerst de verbinding.');
    return {enabled:body.enabled};
  }
}
