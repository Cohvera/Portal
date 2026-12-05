import type {Project, PlenionDocument} from './portal-project';
import {projectDate} from './project-overview';

export const salesStages = ['In opmaak', 'Voltooid door calculator', 'Verstuurd', 'Gewonnen', 'Verloren'] as const;
export type SalesStage = typeof salesStages[number];
export type DetailStatus = SalesStage | 'open';
export const isOpenQuotation = (stage: SalesStage) => stage === 'In opmaak' || stage === 'Voltooid door calculator' || stage === 'Verstuurd';
const stageByCode: Record<string, SalesStage> = {
  '01': 'In opmaak',
  '02': 'Voltooid door calculator',
  '03': 'Verstuurd',
  '04': 'Verloren',
  '05': 'Gewonnen',
  '06': 'Gewonnen',
  '07': 'Gewonnen',
};
// Sales business definition: only these source codes participate. A numeric
// prefix in the original label is used only when the separate code is missing.
// Internal status IDs and free-text/document-type guesses never override a code.
export function salesStage(code?: string | null, label = ''): SalesStage | null {
  const value = code?.trim() || /^\s*(\d{1,2})(?:\s*[-–—]|\s|$)/.exec(label)?.[1] || '';
  return /^\d{1,2}$/.test(value) ? stageByCode[value.padStart(2, '0')] ?? null : null;
}
export function isQuotation(document: PlenionDocument) {
  return salesStage(document.statusCode, document.statusLabel) !== null;
}
// ODBC exports an ungrouped decimal string. Keep money in integer cents and
// reject malformed values instead of turning missing data into a zero price.
export function quotationPriceCents(document: PlenionDocument): number | null {
  const raw = document.extraFields?.CalcPrijs?.trim();
  if (!raw || !/^-?\d+(?:[.,]\d{1,2}0*)?$/.test(raw)) return null;
  const [whole, fraction = ''] = raw.replace(',', '.').replace(/^-/, '').split('.');
  const cents = (Number(whole) * 100 + Number(fraction.slice(0, 2).padEnd(2, '0'))) * (raw.startsWith('-') ? -1 : 1);
  return Number.isSafeInteger(cents) ? cents : null;
}
export function quotationValues(rows: {priceCents: number | null}[]) {
  const values = rows.flatMap(row => row.priceCents === null ? [] : [row.priceCents]);
  const sum = values.reduce((total, cents) => total + cents, 0);
  const totalValue = values.length && Number.isSafeInteger(sum) ? sum / 100 : null;
  return {totalValue, averageValue: totalValue === null ? null : Math.round(sum / values.length) / 100, pricedCount: values.length};
}
function quotationDocuments(project: Project): PlenionDocument[] {
  const documents = (project.sourceDocuments ?? []).filter(document =>
    !document.revisionClosed && !!document.sourceId && isQuotation(document));
  // Choose the source before applying period/status filters: an existing offer
  // outside the selected period must still prevent counting its folder again.
  if (documents.length || salesStage(project.sourceStatusCode, project.sourceStatusLabel ?? '') !== 'In opmaak' || !project.sourceRecordId)
    return documents;
  return [{
    sourceId: project.sourceRecordId, number: project.externalId ?? '',
    name: project.name, description: project.sourceDescription ?? '',
    statusCode: project.sourceStatusCode ?? '', statusLabel: project.sourceStatusLabel ?? '',
    documentType: project.sourceExtraFields?.BSRTCD ?? '',
    versionNumber: project.sourceExtraFields?.VersieNr ?? '',
    revisionClosed: false, closed: project.sourceIsClosed === true,
    dates: project.sourceDates ?? undefined, extraFields: project.sourceExtraFields ?? undefined,
  }];
}
export function quotationData(projects: Project[]) {
  const roots = projects.filter(project => project.externalSource === 'PLENION');
  const seen = new Set<string>();
  const quotations = roots.flatMap(project => quotationDocuments(project).flatMap(document => {
    const stage = salesStage(document.statusCode, document.statusLabel);
    if (document.revisionClosed || !document.sourceId || stage === null) return [];
    const key = JSON.stringify([project.companyCode, document.sourceId]);
    if (seen.has(key)) return [];
    seen.add(key);
    // Aangemaakt is the offer's start date and month trigger. Never substitute
    // its parent's date, document date, status date or Portal import timestamp.
    const startedAt = projectDate({...project, sourceDates: document.dates});
    const {sentAt, slaDays, slaBasis} = quotationSla(project, document);
    const deadline = quotationDeadline(project, document);
    return [{key, project, document, stage, startedAt, sentAt, slaDays, slaBasis, ...deadline, priceCents: quotationPriceCents(document)}];
  })).sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? '') || a.key.localeCompare(b.key));
  const months = new Map<string, {month: string; total: number; counts: Record<SalesStage, number>}>();
  let undated = 0;
  for (const row of quotations) {
    if (!row.startedAt) { undated++; continue; }
    const month = row.startedAt.slice(0, 7);
    const bucket = months.get(month) ?? {month, total: 0, counts: emptyStageCounts()};
    bucket.total++; bucket.counts[row.stage]++; months.set(month, bucket);
  }
  return {projects: roots, quotations, months: [...months.values()].sort((a, b) => b.month.localeCompare(a.month)), undated};
}

