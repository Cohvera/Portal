import {test,mock} from "node:test";
import assert from "node:assert/strict";
import {prisma} from "@cohvera/database";
import {OdooMiddleware} from "./odoo";
import {publishSmartHomeActivity,smartHomeLink} from "./smart-home-activity";
test("activity link uses the exact portal project and company",()=>{
 assert.equal(smartHomeLink("QHOME","cmvqkapfz000vmm0zb9wd9ob4"),"https://portal.cohvera.be/smart-home/index.html?company=QHOME&project=cmvqkapfz000vmm0zb9wd9ob4");
});
test("activity delivery handles absent mapping, wrong company, timeout and validated success",async()=>{
 let link:any=null,calls:any[]=[];
 const originalFind=prisma.odooProjectLink.findUnique;prisma.odooProjectLink.findUnique=(async()=>link) as any;
 let reply:any={company:{code:"QHOME",id:2},projectId:71,version:4,activityId:83};
 const client=mock.method(OdooMiddleware.prototype,"client",async()=>({call:async(...args:any[])=>{calls.push(args);if(reply instanceof Error)throw reply;return reply;}}) as any);
 try{
 assert.equal((await publishSmartHomeActivity("QHOME","p1",4)).status,"unlinked");
 link={remoteId:71,companyId:"c1",project:{companyId:"c2"},connection:{companyId:"c1",testedAt:new Date(),odooCompanyId:2}};
 assert.equal((await publishSmartHomeActivity("QHOME","p1",4)).status,"pending");assert.equal(calls.length,0);
 link.project.companyId="c1";
 assert.equal((await publishSmartHomeActivity("QHOME","p1",4)).status,"synced");
 assert.equal(calls[0][2].portal_id,"p1");assert.equal(calls[0][2].remote_id,71);assert.equal(calls[0][2].version,4);
 reply={...reply,company:{code:"WARCO",id:2}};assert.equal((await publishSmartHomeActivity("QHOME","p1",4)).status,"pending");
 reply=new Error("secret transport error");const failed=await publishSmartHomeActivity("QHOME","p1",4);assert.equal(failed.status,"pending");assert.ok(!failed.message.includes("secret"));
 }finally{prisma.odooProjectLink.findUnique=originalFind;client.mock.restore();}
});
