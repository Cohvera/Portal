import type {Project, PlenionDocument} from './projects';
import {projectDate} from './project-overview';

export const salesStages = ['In opmaak', 'Voltooid door calculator', 'Verstuurd', 'Gewonnen'] as const;
export type SalesStage = typeof salesStages[number];
const stageByCode: Record<string, SalesStage> = {
  '01': 'In opmaak',
  '02': 'Voltooid door calculator',
  '03': 'Verstuurd',
  '05': 'Gewonnen',
  '06': 'Gewonnen',
  '07': 'Gewonnen',
};
// Sales business definition: only these six source codes participate. A numeric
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
    const {sentAt, slaDays} = quotationSla(project, document);
    return [{key, project, document, stage, startedAt, sentAt, slaDays, priceCents: quotationPriceCents(document)}];
  })).sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? '') || a.key.localeCompare(b.key));
  const months = new Map<string, {month: string; total: number; counts: Record<SalesStage, number>}>();
  let undated = 0;
  for (const row of quotations) {
    if (!row.startedAt) { undated++; continue; }
    const month = row.startedAt.slice(0, 7);
    const bucket = months.get(month) ?? {month, total: 0, counts: {'In opmaak': 0, 'Voltooid door calculator': 0, 'Verstuurd': 0, 'Gewonnen': 0}};
    bucket.total++; bucket.counts[row.stage]++; months.set(month, bucket);
  }
  return {projects: roots, quotations, months: [...months.values()].sort((a, b) => b.month.localeCompare(a.month)), undated};
}

// StatDat dates the current source status, so it only represents sending while
// the document is currently 03. An order/execution StatDat is not a sent date.
export function quotationSla(project: Project, document: PlenionDocument) {
  const start = projectDate({...project, sourceDates: document.dates});
  const sent = salesStage(document.statusCode, document.statusLabel) === 'Verstuurd'
    ? projectDate({...project, sourceDates: {created_date: document.dates?.status_date ?? null}}) : null;
  const observed = project.sourceSeenAt?.slice(0, 10);
  if (!start || !sent || sent < start || (observed && sent > observed)) return {sentAt: null, slaDays: null};
  return {sentAt: sent, slaDays: Math.round((Date.parse(sent) - Date.parse(start)) / 86400000)};
}
export type QuotationRow = ReturnType<typeof quotationData>['quotations'][number];
export const emptyStageCounts = (): Record<SalesStage, number> => ({'In opmaak': 0, 'Voltooid door calculator': 0, 'Verstuurd': 0, 'Gewonnen': 0});
export function quotationDashboard(data: ReturnType<typeof quotationData>, year: string, month: string, status: SalesStage | 'all' = 'all') {
  const rows = data.quotations.filter(row => row.startedAt && (status === 'all' || row.stage === status) && (year === 'all' || row.startedAt.slice(0, 4) === year) && (month === 'all' || row.startedAt.slice(5, 7) === month));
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
  return {rows, counts, ...values, groups: [...groups.values()].map(group => ({...group, ...quotationValues(group.rows), allRows: data.quotations.filter(row => JSON.stringify([row.project.companyCode, row.project.id]) === group.key)})), averageSla, slaSamples: samples.length, months};
}
