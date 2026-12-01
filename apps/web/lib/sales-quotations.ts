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
export function quotationData(projects: Project[]) {
  const roots = projects.filter(project => project.externalSource === 'PLENION');
  const seen = new Set<string>();
  const quotations = roots.flatMap(project => (project.sourceDocuments ?? []).flatMap(document => {
    const stage = salesStage(document.statusCode, document.statusLabel);
    if (document.revisionClosed || !document.sourceId || stage === null) return [];
    const key = JSON.stringify([project.companyCode, document.sourceId]);
    if (seen.has(key)) return [];
    seen.add(key);
    // Aangemaakt is the offer's start date and month trigger. Never substitute
    // its parent's date, document date, status date or Portal import timestamp.
    const startedAt = projectDate({...project, sourceDates: document.dates});
    return [{key, project, document, stage, startedAt}];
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
