import { currentProjectListWhere } from "./project-visibility";
import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from "@nestjs/common";
import { prisma } from "@cohvera/database";
import type {
  ProjectReferencePageV1,
  ProjectReferenceV1,
} from "@cohvera/contracts";
const fields = {
  odooLink:{select:{companyCode:true,remoteId:true,connection:{select:{odooCompanyId:true}}}},
  id: true,
  name: true,
  owner: true,
  status: true,
  statusColor: true,
  externalId: true,
  externalSource: true,
  sourceExtraFields: true,
} as const;
function projectReference(project: {
  id: string;
  name: string;
  owner: string;
  status: string;
  statusColor: string;
  externalId: string | null;
  externalSource: string | null;
  sourceExtraFields: unknown;
  odooLink?:{companyCode:string;remoteId:number|null;connection:{odooCompanyId:number}}|null;
}, companyCode: string): ProjectReferenceV1 {
  const {externalId, externalSource, sourceExtraFields, odooLink, ...fields} = project;
  const extra = sourceExtraFields && typeof sourceExtraFields === "object" && !Array.isArray(sourceExtraFields)
    ? sourceExtraFields as Record<string, unknown> : {};
  const reference = externalSource === "TEAMLEADER" && typeof extra.reference === "string"
    ? extra.reference : externalId;
  return {
    ...fields,
    companyCode,
    ...(odooLink?{odoo:{companyCode:odooLink.companyCode,odooCompanyId:odooLink.connection.odooCompanyId,remoteId:odooLink.remoteId}}:{}),
    reference: reference?.trim().slice(0, 100) || null,
    street: typeof extra.A_Adres === "string" ? extra.A_Adres.trim().slice(0, 200) || null : null,
  };
}
/** Read-only, session authenticated and company-scoped by the global guard. */
@Controller("v1/companies/:companyCode/projects")
export class ProjectReferencesController {
  @Get()
  async list(
    @Param("companyCode") companyCode: string,
    @Query("q") q?: string,
    @Query("cursor") cursor?: string,
  ): Promise<ProjectReferencePageV1> {
    if (
      (q !== undefined && (typeof q !== "string" || q.length > 200)) ||
      (cursor !== undefined &&
        (typeof cursor !== "string" || cursor.length > 100))
    )
      throw new BadRequestException("Ongeldige zoekopdracht.");
    const rows = await prisma.project.findMany({
      where: {
        ...await currentProjectListWhere(companyCode),
        ...(q?.trim()
          ? { name: { contains: q.trim(), mode: "insensitive" as const } }
          : {}),
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: fields,
      orderBy: { id: "asc" },
      take: 101,
    });
    const projects = rows.slice(0, 100).map((p) => projectReference(p, companyCode));
    return {
      version: 1,
      projects,
      nextCursor: rows.length > 100 ? projects[projects.length - 1].id : null,
    };
  }
  @Get(":projectId")
  async get(
    @Param("companyCode") companyCode: string,
    @Param("projectId") projectId: string,
  ): Promise<ProjectReferenceV1> {
    const project = await prisma.project.findFirst({
      where: { id: projectId, company: { code: companyCode } },
      select: fields,
    });
    if (!project)
      throw new NotFoundException("Project niet gevonden binnen dit bedrijf.");
    return projectReference(project, companyCode);
  }
}
