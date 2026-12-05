import {createHash} from 'node:crypto';
import {visibleProjectStatus,type OdooMappingRow,type OdooStageOption} from '@cohvera/contracts';
import {OdooError} from './odoo-client';
type SourceProject={status:string;externalSource:string|null;sourceStatusLabel:string|null;sourceStatusCode:string|null;sourceExtraFields:unknown};
export function sourceStatusIdentity(p:SourceProject):Pick<OdooMappingRow,'source'|'key'|'label'|'code'>|null {
 if(p.externalSource!=='PLENION'&&p.externalSource!=='TEAMLEADER')return null;
 const label=visibleProjectStatus(p),extra=p.sourceExtraFields;
 const stat=extra&&typeof extra==='object'&&!Array.isArray(extra)?Object.entries(extra).find(([key])=>key.toUpperCase()==='STAT')?.[1]:null;
 const id=typeof stat==='string'||typeof stat==='number'?String(stat).trim():'';
 const code=p.sourceStatusCode?.trim()||null;
 const key=p.externalSource==='PLENION'&&/^\d{1,100}$/.test(id)?'id:'+id:code?'code:'+code:'label:'+createHash('sha256').update(label).digest('hex');
 return {source:p.externalSource,key,label,code};
}
export function mappingKey(source:string,key:string){return JSON.stringify([source,key]);}
export function mappingRows(projects:SourceProject[],saved:{source:string;sourceStatusKey:string;sourceStatusLabel:string;odooStageId:number;odooStageName:string}[]):OdooMappingRow[]{
 const rows=new Map<string,OdooMappingRow>();
 for(const s of saved)if(s.source==='PLENION'||s.source==='TEAMLEADER')rows.set(mappingKey(s.source,s.sourceStatusKey),{source:s.source,key:s.sourceStatusKey,label:s.sourceStatusLabel,code:null,count:0,stageId:s.odooStageId,stageName:s.odooStageName});
 for(const p of projects){const identity=sourceStatusIdentity(p);if(!identity)continue;const key=mappingKey(identity.source,identity.key),old=rows.get(key);rows.set(key,{...identity,count:(old?.count??0)+1,stageId:old?.stageId??null,stageName:old?.stageName??null});}
 return [...rows.values()].sort((a,b)=>a.source.localeCompare(b.source)||a.label.localeCompare(b.label,'nl-BE',{numeric:true})||a.key.localeCompare(b.key));
}
export function parseStageOptions(value:unknown,companyId:number):OdooStageOption[]{
 if(!Array.isArray(value)||value.length>1000)throw new OdooError('Ongeldige Odoo-fasenlijst.');
 const seen=new Set<number>();
 return value.map(s=>{
  if(!s||!Number.isSafeInteger(s.id)||s.id<1||seen.has(s.id)||typeof s.name!=='string'||!s.name.trim()||s.name.length>2000||!(s.companyId===null||s.companyId===companyId)||typeof s.fold!=='boolean'||typeof s.hasEmailTemplate!=='boolean')throw new OdooError('Odoo gaf een dubbele, ongeldige of bedrijfsvreemde fase terug.');
  seen.add(s.id);return {id:s.id,name:s.name,companyId:s.companyId,fold:s.fold,hasEmailTemplate:s.hasEmailTemplate};
 });
}
