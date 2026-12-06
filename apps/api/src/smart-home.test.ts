import "reflect-metadata";
import {test} from "node:test";
import assert from "node:assert/strict";
import {prisma} from "@cohvera/database";
import {authContext,developmentContext,type AuthContext} from "./auth/context";
import {SmartHomeController,dossierInput} from "./smart-home";
test("Smart Home rejects missing versions, incomplete project payloads and incompatible schemas",()=>{
 for(const b of [{},{version:-1,data:{}},{version:0,data:{schemaVersion:8}},{version:1,data:null}])assert.throws(()=>dossierInput(b));
});
test("Smart Home isolation, module assignment, full persistence and concurrent-write protection",{skip:process.env.SMART_HOME_INTEGRATION_TEST!=="1"},async()=>{
 const ctx=await developmentContext(),api=new SmartHomeController(),ids:string[]=[];
 const company=await prisma.company.findUniqueOrThrow({where:{code:"QHOME"}});
 const other=await prisma.company.findUniqueOrThrow({where:{code:"WARCO"}});
 const data={schemaVersion:9,project:{name:"Test"},techniques:{},phase2:{test:"phase2"},phase5:{test:"phase5",images:["test-image"],configAnnex:{name:"test.pdf",data:"JVBERi0="},absentReportSelection:{shading:true}}};
 try{const a=await prisma.project.create({data:{companyId:company.id,name:"Smart Home integration test",customer:"Synthetic",owner:"Test"}});ids.push(a.id);
 const b=await prisma.project.create({data:{companyId:other.id,name:"Other firm",customer:"Synthetic",owner:"Test"}});ids.push(b.id);
 await authContext.run(ctx,async()=>{
  assert.equal((await api.load("QHOME",a.id)).version,0);
  await assert.rejects(api.load("QHOME",b.id),/niet gevonden/);
  await assert.rejects(api.list("TOMME"),/niet beschikbaar/);
  const first=await api.save("QHOME",a.id,{version:0,data});assert.equal(first.version,1);
  assert.deepEqual((await api.load("QHOME",a.id)).data,data);
  await assert.rejects(api.save("QHOME",a.id,{version:0,data}),/intussen/);
  const race=await Promise.allSettled([api.save("QHOME",a.id,{version:1,data}),api.save("QHOME",a.id,{version:1,data})]);assert.equal(race.filter(r=>r.status==="fulfilled").length,1);assert.equal(race.filter(r=>r.status==="rejected").length,1);
  assert.equal((await api.load("QHOME",a.id)).version,2);
  assert.equal(await prisma.auditLog.count({where:{entityId:a.id,action:"smart-home.saved"}}),2);
 });
 const viewer=structuredClone(ctx) as AuthContext;viewer.roles=["Portal.User"];for(const m of viewer.actor!.memberships){m.role.key="viewer";m.role.permissions=m.role.permissions.filter(p=>p.permission.key==="projects.read");}
 await authContext.run(viewer,async()=>{assert.equal((await api.load("QHOME",a.id)).writable,false);await assert.rejects(api.save("QHOME",a.id,{version:2,data}),/geen recht/);});
 const outsider=structuredClone(viewer);outsider.actor!.memberships=outsider.actor!.memberships.filter(m=>m.company.code!=="QHOME");await authContext.run(outsider,async()=>{await assert.rejects(api.load("QHOME",a.id),/Geen toegang/);});
 }finally{await prisma.auditLog.deleteMany({where:{entityId:{in:ids}}});await prisma.project.deleteMany({where:{id:{in:ids}}});await prisma.$disconnect();}
});
