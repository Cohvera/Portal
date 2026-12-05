import 'reflect-metadata';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prisma} from '@cohvera/database';
import {OdooMiddleware,OdooController} from './odoo';
import {authContext,type AuthContext} from '../auth/context';
const base={name:'Project',customer:'Klant',owner:'Remko',status:'Actief',dueDate:null};
// In-memory persistence isolates orchestration; PostgreSQL/Odoo installation checks remain separate.
async function fixture(work:(f:any)=>Promise<void>){
 const restores:(()=>void)[]=[];
 const replace=(target:any,key:string,value:any)=>{const original=target[key];target[key]=value;restores.push(()=>target[key]=original);};
 const state:any={localWrites:[],links:[],runs:[],remoteWrites:[],conflict:false,cas:1,lease:'lease',remoteData:base,candidates:[],project:{id:'p1',companyId:'company',...base},link:{companyId:'company',remoteId:41,baseline:base},identity:{id:7,code:'TOMME'}};
 replace(prisma,'$transaction',async(fn:any)=>fn(prisma));
 replace(prisma.company,'findUniqueOrThrow',async()=>({id:'company',code:'TOMME'}));
 replace(prisma.qboxImport,'findUnique',async()=>null);
 replace(prisma.odooConnection,'findUniqueOrThrow',async()=>({companyId:'company',odooCompanyId:7,leaseId:state.lease,leaseUntil:new Date(Date.now()+900000),statusMappingMode:state.mappingMode}));
 replace(prisma.odooStatusMapping,'findMany',async(args:any)=>{assert.equal(args.where.companyCode,'TOMME');return state.mappings??[];});
 replace(prisma.odooConnection,'updateMany',async(args:any)=>{
  if(args.data.leaseUntil)return {count:state.lease===args.where.leaseId?1:0};
  state.connectionResult=args.data;return {count:1};
 });
 replace(prisma.odooSyncRun,'updateMany',async()=>({count:0}));
 replace(prisma.odooSyncRun,'create',async()=>({id:'run'}));
 replace(prisma.odooSyncRun,'update',async(args:any)=>{state.runs.push(args.data);});
 replace(prisma.project,'findMany',async(args:any)=>{assert.equal(args.where.company.code,'TOMME');return [state.project];});
 replace(prisma.project,'updateMany',async(args:any)=>{assert.equal(args.where.companyId,'company');state.localWrites.push(args);return {count:state.cas};});
 replace(prisma.project,'upsert',async(args:any)=>({id:args.create.id}));
 replace(prisma.odooProjectLink,'findUnique',async()=>state.link);
 replace(prisma.odooProjectLink,'upsert',async(args:any)=>{state.links.push(args);});
 const service=new OdooMiddleware();
 service.client=async()=>({call:async(model:string,method:string,args:any)=>{
  assert.equal(model,'project.project');assert.equal(args.company_code,'TOMME');
  if(method==='cohvera_candidates'){const rows=state.candidates;state.candidates=[];return rows;}
  if(method==='cohvera_stages')return {company:state.identity,mappingSupported:true,stages:state.stages??[{id:9,name:'To Do',companyId:7,fold:false,hasEmailTemplate:false}]};
  state.remoteWrites.push(args);
  return {company:state.identity,id:41,state:state.conflict?'conflict':'updated',data:state.remoteData,conflicts:state.conflict?['name']:[],...(args.mapped_stage_id?{phase:{id:1,name:'New',targetId:args.mapped_stage_id,targetName:'To Do'}}:{})};
 }}) as any;
 state.run=(preview=false)=>(service as any).run('TOMME','lease',preview);
 try{await work(state);}finally{for(const restore of restores.reverse())restore();}
}
test('bidirectional orchestration applies Odoo edits and advances baseline only after local compare-and-set',()=>fixture(async s=>{
 s.remoteData={...base,name:'Odoo-wijziging'};await s.run();
 assert.equal(s.localWrites[0].where.name,'Project');
 assert.equal(s.localWrites[0].data.name,'Odoo-wijziging');
 assert.deepEqual(s.links[0].update.baseline,s.remoteData);
 assert.equal(s.runs[0].processed,1);assert.equal(s.runs[0].error,null);
}));
test('preview never mutates projects or links and requests a read-only remote exchange',()=>fixture(async s=>{
 s.candidates=[{company:{id:7,code:'TOMME'},id:12,data:base}];await s.run(true);
 assert.equal(s.localWrites.length,0);assert.equal(s.links.length,0);
 assert.equal(s.remoteWrites[0].dry_run,true);
 assert.equal(s.connectionResult.lastSuccessAt,undefined);
 assert.equal(s.runs[0].processed,2);assert.equal(s.runs[0].details.length,2);
}));
test('conflicts retain the previous baseline and report a project-level issue',()=>fixture(async s=>{
 s.conflict=true;await s.run();
 assert.equal(s.localWrites.length,0);assert.equal(s.links[0].update.baseline,undefined);
 assert.match(s.links[0].update.issue,/name/);assert.equal(s.runs[0].conflicts,1);
 assert.equal(s.connectionResult.lastSuccessAt,undefined);
}));
test('concurrent Portal edits stop baseline advancement after remote response',()=>fixture(async s=>{
 s.cas=0;await s.run();assert.equal(s.links.length,0);assert.match(s.runs[0].error,/tijdens synchroniseren gewijzigd/);
 assert.equal(s.connectionResult.lastSuccessAt,undefined);
}));
test('lost lease prevents remote writes and reports the interruption',()=>fixture(async s=>{
 s.lease='someone-else';await s.run();assert.equal(s.remoteWrites.length,0);assert.match(s.runs[0].error,/lease verlopen/);
}));
test('foreign-company candidate is rejected before creating a Portal project or link',()=>fixture(async s=>{
 s.candidates=[{company:{id:99,code:'WARCO'},id:12,data:base}];await s.run();
 assert.equal(s.links.length,0);assert.equal(s.localWrites.length,0);assert.equal(s.remoteWrites.length,0);
 assert.match(s.runs[0].error,/ander bedrijf/);
}));
test('foreign-company exchange cannot mutate a Portal project or advance its baseline',()=>fixture(async s=>{
 s.identity={id:99,code:'WARCO'};await s.run();assert.equal(s.localWrites.length,0);assert.equal(s.links.length,0);assert.match(s.runs[0].error,/ander bedrijf/);
}));
test('a project link from another Portal company stops before calling Odoo',()=>fixture(async s=>{
 s.link.companyId='foreign-company';await s.run();assert.equal(s.remoteWrites.length,0);assert.equal(s.localWrites.length,0);assert.match(s.runs[0].error,/hetzelfde Portal-bedrijf/);
}));
test('new Portal project uses stable ID and null baseline for idempotent remote creation',()=>fixture(async s=>{
 s.link=null;await s.run();assert.equal(s.remoteWrites[0].portal_id,'p1');assert.equal(s.remoteWrites[0].base,null);assert.equal(s.remoteWrites[0].remote_id,null);
}));
test('source labels go to Odoo while local fields and source ownership are preserved',()=>fixture(async s=>{
 s.project.externalSource='PLENION';s.project.sourceStatusLabel='02 - Offerte';s.remoteData={...base,status:'02 - Offerte'};
 await s.run();
 assert.equal(s.remoteWrites[0].data.status,'02 - Offerte');assert.equal(s.remoteWrites[0].status_readonly,true);
 assert.equal(s.localWrites[0].where.status,'Actief');assert.equal(s.localWrites[0].where.sourceStatusLabel,'02 - Offerte');
 assert.equal(s.localWrites[0].data.status,'Actief');assert.equal(s.localWrites[0].data.sourceStatusLabel,undefined);
 assert.equal(s.links[0].update.baseline.status,'02 - Offerte');
}));
test('an Odoo response cannot override a protected Teamleader status even if addon misbehaves',()=>fixture(async s=>{
 s.project.externalSource='TEAMLEADER';s.project.sourceStatusLabel='In uitvoering';s.remoteData={...base,status:'Gepauzeerd'};
 await s.run();assert.equal(s.localWrites.length,0);assert.equal(s.links.length,0);assert.match(s.runs[0].error,/bronstatus/);
}));
test('Odoo and local Portal statuses are still bidirectional',()=>fixture(async s=>{
 s.project.externalSource='ODOO';s.remoteData={...base,status:'Wacht op klant'};
 await s.run();assert.equal(s.remoteWrites[0].status_readonly,false);assert.equal(s.localWrites[0].data.status,'Wacht op klant');
}));
test('manual source mapping sends selected phase ID with canonical source status',()=>fixture(async s=>{
 s.mappingMode='manual';s.mappings=[{source:'PLENION',sourceStatusKey:'id:14',odooStageId:9}];
 Object.assign(s.project,{externalSource:'PLENION',sourceStatusLabel:'Offerte',sourceStatusCode:'02',sourceExtraFields:{STAT:'14'}});
 s.remoteData={...base,status:'Offerte'};await s.run();
 assert.equal(s.remoteWrites[0].mapped_stage_id,9);assert.equal(s.remoteWrites[0].data.status,'Offerte');
 assert.equal(s.remoteWrites[0].status_readonly,true);assert.equal(s.localWrites[0].data.status,'Actief');
 assert.equal(s.runs[0].error,null);
}));
test('manual mode skips missing or unavailable source mapping before remote project calls',()=>fixture(async s=>{
 s.mappingMode='manual';Object.assign(s.project,{externalSource:'PLENION',sourceStatusLabel:'Offerte',sourceStatusCode:'02',sourceExtraFields:{STAT:14}});
 await s.run();assert.equal(s.remoteWrites.length,0);assert.equal(s.localWrites.length,0);assert.match(s.links[0].update.issue,/statusmapping/);
 s.mappings=[{source:'PLENION',sourceStatusKey:'id:14',odooStageId:999}];await s.run();assert.equal(s.remoteWrites.length,0);
}));
test('manual preview leaves missing mapping issues and projects untouched',()=>fixture(async s=>{
 s.mappingMode='manual';s.project.externalSource='TEAMLEADER';await s.run(true);
 assert.equal(s.remoteWrites.length,0);assert.equal(s.links.length,0);assert.equal(s.localWrites.length,0);assert.equal(s.runs[0].conflicts,1);
}));
test('direct Odoo endpoints deny readers, cross-company users and non-admin connection changes',async()=>{
 const ctx={mode:'development',roles:['Portal.User'],actor:{isActive:true,memberships:[{company:{code:'TOMME',isActive:true},role:{key:'viewer',permissions:[{permission:{key:'projects.read'}}]}}]}} as unknown as AuthContext;
 const controller=new OdooController({start:async()=>({accepted:true})} as any);
 await authContext.run(ctx,async()=>{
  await assert.rejects(controller.sync('WARCO'));
  await assert.rejects(controller.sync('TOMME'));
  ctx.actor!.memberships[0].role.permissions.push({permission:{key:'projects.manage'}} as any);
  assert.deepEqual(await controller.sync('TOMME'),{accepted:true});
  await assert.rejects(controller.configure('TOMME',{}),/portaalbeheerder/);
  await assert.rejects(controller.test('TOMME'),/portaalbeheerder/);
  await assert.rejects(controller.automatic('TOMME',{enabled:true}),/portaalbeheerder/);
 });
});
