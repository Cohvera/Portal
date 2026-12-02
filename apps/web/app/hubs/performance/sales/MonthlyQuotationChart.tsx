"use client";
import {useId, useState} from 'react';
import type {QuotationRow} from '../../../../lib/sales-quotations';
import {monthlyQuotationData} from '../../../../lib/sales-monthly-quotations';
import {monthNames} from './QuotationCharts';

const money = (value: number | null) => value === null ? 'Niet beschikbaar' : value.toLocaleString('nl-BE', {style: 'currency', currency: 'EUR'});
type Month = ReturnType<typeof monthlyQuotationData>['months'][number];
export function monthlyTooltip(value: Month) {
  return `${monthNames[Number(value.month.slice(5)) - 1]} ${value.month.slice(0, 4)} · ${value.total} verstuurde offertes · Totale waarde excl. btw: ${money(value.completeValue)} · Gemiddelde bekende offertewaarde: ${money(value.averageValue)} · ${value.missingCount} bedragen ontbreken${value.missingCount ? ' · Bekende deelsom: ' + money(value.totalValue) : ''}`;
}
export default function MonthlyQuotationChart({rows}: {rows: QuotationRow[]}) {
  const [chosenYear, setYear] = useState('');
  const [active, setActive] = useState<number | null>(null);
  const gradient = useId();
  const tooltipId = useId();
  const years = monthlyQuotationData(rows, '').years;
  const year = years.includes(chosenYear) ? chosenYear : years[0] ?? '';
  const {months, unknownCount, estimatedCount} = monthlyQuotationData(rows, year);
  const countMax = Math.max(4, Math.ceil(Math.max(...months.map(m => m.total)) / 4) * 4);
  const amounts = months.flatMap(m => m.completeValue === null ? [] : [m.completeValue]);
  const min = Math.min(0, ...amounts), max = Math.max(1, ...amounts);
  // Separate plotting bands keep even EUR 0 above the bars without inventing
  // a value or allowing monetary data to affect the count scale.
  const valueBottom = 105, valueHeight = 70;
  const countBottom = 225, countHeight = 85;
  const x = (index: number) => 62 + index * 38 + 19;
  const y = (value: number) => valueBottom - (value - min) / (max - min) * valueHeight;
  let path = '', connected = false;
  months.forEach((value, index) => {
    if (value.completeValue === null) {connected = false; return;}
    path += `${connected ? ' L' : ' M'}${x(index)} ${y(value.completeValue)}`;
    connected = true;
  });
  return <section className="sales-card offer-monthly">
    <div className="offer-panel-heading"><h2>Offertes per maand</h2><label>Jaar verzending <select aria-label="Jaar verzending" value={year} disabled={!years.length} onChange={event => {setYear(event.target.value); setActive(null);}}>{years.length ? years.map(value => <option key={value}>{value}</option>) : <option value="">Niet beschikbaar</option>}</select></label></div>
    <p className="offer-chart-key"><span className="offer-dot"/>Aantal verstuurde offertes <span className="offer-dot offer-value-dot"/>Waarde excl. btw</p>
    {year ? <>
      <div className="offer-monthly-scroll"><svg className="offer-monthly-svg" viewBox="0 0 600 260" role="group" aria-label={'Verstuurde offertes per maand · ' + year}>
        <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b297ff"/><stop offset="100%" stopColor="#6838ef"/></linearGradient></defs>
        <text x="518" y="18" textAnchor="end">Waarde excl. btw (EUR)</text>
        <text x="62" y="132">Aantal verstuurde offertes</text>
        {[0, .25, .5, .75, 1].map(f => <g key={f}>
          <line x1="62" x2="518" y1={valueBottom - f * valueHeight} y2={valueBottom - f * valueHeight} stroke="#edf5ed"/>
          <text x="526" y={valueBottom + 4 - f * valueHeight}>{(min + (max - min) * f).toLocaleString('nl-BE', {notation: 'compact', maximumFractionDigits: 1})}</text>
          <line x1="62" x2="518" y1={countBottom - f * countHeight} y2={countBottom - f * countHeight} stroke="#edf0f7"/>
          <text x="56" y={countBottom + 4 - f * countHeight} textAnchor="end">{countMax * f}</text>
        </g>)}
        {months.map((value, index) => <rect data-series="count" key={value.month} x={x(index) - 10} y={countBottom - countHeight * value.total / countMax} width="20" height={countHeight * value.total / countMax} rx="2" fill={`url(#${gradient})`}/>)}
        <path data-series="value" d={path} fill="none" stroke="#54b954" strokeWidth="2.5"/>
        {months.map((value, index) => <g key={value.month}>
          {value.completeValue !== null ? <circle cx={x(index)} cy={y(value.completeValue)} r="3" fill="white" stroke="#54b954" strokeWidth="2"/> : <text x={x(index)} y="74" textAnchor="middle">?</text>}
          <text x={x(index)} y="245" textAnchor="middle">{monthNames[index].slice(0, 3)}</text>
          <rect x={x(index) - 18} y="25" width="36" height="225" fill="transparent" tabIndex={0} role="button" aria-label={monthlyTooltip(value)} aria-describedby={active === index ? tooltipId : undefined} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onClick={() => setActive(index)} onKeyDown={event => {if (event.key === 'Escape') setActive(null); if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); setActive(index);}}}><title>{monthlyTooltip(value)}</title></rect>
        </g>)}
      </svg></div>
      <div className="offer-monthly-tooltip" id={tooltipId} role="status">{active === null ? 'Beweeg over een maand of selecteer een maand voor details.' : monthlyTooltip(months[active])}</div>
    </> : <p>Geen offertes met een geldige Plenion-verzenddatum beschikbaar.</p>}
    <p className="offer-footnote">Waarde bovenaan (rechter as), aantallen onderaan (linker as); elke reeks heeft een eigen nul-as en schaal. Verzendmaand uit Plenion · dezelfde offertes voor aantal en waarde · huidige calculatieprijs excl. btw. Bij ontbrekende bedragen wordt de groene lijn onderbroken; de tooltip toont de bekende deelsom.</p>
    <p className="offer-footnote">{unknownCount} verstuurde/gewonnen offertes zonder geldige verzenddatum · {estimatedCount} syncwaarnemingen uitgesloten (werkelijke verzendmaand onbekend). Deze aantallen betreffen alle jaren binnen de bedrijfsselectie.</p>
    <p className="offer-footnote">Volgt de bedrijfsselectie bovenaan, inclusief Alle bedrijven met bestaande rechten. Het jaar hierboven geldt alleen voor deze grafiek; aanmaakperiode en huidige statusfilter gelden voor de overige cijfers.</p>
  </section>;
}
