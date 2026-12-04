import 'reflect-metadata';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prisma} from '@cohvera/database';
import {ProjectsController} from './projects';
import {ProjectReferencesController} from './project-references';
test('Warco, Q-Home and Tomme project lists carry their own Portal and Odoo company identities',async t=>{
 const originalList=prisma.project.findMany,originalImport=prisma.qboxImport.findUnique;
 t.after(()=>{prisma.project.findMany=originalList;prisma.qboxImport.findUnique=originalImport;});
 prisma.qboxImport.findUnique=(async()=>null) as typeof originalImport;
 for(const [index,code] of ['WARCO','QHOME','TOMME'].entries()){
  prisma.project.findMany=(async(args:any)=>{
   assert.equal(args.where.company.code,code);
   const selection=args.include?.odooLink?.select??args.select?.odooLink?.select;
   assert.deepEqual(selection.connection,{select:{odooCompanyId:true}});
   return [{id:'project-'+code,companyId:'company-'+code,company:{code,name:code},name:code,externalSource:'ODOO',externalId:'41',sourceExtraFields:null,owner:'',status:'Actief',statusColor:'#2563eb',odooLink:{companyCode:code,remoteId:41,issue:null,connection:{odooCompanyId:index+1}}}];
  }) as any;
  const rows=await new ProjectsController().projects(code);
  assert.equal(rows[0].companyCode,code);assert.equal(rows[0].odooLink!.companyCode,code);assert.equal(rows[0].odooLink!.connection.odooCompanyId,index+1);
  const refs=await new ProjectReferencesController().list(code);
  assert.deepEqual(refs.projects[0].odoo,{companyCode:code,odooCompanyId:index+1,remoteId:41});
 }
});
