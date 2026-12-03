import {salesStages, type SalesStage} from '../../../../lib/sales-quotations';

export const stageColors: Record<SalesStage, string> = {
  'In opmaak': '#7949ff', 'Voltooid door calculator': '#b19bff',
  'Verstuurd': '#46bbf4', 'Gewonnen': '#4fd28b',
  'Verloren': '#dc5a5a',
};
export const monthNames = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

export function OfferBars({values, period}: {values: {month: string; total: number}[]; period: string}) {
  const max = Math.max(4, Math.ceil(Math.max(0, ...values.map(value => value.total)) / 4) * 4);
  const step = 510 / Math.max(1, values.length);
  return <svg className="offer-bars" viewBox="0 0 570 220" role="img" aria-label={'Aantal offertes per aanmaakmaand · ' + period}>
    <defs><linearGradient id="offer-bar-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b297ff"/><stop offset="100%" stopColor="#6838ef"/></linearGradient></defs>
    {[0, 0.25, 0.5, 0.75, 1].map(fraction => <g key={fraction}><line x1="42" x2="556" y1={175 - fraction * 140} y2={175 - fraction * 140} stroke="#edf0f7"/><text x="33" y={179 - fraction * 140} textAnchor="end">{Math.round(max * fraction)}</text></g>)}
    {values.map((value, index) => {
      const height = 140 * value.total / max, center = 44 + step * index + step / 2;
      return <g key={value.month}><title>{value.month + ': ' + value.total + ' offertes'}</title><rect x={center - Math.min(20, step * 0.28)} y={175 - height} width={Math.min(40, step * 0.56)} height={height} rx="3" fill="url(#offer-bar-gradient)"/><text x={center} y={Math.max(20, 167 - height)} textAnchor="middle" className="offer-chart-count">{value.total}</text><text x={center} y="198" textAnchor="middle">{monthNames[Number(value.month.slice(5, 7)) - 1].slice(0, 3)}</text></g>;
    })}
  </svg>;
}
export function OfferDonut({counts, total, selected = 'all', onSelect}: {counts: Record<SalesStage, number>; total: number; selected?: SalesStage | 'all'; onSelect?: (stage: SalesStage) => void}) {
  let cumulative = 0;
  const circumference = 2 * Math.PI * 64;
  return <div className="offer-status-layout"><svg viewBox="0 0 180 180" role={onSelect ? 'group' : 'img'} aria-label={'Offertes per huidige status: ' + total + ' totaal'}>
    <circle cx="90" cy="90" r="64" fill="none" stroke="#eff0f8" strokeWidth="21"/>
    {salesStages.map(stage => {
      const length = total ? counts[stage] / total * circumference : 0, offset = cumulative;
      cumulative += length;
      if (!length) return null;
      const point = (distance: number) => [90 + 64 * Math.cos(distance / 64 - Math.PI / 2), 90 + 64 * Math.sin(distance / 64 - Math.PI / 2)].join(' ');
      // Real arcs keep hit targets disjoint; dashed full circles can intercept other segments.
      const path = length >= circumference ? 'M90 26 A64 64 0 1 1 90 154 A64 64 0 1 1 90 26' : 'M' + point(offset) + ' A64 64 0 ' + (length > circumference / 2 ? 1 : 0) + ' 1 ' + point(offset + length);
      return <path key={stage} role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={stage + ': ' + counts[stage] + ' offertes tonen'} aria-pressed={onSelect ? selected === stage : undefined} aria-controls={onSelect ? 'offer-details' : undefined} onClick={() => onSelect?.(stage)} onKeyDown={event => {if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); onSelect?.(stage);}}} style={{pointerEvents:'visibleStroke'}} d={path} fill="none" stroke={stageColors[stage]} strokeWidth="21"><title>{stage + ': ' + counts[stage]}</title></path>;
    })}
    <text x="90" y="89" textAnchor="middle" className="offer-donut-total">{total.toLocaleString('nl-BE')}</text><text x="90" y="109" textAnchor="middle">offertes</text>
  </svg><ul className="offer-status-legend">{salesStages.map(stage => <li key={stage}><button type="button" aria-pressed={selected === stage} aria-controls="offer-details" onClick={() => onSelect?.(stage)}><span className="offer-dot" style={{background: stageColors[stage]}}/><span>{stage}</span><strong>{counts[stage]}</strong><small>{total ? (100 * counts[stage] / total).toLocaleString('nl-BE', {maximumFractionDigits: 1}) + '%' : '—'}</small></button></li>)}</ul></div>;
}