function sourceDay(value?:string|null) {
  return projectDate({name:'',customer:'',owner:'',status:'',externalSource:'PLENION',sourceDates:{created_date:value??null}});
}
function brusselsDay(value:string) {
  const parsed=new Date(value);
  return Number.isFinite(parsed.getTime())?parsed.toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'}):null;
}
export function quotationSla(project: Project, document: PlenionDocument) {
  const start = sourceDay(document.dates?.created_date);
  const observed = project.sourceSeenAt ? brusselsDay(project.sourceSeenAt) : null;
  const history=(project.sourceStatusEvents??[]).filter(event=>event.sourceRecordId===document.sourceId && event.statusCode==='03').sort((a,b)=>a.observedAt.localeCompare(b.observedAt));
  let sent:string|null=null,basis:'source'|'sync'|null=null;
  for(const event of history) {
    const source=sourceDay(event.sourceChangedAt);
    const sync=event.kind==='transition' && event.fromStatusCode!=='03' && event.previousObservedAt ? brusselsDay(event.observedAt) : null;
    const candidate=source??sync;
    if(candidate && start && candidate>=start && (!observed || candidate<=observed)) {sent=candidate;basis=source?'source':'sync';break;}
  }
  if(!sent && !history.length && salesStage(document.statusCode,document.statusLabel)==='Verstuurd') {
    sent=sourceDay(document.dates?.status_date);basis=sent?'source':null;
  }
  if(!start || !sent || sent<start || (observed && sent>observed))return {sentAt:null,slaDays:null,slaBasis:null};
  return {sentAt:sent,slaDays:Math.round((Date.parse(sent)-Date.parse(start))/86400000),slaBasis:basis};
}
export function quotationDeadline(project:Project,document:PlenionDocument) {
  // Reader: PROJ.Deadline -> deadline -> dates.deadline. Only this record's
  // imported deadline is eligible; a folder or another planning date is not.
  const deadlineAt=sourceDay(document.dates?.deadline);
  const deadlineOrigin=deadlineAt ? (document.sourceId!==project.sourceRecordId?'offerte':'project') : null;
  return {deadlineAt,deadlineOrigin};
}
export function quotationCountdown(deadline:string|null,stage:SalesStage,today:string|null) {
  if(!deadline)return {tone:'neutral',label:'Niet ingesteld'};
  if(!today)return {tone:'neutral',label:'Aftelling laden…'};
  const days=Math.round((Date.parse(deadline)-Date.parse(today))/86400000);
  if(days<0)return {tone:'late',label:Math.abs(days)+(days===-1?' dag':' dagen')+' te laat'};
  if(days===0)return {tone:'today',label:'Vandaag indienen'};
  return {tone:days<=7?'soon':'normal',label:'Nog '+days+(days===1?' dag':' dagen')};
}
export type QuotationRow = ReturnType<typeof quotationData>['quotations'][number];
export const emptyStageCounts = (): Record<SalesStage, number> => ({'In opmaak': 0, 'Voltooid door calculator': 0, 'Verstuurd': 0, 'Gewonnen': 0, 'Verloren': 0});
export function quotationDashboard(data: ReturnType<typeof quotationData>, year: string, month: string, status: SalesStage | 'all' | 'open' = 'all') {
  const rows = data.quotations.filter(row => row.startedAt && (status === 'all' || (status === 'open' ? isOpenQuotation(row.stage) : row.stage === status)) && (year === 'all' || row.startedAt.slice(0, 4) === year) && (month === 'all' || row.startedAt.slice(5, 7) === month));
  const values = quotationValues(rows);
  const counts = emptyStageCounts();
  const groups = new Map<string, {key: string; project: Project; rows: QuotationRow[]}>();
  for (const row of rows) {
    counts[row.stage]++;
    const key = JSON.stringify([row.project.companyCode, row.project.id]);
    const group = groups.get(key) ?? {key, project: row.project, rows: []};
    group.rows.push(row); groups.set(key, group);
  }
  const samples = rows.flatMap(row => row.slaDays === null ? [] : [row.slaDays]);
  const averageSla = samples.length ? samples.reduce((sum, days) => sum + days, 0) / samples.length : null;
  const monthCounts = new Map<string, {month: string; total: number; counts: Record<SalesStage, number>}>();
  for (const row of rows) {
    const key = row.startedAt!.slice(0, 7);
    const bucket = monthCounts.get(key) ?? {month: key, total: 0, counts: emptyStageCounts()};
    bucket.total++; bucket.counts[row.stage]++; monthCounts.set(key, bucket);
  }
  const months = [...monthCounts.values()].sort((a, b) => b.month.localeCompare(a.month));
  return {rows, counts, ...values, groups: [...groups.values()].map(group => ({...group, ...quotationValues(group.rows), allRows: data.quotations.filter(row => JSON.stringify([row.project.companyCode, row.project.id]) === group.key)})), averageSla, slaSamples: samples.length, estimatedSlaSamples: rows.filter(row=>row.slaDays!==null && row.slaBasis==='sync').length, months};
}

