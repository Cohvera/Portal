import 'reflect-metadata';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mappingRows,parseStageOptions,sourceStatusIdentity} from './odoo-mapping';
import {OdooMappingController} from './odoo-mapping-controller';
import {authContext,type AuthContext} from '../auth/context';
import {prisma} from '@cohvera/database';

const project={status:'Actief',externalSource:'PLENION',sourceStatusCode:'02',sourceStatusLabel:'Offerte',sourceExtraFields:{STAT:'14'}};
const stage={id:9,name:'To Do',companyId:7,fold:false,hasEmailTemplate:false};
test('Plenion mapping uses stable STAT identity despite duplicate codes or renamed labels',()=>{
 assert.equal(sourceStatusIdentity(project)?.key,'id:14');
 assert.equal(sourceStatusIdentity({...project,sourceStatusLabel:'Nieuwe naam'})?.key,'id:14');
 assert.equal(sourceStatusIdentity({...project,sourceExtraFields:{STAT:15}})?.key,'id:15');
 assert.equal(sourceStatusIdentity({...project,externalSource:'TEAMLEADER'})?.key,'code:02');
 assert.equal(sourceStatusIdentity({...project,externalSource:'ODOO'}),null);
});
test('mapping rows retain unused saved statuses and permit multiple source statuses per target',()=>{
 const saved=[14,15,16].map(id=>({source:'PLENION',sourceStatusKey:'id:'+id,sourceStatusLabel:'Status '+id,odooStageId:9,odooStageName:'To Do'}));
 const rows=mappingRows([project,project,{...project,sourceExtraFields:{STAT:15}}],saved);
 assert.equal(rows.length,3);assert.equal(rows.find(r=>r.key==='id:14')?.count,2);
 assert.equal(rows.find(r=>r.key==='id:16')?.count,0);assert.ok(rows.every(r=>r.stageId===9));
});
test('stage catalog accepts own and shared phases and rejects foreign companies and duplicate IDs',()=>{
 assert.equal(parseStageOptions([stage,{...stage,id:10,companyId:null}],7).length,2);
 assert.throws(()=>parseStageOptions([{...stage,companyId:8}],7),/bedrijfsvreemde/);
 assert.throws(()=>parseStageOptions([stage,stage],7),/dubbele/);
});

async function fixture(work:(f:any)=>Promise<void>){
 const restore:(()=>void)[]=[];
 const replace=(target:any,key:string,value:any)=>{const original=target[key];target[key]=value;restore.push(()=>target[key]=original);};
 const state:any={revision:0,lease:false,writes:[],stages:[stage]};
 const ctx={mode:'development',roles:['Portal.User'],actor:{id:'user',isActive:true,memberships:[{company:{code:'TOMME',isActive:true},role:{key:'editor',permissions:[{permission:{key:'projects.read'}},{permission:{key:'projects.manage'}}]}}]}} as unknown as AuthContext;
 replace(prisma.odooConnection,'findUnique',async()=>({companyId:'company',testedAt:new Date(),odooCompanyId:7,statusMappingMode:'manual',statusMappingRevision:state.revision,apiKey:'sealed',origin:'https://odoo.cohvera.be',database:'db'}));
 replace(prisma.qboxImport,'findUnique',async()=>null);
 replace(prisma.project,'findMany',async()=>[project]);
 replace(prisma.odooStatusMapping,'findMany',async()=>[]);
 replace(prisma,'$transaction',async(fn:any)=>fn(prisma));
 replace(prisma,'$executeRaw',async()=>0);
 replace(prisma.odooConnection,'updateMany',async(args:any)=>{state.writes.push(args);return {count:!state.lease&&args.where.statusMappingRevision===state.revision?1:0};});
 replace(prisma.odooStatusMapping,'deleteMany',async(args:any)=>{state.deleted=args;});
 replace(prisma.odooStatusMapping,'createMany',async(args:any)=>{state.created=args;});
 replace(prisma.auditLog,'create',async(args:any)=>{state.audit=args;});
 const controller=new OdooMappingController({client:async()=>({call:async()=>({company:{id:7,code:'TOMME'},mappingSupported:true,stages:state.stages})})} as any);
 state.save=(body:any)=>controller.save('TOMME',body);state.controller=controller;state.ctx=ctx;
 try{await authContext.run(ctx,()=>work(state));}finally{for(const r of restore.reverse())r();}
}
const body={mode:'manual',revision:0,rows:[{source:'PLENION',key:'id:14',stageId:9}]};
test('mapping save scopes persistence to company, audits and pauses automatic sync',()=>fixture(async s=>{
 assert.deepEqual(await s.save(body),{saved:true,automaticSyncPaused:true});
 assert.equal(s.writes[0].where.companyCode,'TOMME');assert.equal(s.writes[0].data.enabled,false);
 assert.equal(s.writes[0].data.nextSyncAt,null);assert.deepEqual(s.deleted.where,{companyCode:'TOMME'});
 assert.equal(s.created.data[0].odooStageId,9);assert.equal(s.audit.data.userId,'user');
}));
test('mapping rejects stale revision and a running sync without replacing mappings',()=>fixture(async s=>{
 await assert.rejects(s.save({...body,revision:99}),/instellingen zijn gewijzigd/);assert.equal(s.deleted,undefined);
 s.lease=true;await assert.rejects(s.save(body),/synchronisatie/);assert.equal(s.created,undefined);
}));
test('mapping rejects unavailable, foreign and mail-template phases',()=>fixture(async s=>{
 await assert.rejects(s.save({...body,rows:[{...body.rows[0],stageId:999}]}),/niet beschikbaar/);
 s.stages=[{...stage,companyId:8}];await assert.rejects(s.save(body),/bedrijfsvreemde/);
 s.stages=[{...stage,hasEmailTemplate:true}];await assert.rejects(s.save(body),/automatische e-mail/);
 assert.equal(s.writes.length,0);
}));
test('mapping endpoints require company membership and save rights',()=>fixture(async s=>{
 await assert.rejects(s.controller.get('WARCO'),/Geen toegang/);
 s.ctx.actor.memberships[0].role.permissions=[{permission:{key:'projects.read'}}];
 await assert.rejects(s.save(body),/geen recht/);assert.equal(s.writes.length,0);
}));
