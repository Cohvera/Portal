import {sourceStatusEvents} from './source-status-history';
import {extraFields,projectFilter} from "./qbox-config";
import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import { prisma } from "@cohvera/database";
import { createHash } from "node:crypto";

import {projectChanges} from "./project-changes";
import {tvVehicles} from "../tv";

const profiles: Record<string, readonly string[]> = { QHOME: ["07"], WARCO: ["07"] };
const invalid = (message: string): never => { throw new BadRequestException(message); };
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid("Ongeldig JSON-object.");
  return value as Record<string, unknown>;
}
function string(value: unknown, max: number): string {
  if (typeof value !== "string" || value.length > max) return invalid("Ongeldig tekstveld in export.");
  // HFSQL text may contain NUL padding. PostgreSQL rejects U+0000 in text
  // and JSONB, so normalize before validation, hashing and persistence.
  return value.replace(/\u0000/g, "").trim();
}
export function parseReaderImport(companyCode: string, input: unknown, now = Date.now()) {
  const codes = profiles[companyCode];
  if (!codes) throw new ForbiddenException("Voor dit bedrijf is nog geen Plenion-importprofiel ingesteld.");
  const body = object(input);
  const selection=projectFilter(body.selection);
  const configRevision=body.config_revision;
  if(selection&&(!Number.isSafeInteger(configRevision)||Number(configRevision)<0))return invalid('Configuratieversie ontbreekt bij gefilterde export.');
  const lifecycle = body.schema_version === 3;
  if(selection&&!lifecycle)return invalid('Projectfilter vereist readerexport v3.');
  const grouped = lifecycle || body.schema_version === 2;
  if ((!grouped && body.schema_version !== 1) || body.source !== "plenion_reader_projects" || body.truncated !== false)
    return invalid("Kies een volledige portal-projects.json-export van de reader.");
  const observed = Date.parse(string(body.fetched_at, 50));
  if (!Number.isFinite(observed) || observed > now + 300000 || now - observed >= 86400000)
    return invalid("De export is ongeldig of ouder dan 24 uur. Maak een nieuwe export.");
  if (!Array.isArray(body.projects) || body.projects.length > 20000 || body.count !== body.projects.length)
    return invalid("De export is onvolledig of te groot.");
  const ids = new Set<string>();
  const bit = (value: unknown) => {
    if (value !== "0" && value !== "1") return invalid("Afsluit- of projectmapvinkjes ontbreken of zijn ongeldig.");
    return value === "1";
  };
  const rows = body.projects.map(value => {
    const row = object(value);
    const id = string(row.source_id, 100), number = string(row.number, 60);
    const code = string(row.status_code ?? "", 30), label = string(row.status_label ?? "", 100);
    const statusId = string(row.status_id, 100);
    const name = string(row.name ?? "", 300), description = string(row.description ?? "", 2000);
    if (!id || !/^\d+$/.test(number) || !statusId || ids.has(id))
      return invalid("Ongeldige of dubbele project-ID, projectnummer of status.");
    ids.add(id);
    const revisionClosed = bit(row.revision_closed), closed = bit(row.out_of_wip);
    const parentValue = grouped ? string(row.parent_source_id, 100) : "0";
    if (grouped && !/^\d+$/.test(parentValue)) return invalid("Ongeldige IDProjectMap.");
    const parentId = parentValue === "0" ? null : parentValue;
    const isProjectMap = grouped ? bit(row.is_project_map) : false;
    const documentType = grouped ? string(row.document_type ?? "", 30) : "";
    const versionNumber = grouped ? string(row.version_number ?? "", 30) : "";
    const dates:Record<string,string|null> = {};
    if (lifecycle) {
      for (const key of ["created_date","document_date","planned_date","deadline","delivery_date","status_date","out_of_wip_date","sold_date","invoice_date","invoice_end_date"]) {
        const raw = string(row[key] ?? "", 50);
        if (!raw || raw === "00000000" || raw === "0000-00-00") { dates[key]=null; continue; }
        const normalized = /^\d{8}$/.test(raw) ? `${raw.slice(0,4)}-${raw.slice(4,6)}-${raw.slice(6,8)}` : raw;
        const parts = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2})(\.\d{1,9})?)?$/.exec(normalized);
        const day = parts?.[1];
        if (!day || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day ||
            (parts[2] !== undefined && (+parts[2]>23 || +parts[3]>59 || +parts[4]>59)))
          return invalid(`Ongeldige brondatum: ${key}`);
        // HFSQL timestamps have no timezone. Keep source wall time without inventing UTC.
        dates[key]=parts[2] === undefined ? day : `${day}T${parts[2]}:${parts[3]}:${parts[4]}${parts[5] || ""}`;
      }
      dates.invoice_number=string(row.invoice_number ?? "", 100) || null;
    }
    return {id,number,name,description,statusId,code,label,closed,revisionClosed,parentId,isProjectMap,documentType,versionNumber,dates,extraFields:extraFields(row.extra_fields)};
  });
  const byId = new Map(rows.map(row => [row.id,row]));
  const children = new Map<string, typeof rows>();
  for (const row of rows) {
    if (!row.parentId) continue;
    const parent = byId.get(row.parentId);
    // Never guess by name or merge an orphan into a different project.
    if (!parent || !parent.isProjectMap || parent.parentId || row.isProjectMap || row.id === row.parentId)
      return invalid("Een projectmapkoppeling ontbreekt of is ongeldig. Exporteer alle records inclusief hoofdprojecten.");
    children.set(parent.id, [...(children.get(parent.id) ?? []), row]);
  }
  const numbers = new Set<string>();
  const projects = rows.filter(row => !row.parentId && !row.revisionClosed && (lifecycle ? row.isProjectMap : codes.includes(row.code))).map(row => {
    if (!lifecycle && !row.label) return invalid("De geselecteerde status heeft geen omschrijving.");
    if (numbers.has(row.number)) return invalid("Meerdere actuele versies voor hetzelfde projectnummer. Controleer de bron.");
    numbers.add(row.number);
    const documents = (children.get(row.id) ?? []).map(child => ({
      extraFields:child.extraFields, statusId:child.statusId, sourceId:child.id, number:child.number, name:child.name, description:child.description,
      statusCode:child.code, statusLabel:child.label, documentType:child.documentType,
      versionNumber:child.versionNumber, revisionClosed:child.revisionClosed, closed:child.closed, ...(lifecycle ? {dates:child.dates} : {}),
    })).sort((a,b) => a.sourceId.localeCompare(b.sourceId));
    return {...row, documents};
  }).sort((a,b) => a.number.localeCompare(b.number));
  if(selection&&projects.some(p=>(selection.statusCodes.length&&!selection.statusCodes.includes(p.code))||(!!selection.statusIds?.length&&!selection.statusIds.includes(p.statusId))||(selection.outOfWip==='on'&&!p.closed)||(selection.outOfWip==='off'&&p.closed)))return invalid('Hoofdproject valt buiten de opgegeven readerselectie.');
  const documentCount = projects.reduce((sum,p)=>sum+p.documents.length,0);
  const skipped = rows.length - projects.length - documentCount;
  const vehicles = body.vehicles === undefined ? undefined : tvVehicles(body.vehicles);
  if (vehicles && (!lifecycle || vehicles.some(vehicle => !vehicle.source_id.trim() || !vehicle.plate.trim() ||
      Object.values(vehicle).some(value => value.includes("\u0000")))))
    return invalid("Ongeldige voertuigenlijst in de readerexport.");
  vehicles?.sort((a,b) => a.source_id.localeCompare(b.source_id));
  const digest = createHash("sha256").update(JSON.stringify({companyCode, observed, grouped, lifecycle, projects,
    ...(selection?{selection,configRevision}:{}),...(vehicles?{vehicles}:{})})).digest("hex");
  return {projects, skipped, documentCount, grouped, lifecycle, selection,configRevision, observed: new Date(observed), digest, vehicles};
}

