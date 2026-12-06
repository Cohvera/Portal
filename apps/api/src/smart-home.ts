import {publishSmartHomeActivity} from "./integrations/smart-home-activity";
import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,NotFoundException,Param,Put,Query} from "@nestjs/common";
import {prisma,Prisma} from "@cohvera/database";
import {currentActor,membership} from "./auth/context";
import {currentProjectListWhere} from "./project-visibility";

export function dossierInput(body:unknown){
 const b=body as {version?:unknown;data?:unknown};
 if(!b||!Number.isInteger(b.version)||Number(b.version)<0)throw new BadRequestException("Ongeldige dossierversie. Open het project opnieuw.");
 const d=b.data as Record<string,unknown>;
 if(!d||Array.isArray(d)||d.schemaVersion!==9||!d.project||!d.techniques||!d.phase2||!d.phase5||typeof d.project!=="object"||typeof d.phase2!=="object"||typeof d.phase5!=="object")throw new BadRequestException("Geen volledig Smart Home-project.");
 if(Buffer.byteLength(JSON.stringify(d),"utf8")>40*1024*1024)throw new BadRequestException("Het projectbestand is te groot (maximaal 40 MB).");
 return {version:Number(b.version),data:d as Prisma.InputJsonObject};
}
@Controller("companies/:companyCode/smart-home")
export class SmartHomeController{
 private async access(code:string,write=false){
  const member=membership(code,write?"projects.manage":"projects.read");
  const tool=await prisma.toolCatalog.findUnique({where:{id:"smart-home"}});
  if(!(tool?.companyCodes??["QHOME"]).includes(code))throw new ForbiddenException("Smart Home is niet beschikbaar voor dit bedrijf.");
  return member.company;
 }
 @Get("projects")
 async list(@Param("companyCode") code:string,@Query("q") q?:string,@Query("cursor") cursor?:string){
  await this.access(code);
  if((q!==undefined&&(typeof q!=="string"||q.length>200))||(cursor!==undefined&&(typeof cursor!=="string"||cursor.length>100)))throw new BadRequestException("Ongeldige zoekopdracht.");
  const rows=await prisma.project.findMany({where:{...await currentProjectListWhere(code),...(q?.trim()?{name:{contains:q.trim(),mode:"insensitive" as const}}:{}),...(cursor?{id:{gt:cursor}}:{})},select:{id:true,name:true,customer:true,status:true,smartHomeDossier:{select:{version:true,updatedAt:true}}},orderBy:{id:"asc"},take:101});
  return {projects:rows.slice(0,100),nextCursor:rows.length>100?rows[99].id:null};
 }
 @Get("projects/:projectId")
 async load(@Param("companyCode") code:string,@Param("projectId") id:string){
  const company=await this.access(code);
  const project=await prisma.project.findFirst({where:{id,companyId:company.id},select:{id:true,name:true,customer:true,owner:true,externalId:true,sourceExtraFields:true,smartHomeDossier:true}});
  if(!project)throw new NotFoundException("Project niet gevonden binnen dit bedrijf.");
  const {smartHomeDossier,sourceExtraFields,...reference}=project;
  const extra=sourceExtraFields as Record<string,unknown>|null;
  let writable=true;try{membership(code,"projects.manage");}catch{writable=false;}
  return {project:{...reference,companyCode:code,address:typeof extra?.A_Adres==="string"?extra.A_Adres:""},data:smartHomeDossier?.data??null,version:smartHomeDossier?.version??0,updatedAt:smartHomeDossier?.updatedAt??null,writable,author:currentActor().displayName};
 }
 @Put("projects/:projectId")
 async save(@Param("companyCode") code:string,@Param("projectId") id:string,@Body() body:unknown){
  const company=await this.access(code,true),actor=currentActor(),input=dossierInput(body);
  const project=await prisma.project.findFirst({where:{id,companyId:company.id},select:{id:true}});
  if(!project)throw new NotFoundException("Project niet gevonden binnen dit bedrijf.");
  try{const saved=await prisma.$transaction(async tx=>{
   if(input.version===0)await tx.smartHomeDossier.create({data:{projectId:id,data:input.data,updatedBy:actor.id}});
   else{const result=await tx.smartHomeDossier.updateMany({where:{projectId:id,version:input.version},data:{data:input.data,version:{increment:1},updatedBy:actor.id}});if(!result.count)throw new ConflictException("Dit dossier is intussen door iemand anders bewaard. Download een reservekopie en open het portalproject opnieuw.");}
   await tx.auditLog.create({data:{companyId:company.id,userId:actor.id,entityType:"smart-home-dossier",entityId:id,action:"smart-home.saved",metadata:{version:input.version+1}}});
   return tx.smartHomeDossier.findUniqueOrThrow({where:{projectId:id},select:{version:true,updatedAt:true}});
  });const odoo=await publishSmartHomeActivity(code,id,saved.version);return {...saved,odoo};}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2002")throw new ConflictException("Dit dossier is intussen aangemaakt. Download een reservekopie en open het portalproject opnieuw.");throw e;}
 }
}
