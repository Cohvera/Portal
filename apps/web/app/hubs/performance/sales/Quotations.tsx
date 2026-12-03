"use client";
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {useCompany} from '../../../PortalShell';
import {useProjects} from '../../../../lib/projects';
import {isOpenQuotation, quotationData, quotationDashboard, quotationCountdown, quotationAge, projectQuotationTiming, salesStages, type SalesStage, type QuotationRow} from '../../../../lib/sales-quotations';
import {OfferDonut, monthNames, stageColors} from './QuotationCharts';
import MonthlyQuotationChart from './MonthlyQuotationChart';
import {SourceStatusHistory} from '../../../projects/SourceStatusHistory';
import {buildSalesBoardReport} from '../../../../lib/sales-board-report';
import {ALL_COMPANIES} from '../../../../lib/project-companies';
import {formatProjectDate} from '../../../../lib/project-overview';

export default function Quotations() {
  const {can} = useCompany();
  return can('projects.read') ? <QuotationRecords /> : <p role="alert">Je hebt geen toegang tot projectgegevens voor deze selectie.</p>;
}
function QuotationRecords() {
  const {projects, loading, error, refresh, setError} = useProjects();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState('');
  return <QuotationState projects={projects} loading={loading || retrying} error={retryError || error} retry={async () => {
    setRetrying(true); setRetryError('');
    try { await refresh(); setError(''); } catch (e) { setRetryError((e as Error).message); }
    finally { setRetrying(false); }
  }} />;
}
export function QuotationState({projects, loading, error, retry}: {projects: Parameters<typeof quotationData>[0]; loading: boolean; error: string; retry: () => void}) {
  if (loading) return <p role="status">Offertegegevens laden…</p>;
  if (error) return <div role="alert"><p>Offertegegevens konden niet volledig worden geladen. {error}</p><button className="secondary-button" onClick={retry}>Opnieuw proberen</button></div>;
  return <QuotationContent projects={projects} />;
}
const days = (value: number | null) => value === null ? 'Niet beschikbaar' : value.toLocaleString('nl-BE', {maximumFractionDigits: 1}) + ' dagen';
const date = (value: string | null) => value ? formatProjectDate(value) : 'Niet beschikbaar';
const money = (value: number | null) => value === null ? 'Niet beschikbaar' : value.toLocaleString('nl-BE', {style: 'currency', currency: 'EUR'});
function MetricIcon({kind}: {kind: number}) {
  return <span className="offer-metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="5" y="3" width="14" height="18" rx="3"/>{kind === 4 ? <><circle cx="12" cy="12" r="5"/><path d="M12 9v3l2 1"/></> : <><path d="M8 8h8M8 12h8M8 16h5"/>{kind === 3 && <path d="m14 16 2 2 4-5"/>}</>}</svg></span>;
}
function OfferDetails({rows, today}: {rows: QuotationRow[]; today:string|null}) {
  return <ul className="offer-parts">{rows.map(row => <li key={row.key}>
    <div className="offer-part-title"><strong>{row.document.number} · {row.document.name || row.document.description || 'Naam niet ontvangen'}</strong><span className="offer-badge" style={{borderColor: stageColors[row.stage], color: stageColors[row.stage]}}>{row.stage}</span></div>
    <p>{row.project.companyName || row.project.companyCode} · {row.project.name}</p>
    {row.document.description && row.document.description !== row.document.name && <p>{row.document.description}</p>}
    <dl><div><dt>Aangemaakt</dt><dd>{date(row.startedAt)}</dd></div><div><dt>Verstuurd{row.slaBasis==='sync'?' (syncwaarneming)':''}</dt><dd>{date(row.sentAt)}</dd></div><div><dt>SLA · kalenderdagen</dt><dd>{row.slaBasis==='sync'?'≈ ':''}{days(row.slaDays)}</dd></div><div><dt>Offertedeadline{row.deadlineOrigin==='project'?' (project)':''}</dt><dd>{row.deadlineAt ? date(row.deadlineAt) : 'Niet ingesteld'}</dd></div><div><dt>Prijs calculatie project</dt><dd>{money(row.priceCents === null ? null : row.priceCents / 100)}</dd></div></dl>
    <div className="offer-timing"><span className="offer-age">{quotationAge(row.startedAt,today,isOpenQuotation(row.stage)).ageLabel}</span><Deadline row={row} today={today}/></div>
    <SourceStatusHistory events={row.project.sourceStatusEvents} recordId={row.document.sourceId}/>
    <small>Bronstatus: {row.document.statusLabel || row.document.statusCode} · Versie {row.document.versionNumber || 'onbekend'}</small>
  </li>)}</ul>;
}
function Deadline({row,today}:{row:QuotationRow;today:string|null}) {
  const clock=quotationCountdown(row.deadlineAt,row.stage,today);
  return <span className={'offer-deadline offer-deadline-'+clock.tone}><strong>{clock.label}</strong>{row.deadlineAt && <small>{row.deadlineOrigin==='project'?'Projectdeadline':'Offertedeadline'} · {date(row.deadlineAt)}</small>}{!row.deadlineAt && <small>Bronwaarde ontbreekt in de laatste import</small>}</span>;
}
function GroupTiming({project,rows,today}:{project:QuotationRow['project'];rows:QuotationRow[];today:string|null}) {
  const timing=projectQuotationTiming(project,rows,today);
  return <div className="offer-timing"><span className="offer-age"><strong>{timing.ageLabel}</strong><small>{timing.startOrigin}{timing.startedAt?' · '+date(timing.startedAt):''}</small></span><span className={'offer-deadline offer-deadline-'+timing.countdown.tone}><strong>{timing.countdown.label}</strong>{timing.deadlineAt && <small>{timing.deadlineOrigin} · {date(timing.deadlineAt)}</small>}</span></div>;
}
export function QuotationContent({projects}: {projects: Parameters<typeof quotationData>[0]}) {
  const {companyCode,companies}=useCompany();
  const [exporting,setExporting]=useState(false);
  const [exportError,setExportError]=useState('');
  const [today,setToday]=useState<string|null>(null);
  useEffect(()=>{
    const tick=()=>setToday(new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'}));
    tick(); const timer=setInterval(tick,60000); return ()=>clearInterval(timer);
  },[]);
  const data = quotationData(projects);
  const years = [...new Set(data.quotations.flatMap(row => row.startedAt ? [row.startedAt.slice(0, 4)] : []))].sort().reverse();
  const [chosenYear, setYear] = useState('');
  const [month, setMonth] = useState('all');
  const [status, setStatus] = useState<SalesStage | 'all'>('all');
  useEffect(() => {setStatus('all'); setPage(0);}, [companyCode]);
  const [page, setPage] = useState(0);
  const year = years.includes(chosenYear) ? chosenYear : years[0] ?? 'all';
  const period = year === 'all' ? 'Geen gedateerde offertes' : month === 'all' ? 'Jaar ' + year : monthNames[Number(month) - 1] + ' ' + year;
  const scope = period + (status === 'all' ? '' : ' · ' + status);
  const view = quotationDashboard(data, year, month, status);
  const statusView = quotationDashboard(data, year, month);
  const detailView = quotationDashboard(data, year, month, status === 'all' ? 'open' : status);
  const selectStatus = (stage: SalesStage) => {setStatus(stage); setPage(0);};
  const priceCoverage = `${view.pricedCount} van ${view.rows.length} offertes met bedrag · excl. btw`;
  const unknown = data.quotations.filter(row => !row.startedAt && (status === 'all' ? isOpenQuotation(row.stage) : row.stage === status));
  const pageSize = 12, pages = Math.ceil(detailView.groups.length / pageSize), safePage = Math.min(page, Math.max(0, pages - 1));
  const metrics = [
    {title: 'Offertewaarde (totaal)', value: money(view.totalValue), note: priceCoverage},
    {title: '# offertes / deeloffertes', value: view.rows.length.toLocaleString('nl-BE'), note: view.groups.length + ' projectgroepen'},
    {title: 'Gem. offertewaarde', value: money(view.averageValue), note: priceCoverage},
    {title: 'Offerteconversie', value: 'Niet beschikbaar', note: 'Huidige statussen binnen deze selectie'},
    {title: 'Gem. SLA naar verzending', value: (view.estimatedSlaSamples?'≈ ':'') + days(view.averageSla), note: view.slaSamples + ' meetbare offertes · ' + view.estimatedSlaSamples + ' syncwaarnemingen'},
  ];
  async function exportBoardReport() {
    if(exporting)return;
    setExporting(true);setExportError('');
    const company=companyCode===ALL_COMPANIES?'Alle bedrijven':companies.find(item=>item.code===companyCode)?.name || [...new Set(view.groups.map(group=>group.project.companyName||group.project.companyCode).filter(Boolean))].join(', ') || 'Geen bedrijfsgegevens';
    try {
      const snapshot=buildSalesBoardReport({projects,company,year,month,status,generatedAt:new Date()});
      const [{createSalesBoardPdf},{loadReportFonts}]=await Promise.all([import('../../../../lib/sales-board-pdf'),import('../../../../lib/operations-pdf')]);
      const fonts=await loadReportFonts();
      createSalesBoardPdf(snapshot,fonts).save(snapshot.filename);
    } catch(error) {setExportError(error instanceof Error?error.message:'Het boardrapport kon niet worden gemaakt. Probeer opnieuw.');}
    finally {setExporting(false);}
  }
  return <div className="offer-dashboard">
    <header className="offer-period-header"><div><p className="offer-eyebrow">OFFERTEPERFORMANCE</p><h2>{scope}</h2><p>Gebaseerd op Aangemaakt · huidige offertestatus · geïmporteerde Plenion-data</p></div><div className="offer-period-controls"><label>Jaar aanmaak<select value={year} disabled={!years.length} onChange={event => {setYear(event.target.value); setPage(0);}}>{years.length ? years.map(value => <option key={value}>{value}</option>) : <option value="all">Niet beschikbaar</option>}</select></label><label>Maand<select value={month} disabled={!years.length} onChange={event => {setMonth(event.target.value); setPage(0);}}><option value="all">Volledig jaar</option>{monthNames.map((name, index) => <option key={name} value={String(index + 1).padStart(2, '0')}>{name}</option>)}</select></label><label className="offer-status-control">Status<select aria-label="Status" value={status} onChange={event => {setStatus(event.target.value as SalesStage | 'all'); setPage(0);}}><option value="all">Open offertes (standaard)</option>{salesStages.map(stage => <option key={stage} value={stage}>{stage}</option>)}</select></label><button type="button" className="offer-export" disabled={exporting || !data.projects.length} aria-busy={exporting} onClick={()=>void exportBoardReport()}>{exporting?'PDF maken…':'Executive PDF exporteren'}</button></div></header>
    {exportError && <p className="offer-export-error" role="alert">{exportError}</p>}
    {!data.projects.length ? <p role="status">Geen geïmporteerde Plenion-projecten beschikbaar voor deze selectie.</p> : <>
      <section className="offer-metric-grid" aria-label={'Offertecijfers · ' + scope}>{metrics.map((metric, index) => <article className="sales-card offer-metric" key={metric.title}><MetricIcon kind={index}/><div><span>{metric.title}</span><strong className={metric.value === 'Niet beschikbaar' ? 'offer-unavailable' : ''}>{metric.value}</strong><small>{metric.note}</small></div></article>)}</section>
      {!view.rows.length && <p className="offer-empty" role="status">Geen actuele offertes met status 01, 02, 03, 04, 05, 06 of 07 voor deze periode en status.</p>}
      <div className="offer-chart-grid">
        <MonthlyQuotationChart key={JSON.stringify([year,month,status])} rows={view.rows} year={year} month={month} period={scope}/>
        <section className="sales-card"><div className="offer-panel-heading"><h2>Offertes per status</h2><span>{period}</span></div><OfferDonut counts={statusView.counts} total={statusView.rows.length} selected={status} onSelect={selectStatus}/><button type="button" className="secondary-button" onClick={() => {setStatus('all'); setPage(0);}}>Reset naar open offertes</button><p className="offer-footnote">01 in opmaak · 02 voltooid door calculator · 03 verstuurd · 04 verloren · 05/06/07 gewonnen</p></section>
      </div>
      <div className="offer-bottom-grid">
        <section className="sales-card"><div className="offer-panel-heading"><h2>Offertes en deeloffertes</h2><span>{scope}</span></div><p className="offer-footnote">Standaard alleen open offertes: In opmaak, Voltooid door calculator en Verstuurd. Kies een status in de grafiek of legende om die offertes te bekijken. Projecttiming omvat uitsluitend de geselecteerde offertes. Open een groep om de gekoppelde offertes en deeloffertes te bekijken. Elk document telt één keer. Een hoofdproject in offerteopmaak telt één keer mee zolang er geen actuele gekoppelde offerte is.</p>
          <p role="status">{detailView.rows.length} offertes in {detailView.groups.length} projectgroepen · {status === 'all' ? 'Open offertes' : status}</p><div className="offer-group-list" id="offer-details">{detailView.groups.slice(safePage * pageSize, (safePage + 1) * pageSize).map(group => <details className="offer-group" key={group.key}><summary><span><strong>{group.project.name}</strong><small>{group.project.companyName || group.project.companyCode} · {group.project.customer || 'Klant niet ontvangen'}</small></span><GroupTiming project={group.project} rows={group.rows} today={today}/><span className="offer-group-count">{group.rows.length} {group.rows.length === 1 ? 'offerte' : 'offertes / deeloffertes'}</span></summary><div className="offer-group-body"><p>Offertewaarde in selectie: <strong>{money(group.totalValue)}</strong> · {group.pricedCount} van {group.rows.length} met bedrag · excl. btw</p><Link href={'/projects/' + encodeURIComponent(group.project.id)}>Project openen →</Link><OfferDetails today={today} rows={group.rows}/></div></details>)}</div>
          {pages > 1 && <nav className="offer-pagination" aria-label="Projectgroepen"><button type="button" disabled={!safePage} onClick={() => setPage(safePage - 1)}>Vorige</button><span>Pagina {safePage + 1} van {pages}</span><button type="button" disabled={safePage + 1 >= pages} onClick={() => setPage(safePage + 1)}>Volgende</button></nav>}
        </section>
        <aside className="sales-card offer-sla"><div className="offer-panel-heading"><h2>SLA naar verzending</h2><span>{scope}</span></div><strong>{view.estimatedSlaSamples?'≈ ':''}{days(view.averageSla)}</strong><p>Aangemaakt → offerte verstuurd</p><div className="offer-sla-coverage">{view.slaSamples} van {view.rows.length} offertes meetbaar</div><p>Gemiddelde doorlooptijd in kalenderdagen, per offerte of deelofferte. Voor status 03 gebruiken we de statusdatum als verzenddatum.</p><p>Een bij sync vastgelegde verzending blijft ook bij latere statussen beschikbaar. Zonder Plenion-statusdatum gebruiken we de eerste sync die de overgang naar 03 ziet: die doorlooptijd is een benadering (≈). {view.estimatedSlaSamples} meetwaarden zijn op een syncwaarneming gebaseerd. Een eerste bronstand zonder verzenddatum bewijst geen verzendmoment. Er is geen SLA-norm ingesteld.</p></aside>
      </div>
      {unknown.length > 0 && <details className="sales-card offer-undated"><summary>{unknown.length} offertes zonder geldige datum ‘Aangemaakt’</summary><p>Deze offertes voldoen aan de gekozen status, maar vallen buiten de geselecteerde maand en het jaar en tellen niet mee in de bovenstaande cijfers.</p><OfferDetails today={today} rows={unknown}/></details>}
      <p className="offer-footnote">Alleen de huidige importselectie en toegankelijke bedrijven. Aangemaakt is het startmoment van de offerte. Huidige statussen, geen historische maandultimo-stand. Prijs calculatie project uit Plenion, exclusief btw. Totaal en gemiddelde gebruiken alleen ontvangen geldige bedragen binnen de gekozen periode en status; ontbrekende bedragen tellen niet als nul. Oude afgesloten versies tellen niet mee. Hoofdprojecten in offerteopmaak tellen alleen mee zonder actuele gekoppelde offerte, ook als die offerte buiten de gekozen periode of status valt.</p>
    </>}
  </div>;
}
