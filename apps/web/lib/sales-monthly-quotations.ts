import type {QuotationRow} from './sales-quotations';
import {quotationValues} from './sales-quotations';

// The chart shares the overview's creation-date cohort. A sent-date or import
// timestamp must never substitute for the offer's own Aangemaakt date.
export function monthlyQuotationData(rows: QuotationRow[], year: string, month = 'all') {
  const dated = rows.filter(row => row.startedAt);
  const years = [...new Set(dated.map(row => row.startedAt!.slice(0, 4)))].sort().reverse();
  const selectedMonths = month === 'all' ? Array.from({length: 12}, (_, index) => String(index + 1).padStart(2, '0')) : [month];
  const months = selectedMonths.map(number => {
    const month = year + '-' + number;
    const selected = dated.filter(row => row.startedAt!.slice(0, 7) === month);
    const values = quotationValues(selected);
    return {month, total: selected.length, ...values,
      missingCount: selected.length - values.pricedCount,
      // Never present a known partial sum as a complete monthly value.
      completeValue: !selected.length ? 0 : values.pricedCount === selected.length ? values.totalValue : null};
  });
  return {years, months, unknownCount: rows.filter(row => !row.startedAt).length};
}