export function quotationAge(start:string|null,today:string|null,isOpen:boolean) {
  const elapsed=start && today?Math.round((Date.parse(today)-Date.parse(start))/86400000):null;
  const openDays=elapsed!==null && elapsed>=0?elapsed:null;
  const ageLabel=!start?'Aanmaakdatum onbekend':!today?'Dagen open laden…':openDays===null?'Aanmaakdatum in de toekomst':openDays+(openDays===1?' dag':' dagen')+(isOpen?' open':' sinds aanmaak');
  return {openDays,ageLabel};
}
export function projectQuotationTiming(project:Project,rows:QuotationRow[],today:string|null) {
  const open=rows.filter(row=>isOpenQuotation(row.stage));
  const isOpen=open.length>0;
  const projectStart=projectDate(project);
  const oldest=(isOpen?open:rows).flatMap(row=>row.startedAt?[row.startedAt]:[]).sort()[0]??null;
  const startedAt=projectStart??oldest;
  const startOrigin=projectStart?'Project aangemaakt':isOpen?'Oudste open offerte':'Oudste offerte';
  const firstDeadline=(isOpen?open:rows).flatMap(row=>row.deadlineAt?[row.deadlineAt]:[]).sort()[0]??null;
  const deadlineAt=firstDeadline;
  const deadlineOrigin=firstDeadline?'Offertedeadline in selectie':'Niet ingesteld';
  const stage:SalesStage=isOpen?'In opmaak':rows.some(row=>row.stage==='Verstuurd')?'Verstuurd':'Gewonnen';
  const countdown=quotationCountdown(deadlineAt,stage,today);
  return {...quotationAge(startedAt,today,isOpen),isOpen,openOffers:open.length,startedAt,startOrigin,deadlineAt,deadlineOrigin,countdown};
}
