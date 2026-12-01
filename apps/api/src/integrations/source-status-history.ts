type RecordStatus = {id:string;number:string;statusId:string;code:string;label:string;dates?:Record<string,string|null>};
type Current = RecordStatus & {documents:{sourceId:string;number:string;statusId:string;statusCode:string;statusLabel:string;revisionClosed:boolean;dates?:Record<string,string|null>}[]};
type Previous = {sourceRecordId?:string|null;externalId?:string|null;sourceStatusCode?:string|null;sourceStatusLabel?:string|null;sourceExtraFields?:unknown;sourceDates?:unknown;sourceDocuments?:unknown;sourceSeenAt?:Date|null;sourceStatusEvents?:{sourceRecordId:string}[]};
function obj(value:unknown):Record<string,unknown> {
  return value && typeof value==='object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
}
const text=(value:unknown)=>typeof value==='string'?value:'';
function code(value:string,label:string) {return (value.trim()?value.trim().padStart(2,'0'):'') || /^(\d{1,2})(?:\s|$)/.exec(label)?.[1].padStart(2,'0') || '';}
function sameStatus(a:RecordStatus,b:RecordStatus) {
  if(a.statusId && b.statusId)return a.statusId===b.statusId && code(a.code,a.label)===code(b.code,b.label);
  const first=code(a.code,a.label),second=code(b.code,b.label);
  return first && second ? first===second : a.label===b.label;
}
function validDay(value:string) {
  const day=/^(\d{4}-\d{2}-\d{2})(?:T| |$)/.exec(value)?.[1];
  return day && Number(day.slice(0,4))>=1000 && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day ? day : null;
}
export function sourceStatusEvents(previous:Previous|undefined,current:Current,observedAt:Date) {
  const old=new Map<string,RecordStatus>();
  if(previous?.sourceRecordId)old.set(previous.sourceRecordId,{id:previous.sourceRecordId,number:previous.externalId??'',statusId:text(obj(previous.sourceExtraFields).STAT),code:previous.sourceStatusCode??'',label:previous.sourceStatusLabel??'',dates:obj(previous.sourceDates) as Record<string,string|null>});
  for(const item of Array.isArray(previous?.sourceDocuments)?previous.sourceDocuments:[]) {
    const d=obj(item),id=text(d.sourceId);
    if(id && !d.revisionClosed)old.set(id,{id,number:text(d.number),statusId:text(d.statusId),code:text(d.statusCode),label:text(d.statusLabel),dates:obj(d.dates) as Record<string,string|null>});
  }
  const records:RecordStatus[]=[current,...current.documents.filter(d=>!d.revisionClosed).map(d=>({id:d.sourceId,number:d.number,statusId:d.statusId,code:d.statusCode,label:d.statusLabel,dates:d.dates}))];
  const tracked=new Set(previous?.sourceStatusEvents?.map(event=>event.sourceRecordId)??[]);
  function event(record:RecordStatus,before:RecordStatus|undefined,at:Date) {
    const observedDay=at.toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});
    const raw=record.dates?.status_date??'',day=validDay(raw),created=validDay(record.dates?.created_date??'');
    const sourceChangedAt=day && day<=observedDay && (!created || day>=created) && (!before || raw!==before.dates?.status_date) && (!before || !previous?.sourceSeenAt || day>=previous.sourceSeenAt.toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'})) ? raw : null;
    return {sourceRecordId:record.id,recordNumber:record.number,kind:before?'transition':'baseline',
      fromStatusId:before?.statusId??null,fromStatusCode:before?code(before.code,before.label):null,fromStatusLabel:before?.label??null,
      statusId:record.statusId,statusCode:code(record.code,record.label),statusLabel:record.label,sourceChangedAt,
      previousObservedAt:before?previous?.sourceSeenAt??null:null,observedAt:at};
  }
  return records.flatMap(record=>{
    const before=old.get(record.id);
    // On rollout preserve the last real snapshot as a baseline as well. This
    // retains its known 03 date if the next accepted snapshot is already 05.
    const baseline=before && !tracked.has(record.id) && previous?.sourceSeenAt ? [event(before,undefined,previous.sourceSeenAt)] : [];
    if(before && sameStatus(before,record))return baseline.length?baseline:tracked.has(record.id)?[]:[event(record,undefined,observedAt)];
    return [...baseline,event(record,before,observedAt)];
  });
}
