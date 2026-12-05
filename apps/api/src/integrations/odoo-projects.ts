import {OdooError} from './odoo-client';
import {visibleProjectStatus,type ProjectStatusSource,type OdooCompanyIdentity} from '@cohvera/contracts';
export function assertRemoteCompany(value:unknown,expected:OdooCompanyIdentity):asserts value is OdooCompanyIdentity {
  const company=value as OdooCompanyIdentity;
  if(!company||company.code!==expected.code||company.id!==expected.id)throw new OdooError('Odoo gaf projectgegevens van een ander bedrijf terug. De overdracht is gestopt.');
}
export const projectFields=['name','customer','owner','status','dueDate'] as const;
export type Snapshot={name:string;customer:string;owner:string;status:string;dueDate:string|null};
export function snapshot(p:ProjectStatusSource&{name:string;customer:string;owner:string;dueDate:Date|null},useSourceStatus=true):Snapshot {
  return {name:p.name,customer:p.customer,owner:p.owner,status:useSourceStatus?visibleProjectStatus(p):p.status,dueDate:p.dueDate?.toISOString().slice(0,10)??null};
}
export function parseSnapshot(value:unknown):Snapshot {
  if(!value||typeof value!=='object')throw new OdooError('Odoo-projectgegevens ontbreken.');
  const row=value as Record<string,unknown>;
  for(const field of projectFields) {
    if(field==='dueDate') {
      if(row[field]!==null && (typeof row[field]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row[field] as string)||Number.isNaN(Date.parse(row[field] as string))||new Date(row[field] as string).toISOString().slice(0,10)!==row[field]))throw new OdooError('Ongeldige Odoo-projectdatum.');
    }else if(typeof row[field]!=='string'||(row[field] as string).length>2000||(field==='name'&&!(row[field] as string).trim()))throw new OdooError('Ongeldige Odoo-projectvelden.');
  }
  return Object.fromEntries(projectFields.map(f=>[f,row[f]])) as Snapshot;
}
export type Exchange={company:OdooCompanyIdentity;id:number|null;state:'created'|'updated'|'unchanged'|'conflict';data:Snapshot;conflicts:string[];phase?:{id:number|null;name:string;targetId:number|null;targetName:string}};
export function parseExchange(value:unknown,expected:OdooCompanyIdentity):Exchange {
  const row=value as Exchange;
  if(!row||!['created','updated','unchanged','conflict'].includes(row.state)||!(row.id===null||Number.isSafeInteger(row.id)&&row.id>0)||!Array.isArray(row.conflicts)||!row.conflicts.every(f=>projectFields.includes(f as typeof projectFields[number])))throw new OdooError('Ongeldig Odoo-synchronisatieresultaat.');
  assertRemoteCompany(row.company,expected);
  if(row.phase&&(!(row.phase.id===null||Number.isSafeInteger(row.phase.id)&&row.phase.id>0)||!(row.phase.targetId===null||Number.isSafeInteger(row.phase.targetId)&&row.phase.targetId>0)||typeof row.phase.name!=='string'||typeof row.phase.targetName!=='string'))throw new OdooError('Ongeldig Odoo-faseresultaat.');
  return {...row,data:parseSnapshot(row.data)};
}
