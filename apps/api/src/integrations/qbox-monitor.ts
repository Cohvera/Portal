import {requestReaderSync} from './qbox-commands';
import {extraColumns,saveReaderConfig} from "./qbox-config";
import {BadRequestException,Controller,ForbiddenException,Get,Param,Body,Put,Post,Query} from '@nestjs/common';
import {prisma} from '@cohvera/database';
const phases=['started','read_ok','configuration_failed','read_failed','upload_failed','success','command_poll_failed','journal_error'] as const;
const diagnosticSteps = new Set([
 'local_configuration','hfsql_schema','hfsql_statuses','portal_configuration','configuration_validation',
 'hfsql_export','export_file','portal_upload','portal_accepted','command_poll','journal_sync',
]);
const journalUnits = new Set(['cohvera-reader-sync.service','cohvera-reader-command.service']);
const diagnosticReasons = new Set([
 'docker_daemon_unreachable','docker_image_missing','incomplete_status_catalog','invalid_status_catalog',
 'hfsql_reader_timeout','database_missing','export_row_limit','export_size_limit','invalid_project_flag',
 'unknown_column','status_not_in_hfsql','gaierror','TimeoutError','ConnectionRefusedError',
 'ConnectionResetError','SSLError','SSLCertVerificationError','PermissionError','FileNotFoundError',
 'JSONDecodeError','TimeoutExpired',
]);

function readerDiagnostic(input: unknown) {
 if (!input || typeof input !== 'object' || Array.isArray(input)) return;
 const value = input as Record<string, unknown>;
 const step = value.step;
 if (typeof step !== 'string' || !diagnosticSteps.has(step)) return;
 const result: Record<string, string | number> = {step};
 for (const [field, min, max] of [['durationMs', 0, 900000], ['errno', 1, 4096], ['nativeCode', -2147483648, 2147483647]] as const) {
  const number = value[field];
  if (typeof number === 'number' && Number.isInteger(number) && number >= min && number <= max) result[field] = number;
 }
 if (typeof value.sqlState === 'string' && /^[A-Z0-9]{5}$/.test(value.sqlState)) result.sqlState = value.sqlState;
 if (typeof value.reason === 'string' && diagnosticReasons.has(value.reason)) result.reason = value.reason;
 if (typeof value.journalUnit === 'string' && journalUnits.has(value.journalUnit)) result.journalUnit = value.journalUnit;
 return result;
}

export function readerEvents(input:unknown,now=Date.now()){
 const body=input as {events?:unknown[]};
 if(!body || !Array.isArray(body.events) || !body.events.length || body.events.length>100)throw new BadRequestException('Ongeldige statusbatch.');
 return body.events.map(value=>{
  const e=value as Record<string,unknown>;
  const fail=():never=>{throw new BadRequestException('Ongeldige readerstatus.');};
  if(!e || typeof e!=='object' || typeof e.runId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(e.runId) || !phases.includes(e.phase as any))return fail();
  const time=typeof e.observedAt==='string'?Date.parse(e.observedAt):NaN;
  if(!Number.isFinite(time)||time>now+300000||time<now-30*86400000)return fail();
  if(typeof e.readerVersion!=='string'|| !/^[0-9]{1,3}\.[0-9]{1,3}(?:\.[0-9]{1,3})?$/.test(e.readerVersion))return fail();
  const number=(key:string,min:number,max:number)=>{const n=e[key];if(n==null)return null;if(typeof n!=='number'||!Number.isInteger(n)||n<min||n>max)return fail();return n;};
  const diagnostic = readerDiagnostic(e.diagnostic);
  if (e.phase === 'journal_error' && !diagnostic?.journalUnit) return fail();
  return {runId:e.runId,phase:e.phase as string,observedAt:new Date(time),readerVersion:e.readerVersion,recordCount:number('recordCount',0,20000),httpStatus:number('httpStatus',100,599),
   ...(diagnostic ? {diagnostic} : {})};
 });
}
export async function ingestReaderEvents(companyCode:string,body:unknown){
 const events=readerEvents(body);
 const company=await prisma.company.findUnique({where:{code:companyCode},select:{isActive:true}});
 if(!company?.isActive)throw new ForbiddenException('Bedrijf niet actief.');
 await prisma.$transaction(async tx=>{
  await tx.qboxReaderEvent.createMany({data:events.map(e=>({...e,companyCode})),skipDuplicates:true});
  await tx.qboxReaderEvent.deleteMany({where:{companyCode,observedAt:{lt:new Date(Date.now()-30*86400000)}}});
 });
 return {accepted:true};
}
export function connectionState(event:{phase:string;observedAt:Date;receivedAt:Date}|null,lastContact:Date|null,now=Date.now()){
 if(!event)return lastContact?'stale':'unknown';
 if(!lastContact || now-lastContact.getTime()>35*60000 || now-event.observedAt.getTime()>35*60000)return 'stale';
 if(event.phase==='configuration_failed'||event.phase==='read_failed'||event.phase==='upload_failed')return 'error';
 if(event.phase==='started'||event.phase==='read_ok')return now-event.observedAt.getTime()>9*60000?'interrupted':'running';
 return 'healthy';
}
const columns=[
 ['IDProj','source_id'],['projnr','number'],['Naam','name'],['oms','description'],['STAT','status_id'],
 ['WERK.CODE','status_code'],['WERK.OMSCHR1','status_label'],['VersieAf','revision_closed'],['UITWIP','out_of_wip'],
 ['IDProjectMap','parent_source_id'],['ProjectMap','is_project_map'],['BSRTCD','document_type'],['VersieNr','version_number'],
 ['DatCre','created_date'],['CDATUM','document_date'],['DatumPlanning','planned_date'],['Deadline','deadline'],['Oplevering','delivery_date'],
 ['StatDat','status_date'],['DATUMUITWIP','out_of_wip_date'],['DatumVerkocht','sold_date'],['FAK_FakNr','invoice_number'],['FAK_CDatum','invoice_date'],['FAK_AfDatum','invoice_end_date'],
].map(([source,field])=>({source,field}));
@Controller('companies/:companyCode/middleware/qbox')
export class QboxMonitorController {
 @Post('sync')
 sync(@Param('companyCode')companyCode:string){return requestReaderSync(companyCode);}

