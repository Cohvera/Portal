import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {prisma,type Prisma} from '@cohvera/database';
const enabled=process.env.ODOO_DATABASE_TESTS==='1';
async function fixture(tx:Prisma.TransactionClient){
 const code='odoo-test-'+randomUUID();
 const a=await tx.company.create({data:{code:code+'-a',name:'Odoo isolation A'}});
 const b=await tx.company.create({data:{code:code+'-b',name:'Odoo isolation B'}});
 const connection=await tx.odooConnection.create({data:{companyCode:a.code,companyId:a.id,origin:'https://isolation.invalid',database:code,odooCompanyId:7,apiKey:'test-only'}});
 const project=await tx.project.create({data:{companyId:a.id,name:'Test A',customer:'',owner:''}});
 return {a,b,connection,project};
}
function rejectsConstraint(work:(tx:Prisma.TransactionClient)=>Promise<unknown>,code:string){
 return assert.rejects(prisma.$transaction(work),error=>(error as {code?:string}).code===code);
}
test('database refuses one Odoo company assigned to two Portal companies',{skip:!enabled},()=>rejectsConstraint(async tx=>{
 const {b,connection}=await fixture(tx);
 return tx.odooConnection.create({data:{companyCode:b.code,companyId:b.id,origin:connection.origin,database:connection.database,odooCompanyId:7,apiKey:'test-only'}});
},'P2002'));
test('database refuses a Portal company code paired with a different company ID',{skip:!enabled},()=>rejectsConstraint(async tx=>{
 const {b}=await fixture(tx);
 const c=await tx.company.create({data:{code:randomUUID(),name:'Unassigned company'}});
 return tx.odooConnection.create({data:{companyCode:b.code,companyId:c.id,origin:'https://isolation.invalid',database:randomUUID(),odooCompanyId:9,apiKey:'test-only'}});
},'P2003'));
test('database refuses an Odoo link to another company project',{skip:!enabled},()=>rejectsConstraint(async tx=>{
 const {a,b,project}=await fixture(tx);
 await tx.project.update({where:{id:project.id},data:{companyId:b.id}});
 return tx.odooProjectLink.create({data:{companyCode:a.code,companyId:a.id,projectId:project.id,remoteId:41}});
},'P2003'));
test('database refuses moving a linked project across companies',{skip:!enabled},()=>rejectsConstraint(async tx=>{
 const {a,b,project}=await fixture(tx);
 await tx.odooProjectLink.create({data:{companyCode:a.code,companyId:a.id,projectId:project.id,remoteId:41}});
 return tx.project.update({where:{id:project.id},data:{companyId:b.id}});
},'P2003'));

test('database refuses mapping without the matching company connection',{skip:!enabled},()=>rejectsConstraint(async tx=>{
 const {b}=await fixture(tx);
 return tx.odooStatusMapping.create({data:{companyCode:b.code,source:'PLENION',sourceStatusKey:'id:14',sourceStatusLabel:'Offerte',odooStageId:9,odooStageName:'To Do'}});
},'P2003'));

test('mapping identities are company scoped and allow many source statuses per phase',{skip:!enabled},async()=>{
 await assert.rejects(prisma.$transaction(async tx=>{
  const {a,b}=await fixture(tx);
  await tx.odooConnection.create({data:{companyCode:b.code,companyId:b.id,origin:'https://isolation.invalid',database:randomUUID(),odooCompanyId:8,apiKey:'test-only'}});
  for(const companyCode of [a.code,b.code])for(const id of [14,15])await tx.odooStatusMapping.create({data:{companyCode,source:'PLENION',sourceStatusKey:'id:'+id,sourceStatusLabel:'Status '+id,odooStageId:9,odooStageName:'To Do'}});
  await tx.odooStatusMapping.deleteMany({where:{companyCode:a.code}});
  assert.equal(await tx.odooStatusMapping.count({where:{companyCode:b.code}}),2);
  throw new Error('rollback-mapping-test');
 }),/rollback-mapping-test/);
});
