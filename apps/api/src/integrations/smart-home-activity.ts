import {prisma} from "@cohvera/database";
import {OdooMiddleware} from "./odoo";
import {assertRemoteCompany} from "./odoo-projects";
export function smartHomeLink(code:string,id:string){
 const url=new URL("https://portal.cohvera.be/smart-home/index.html");
 url.searchParams.set("company",code);url.searchParams.set("project",id);return url.href;
}
export async function publishSmartHomeActivity(code:string,projectId:string,version:number){
 const pending={status:"pending",message:"Dossier bewaard. De Odoo-activiteit is nog niet bijgewerkt. Bewaar opnieuw om te herproberen."};
 try{
  const link=await prisma.odooProjectLink.findUnique({where:{companyCode_projectId:{companyCode:code,projectId}},include:{connection:true,project:{select:{companyId:true}}}});
  if(!link?.remoteId)return {status:"unlinked",message:"Dossier bewaard. Koppel dit project eerst aan Odoo; bij opnieuw bewaren wordt de activiteit toegevoegd."};
  if(link.companyId!==link.project.companyId||link.connection.companyId!==link.companyId||!link.connection.testedAt)return pending;
  const client=await new OdooMiddleware().client(code);
  const result=await client.call<{company:unknown;projectId:number;version:number;activityId:number|null}>("project.project","cohvera_smart_home_activity",{company_code:code,portal_id:projectId,remote_id:link.remoteId,version,portal_url:smartHomeLink(code,projectId)});
  assertRemoteCompany(result.company,{code,id:link.connection.odooCompanyId});
  if(result.projectId!==link.remoteId||!Number.isSafeInteger(result.version)||result.version<version||!(result.activityId===null||Number.isSafeInteger(result.activityId)&&result.activityId>0))return pending;
  return {status:"synced",message:"Dossier bewaard. De link staat in de Odoo-activiteit.",activityId:result.activityId};
 }catch{return pending;}
}