 @Put("columns")
 save(@Param("companyCode")companyCode:string,@Body()body:unknown){return saveReaderConfig(companyCode,body);}
 @Get('journal')
 async journal(@Param('companyCode') companyCode: string, @Query('before') before?: string) {
  const where = {companyCode,phase:'journal_error',observedAt:{gte:new Date(Date.now()-30*86400000)}};
  if (before !== undefined && (typeof before !== 'string' || !/^[a-z0-9]{1,64}$/.test(before)))
   throw new BadRequestException('Ongeldige journaalpagina.');
  const cursor = before ? await prisma.qboxReaderEvent.findFirst({where:{...where,id:before},select:{id:true,observedAt:true}}) : null;
  if (before && !cursor) throw new BadRequestException('Journaalpagina is verlopen. Vernieuw het journaal.');
  const events = await prisma.qboxReaderEvent.findMany({where:{...where,...(cursor ? {OR:[
    {observedAt:{lt:cursor.observedAt}}, {observedAt:cursor.observedAt,id:{lt:cursor.id}},
   ]} : {})},orderBy:[{observedAt:'desc'},{id:'desc'}],take:51});
  return {events:events.slice(0,50),nextCursor:events.length>50 ? events[49].id : null};
 }
 @Get()
 async get(@Param('companyCode')companyCode:string,@Query('vehicles') vehicles?:string){
  const [lastImport,events,contact,configuration,tv]=await Promise.all([
   prisma.qboxImport.findUnique({where:{companyCode},select:{receivedAt:true,sourceObservedAt:true,projectCount:true,contractVersion:true,sourceKind:true,snapshotId:true}}),
   prisma.qboxReaderEvent.findMany({where:{companyCode,phase:{not:'journal_error'},observedAt:{gte:new Date(Date.now()-30*86400000)}},orderBy:[{observedAt:'desc'},{receivedAt:'desc'},{id:'desc'}],take:100}),
   prisma.qboxReaderEvent.findFirst({where:{companyCode,phase:{not:'journal_error'}},orderBy:{receivedAt:'desc'},select:{receivedAt:true}}),
   prisma.qboxReaderConfig.findUnique({where:{companyCode}}),
   vehicles==='1'?prisma.tvBoard.findUnique({where:{companyCode},select:{receivedAt:true,fleet:true,managedVehicles:true}}):null,
  ]);
  const phaseOrder:Record<string,number>={started:0,read_ok:1,configuration_failed:2,read_failed:2,upload_failed:2,success:2,command_poll_failed:2};
  events.sort((a,b)=>b.observedAt.getTime()-a.observedAt.getTime() || (a.runId===b.runId ? phaseOrder[b.phase]-phaseOrder[a.phase] : b.receivedAt.getTime()-a.receivedAt.getTime()));
  const latestSync = events.find(event => event.phase !== 'command_poll_failed');
  return {state:connectionState(latestSync??null,contact?.receivedAt??null),lastContactAt:contact?.receivedAt??null,lastImport,events,
   ...(vehicles==='1'?{vehicleImport:{receivedAt:tv?.receivedAt??null,fleet:tv?.fleet??null,managedInPortal:tv?.managedVehicles!=null}}:{}),
   expectedIntervalMinutes:15,columnSelectionEnabled:true,configuration,extraColumns,columns,exportSchemaVersion:3};
 }
}
