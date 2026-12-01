import type {Project, PlenionDocument} from './projects';

export type SalesStage = 'In opmaak' | 'Klaar voor verzending' | 'Verstuurd' | 'Verloren' | 'Order' | 'Offerte / calculatie' | 'Niet vastgesteld';
// IDs are source-specific references, not a global status dictionary. Require the
// imported label to corroborate their meaning. Project and document codes differ
// (see project-changes.ts); in particular 07/14 are not universal won/lost IDs.
export function salesStage(label: string, id?: string | null): SalesStage {
  const text = label.toLocaleLowerCase('nl-BE');
  if (/offerte.*opmaak/.test(text)) return 'In opmaak';
  if (/offerte.*voltooid/.test(text)) return 'Klaar voor verzending';
  if (/offerte.*verstuurd/.test(text)) return 'Verstuurd';
  if (/verloren/.test(text)) return 'Verloren';
  if (/\border\b/.test(text)) return 'Order';
  if (/offerte|calculatie/.test(text)) return 'Offerte / calculatie';
  // 31699, 31705, 31698, 31704, 51482 without source labels prove no phase.
  return 'Niet vastgesteld';
}
export function isQuotation(document: PlenionDocument) {
  // Current helper semantics establish document code 02 as an offer. Numeric
  // documentType values (e.g. 601) alone do not establish its business meaning.
  return !/factuur|invoice/.test(document.statusLabel.toLowerCase()) &&
    (/offerte|calculatie/.test(document.statusLabel.toLowerCase()) || document.statusCode.trim().padStart(2, '0') === '02' || /^(offerte|quotation|quote)$/i.test(document.documentType.trim()));
}
export function quotationData(projects: Project[]) {
  const roots = projects.filter(project => project.externalSource === 'PLENION');
  const seen = new Set<string>();
  const documents = roots.flatMap(project => (project.sourceDocuments ?? []).flatMap(document => {
    if (document.revisionClosed || !document.sourceId) return [];
    const key = JSON.stringify([project.companyCode, document.sourceId]);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{key, project, document, quotation: isQuotation(document), stage: salesStage(document.statusLabel, document.statusId)}];
  }));
  return {projects: roots, documents, quotations: documents.filter(row => row.quotation)};
}