export async function importReaderProjects(companyCode: string, input: unknown) {
  const parsed = parseReaderImport(companyCode, input);
  const vehicleResult = parsed.vehicles ? {vehicleCount:parsed.vehicles.length} : {};
  return prisma.$transaction(async tx => {
    // Share the automatic import lock so concurrent imports cannot mix source stands.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(71620501)`;
    const company = await tx.company.findUnique({where:{code:companyCode}});
    if (!company?.isActive) throw new ForbiddenException("Bedrijf niet actief.");
    const readerConfig=await tx.qboxReaderConfig.findUnique({where:{companyCode}});
    const expectedSelection=projectFilter(readerConfig?.projectFilter);
    if(JSON.stringify(expectedSelection)!==JSON.stringify(parsed.selection)||(expectedSelection&&parsed.configRevision!==readerConfig?.revision))throw new ConflictException('De export gebruikt een andere projectselectie. Laat de bijgewerkte Q-box opnieuw synchroniseren.');
    const previous = await tx.qboxImport.findUnique({where:{companyCode}});
    if (previous && previous.contractVersion > (parsed.lifecycle ? 7 : parsed.grouped ? 6 : 5))
      throw new ConflictException("Gebruik de nieuwste readerexport; terugschakelen naar een oudere exportversie is niet toegestaan.");
    if (previous && previous.sourceObservedAt > parsed.observed)
      throw new ConflictException("Een nieuwere bronstand is al geïmporteerd.");
    if (previous?.digest === parsed.digest)
      return {count: parsed.projects.length, skipped: parsed.skipped, documentCount: parsed.documentCount, duplicate: true, ...vehicleResult};
    if (previous && previous.sourceObservedAt.getTime() === parsed.observed.getTime())
      throw new ConflictException("Dezelfde bronstand heeft andere inhoud.");
    const oldProjects = parsed.lifecycle ? await tx.project.findMany({where:{companyId:company.id,externalSource:"PLENION",sourceParentRecordId:null},include:{sourceStatusEvents:{select:{sourceRecordId:true}}}}) : [];
    const oldByNumber = new Map(oldProjects.map(p=>[p.externalId,p]));
    const recordChanges = parsed.lifecycle && previous?.contractVersion === 7;
    for (const p of parsed.projects) {
      const source = {sourceExtraFields:{...p.extraFields,STAT:p.statusId},sourceRecordId:p.id, sourceStatusLabel:p.label, sourceIsClosed:p.closed,
        sourceOutOfSelectionAt:null, sourceIsActive:!p.closed && profiles[companyCode].includes(p.code), sourceDescription:p.description, sourceSeenAt:parsed.observed,
        ...(parsed.grouped ? {sourceParentRecordId:null, sourceDocuments:p.documents} : {}),
        ...(parsed.lifecycle ? {sourceStatusCode:p.code,sourceDates:p.dates,sourcePlannedAt:p.dates.planned_date ? new Date(p.dates.planned_date.slice(0,10)) : null} : {})};
      const saved = await tx.project.upsert({
        where:{companyId_externalSource_externalId:{companyId:company.id, externalSource:"PLENION", externalId:p.number}},
        create:{...source, companyId:company.id, externalSource:"PLENION", externalId:p.number,
          name:`${p.number} · ${p.description || p.name || "Plenion-project"}`.slice(0,200),
          customer:"", owner:"", status:"Actief", statusColor:"#2563eb"},
        update:source,
      });
      if(parsed.lifecycle){
        const history=sourceStatusEvents(oldByNumber.get(p.number),p,parsed.observed);
        if(history.length)await tx.projectSourceStatusEvent.createMany({data:history.map(event=>({...event,projectId:saved.id})),skipDuplicates:true});
      }
      if(recordChanges){
        const old = oldByNumber.get(p.number);
        // First receipt is a per-project baseline, not evidence of creation in Plenion.
        // Returning projects still retain their baseline so actual source changes are reported.
        const messages = old ? projectChanges(old,source) : [];
        if(messages.length) await tx.projectSourceEvent.createMany({data:messages.map(message=>({projectId:saved.id,observedAt:parsed.observed,message}))});
      }
      oldByNumber.delete(p.number);
    }
    if (parsed.documentCount) {
      // Keep old project IDs, tasks and warehouse references; only hide proven children from lists.
      const childLinks = parsed.projects.flatMap(project => project.documents.map(document => ({
        child_id: document.sourceId,
        parent_id: project.id,
      })));
      await tx.$executeRaw`
        UPDATE "Project" AS project
        SET "sourceParentRecordId" = links.parent_id
        FROM jsonb_to_recordset(${JSON.stringify(childLinks)}::jsonb) AS links(child_id text, parent_id text)
        WHERE project."companyId" = ${company.id}
          AND project."externalSource" = 'PLENION'
          AND project."sourceRecordId" = links.child_id
          AND project."sourceParentRecordId" IS DISTINCT FROM links.parent_id
      `;
    }
    // Record only transitions from the previous accepted selection. Do not date
    // already historical records as newly closed when this feature is deployed.
    if (previous?.sourceKind === "reader_selection") await tx.project.updateMany({
      where:{companyId:company.id,externalSource:"PLENION",sourceParentRecordId:null,
        sourceSeenAt:previous.sourceObservedAt,sourceOutOfSelectionAt:null},
      data:{sourceOutOfSelectionAt:parsed.observed},
    });
    const data = {sourceKind:"reader_selection", contractVersion:parsed.lifecycle ? 7 : parsed.grouped ? 6 : 5, captureSha256:null,
      snapshotId:`reader-${parsed.digest}`, digest:parsed.digest, sourceObservedAt:parsed.observed,
      projectCount:parsed.projects.length, receivedAt:new Date()};
    await tx.qboxImport.upsert({where:{companyCode},create:{companyCode,...data},update:data});
    if (parsed.vehicles) {
      const imported = {receivedAt:data.receivedAt,fleet:{
        schema_version:2,source_kind:data.sourceKind,snapshot_id:data.snapshotId,
        source_observed_at:parsed.observed.toISOString(),vehicles:parsed.vehicles,
      }};
      await tx.tvBoard.upsert({where:{companyCode},create:{companyCode,...imported},update:imported});
    }
    return {count:parsed.projects.length, skipped:parsed.skipped, documentCount:parsed.documentCount, duplicate:false, ...vehicleResult};
  }, {timeout:60000});
}
