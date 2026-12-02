import type {QuotationRow} from './sales-quotations';
import {quotationValues} from './sales-quotations';

// Reuse the dashboard's deduplicated source records and validated sent date.
// Sync observations are estimates, not evidence of the actual sending month.
export function monthlyQuotationData(rows: QuotationRow[], year: string) {
  const dated = rows.filter(row => row.sentAt && row.slaBasis === 'source');
  const years = [...new Set(dated.map(row => row.sentAt!.slice(0, 4)))].sort().reverse();
  const months = Array.from({length: 12}, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, '0')}`;
    const selected = dated.filter(row => row.sentAt!.slice(0, 7) === month);
    const values = quotationValues(selected);
    return {month, total: selected.length, ...values,
      missingCount: selected.length - values.pricedCount,
      // A partial sum is useful in the tooltip, but must not claim to be a total.
      completeValue: !selected.length ? 0 : values.pricedCount === selected.length ? values.totalValue : null};
  });
  return {years, months,
    estimatedCount: rows.filter(row => row.sentAt && row.slaBasis === 'sync').length,
    unknownCount: rows.filter(row => !row.sentAt && (row.stage === 'Verstuurd' || row.stage === 'Gewonnen')).length};
}
