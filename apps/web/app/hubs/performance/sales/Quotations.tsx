"use client";
import Link from 'next/link';
import {useState} from 'react';
import {useCompany} from '../../../PortalShell';
import {useProjects} from '../../../../lib/projects';
import {quotationData, salesStages} from '../../../../lib/sales-quotations';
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
export function QuotationContent({projects}: {projects: Parameters<typeof quotationData>[0]}) {
  const data = quotationData(projects);
  const count = (stage: typeof salesStages[number]) => data.quotations.filter(row => row.stage === stage).length;
  const date = (value: string | null) => value ? formatProjectDate(value) : 'Niet beschikbaar';
  const monthLabel = (month: string) => new Date(month + '-01T00:00:00Z').toLocaleDateString('nl-BE', {month: 'long', year: 'numeric', timeZone: 'UTC'});
  return <>
    <p className="sales-source">Geïmporteerde Plenion-gegevens · Alleen de huidige projectselectie en toegankelijke bedrijven. Dit overzicht is geen volledige offertehistoriek.</p>
    <p>01: in opmaak · 02: voltooid door calculator · 03: verstuurd · 05/06/07: gewonnen. Alleen deze statussen tellen mee. Projectmappen en historische documentversies worden niet als extra offerte geteld.</p>
    <p>De brondatum ‘Aangemaakt’ is het startmoment van de offerte en bepaalt de maand in de statistieken. De fase is de huidige status, geen historische status op het einde van die maand.</p>
    {data.projects.length === 0 ? <p role="status">Geen geïmporteerde Plenion-projecten beschikbaar voor deze selectie.</p> : <>
      <section className="sales-metrics" aria-label="Offertes per fase">
        {salesStages.map(stage => <article className="sales-card" key={stage}><span>{stage}</span><strong>{count(stage)}</strong></article>)}
      </section>
      <section className="sales-card sales-records"><h2>Offertes per aanmaakmaand</h2>
        <p>Totaal: <strong>{data.quotations.length}</strong> offertes. Zonder geldige datum ‘Aangemaakt’: <strong>{data.undated}</strong> — zichtbaar in de lijst, niet aan een maand toegewezen.</p>
        {data.months.length ? <div className="sales-table"><table><thead><tr><th scope="col">Maand aangemaakt</th>{salesStages.map(stage => <th scope="col" key={stage}>{stage}</th>)}<th scope="col">Totaal</th></tr></thead><tbody>{data.months.map(bucket => <tr key={bucket.month}><th scope="row">{monthLabel(bucket.month)}</th>{salesStages.map(stage => <td key={stage}>{bucket.counts[stage]}</td>)}<td>{bucket.total}</td></tr>)}</tbody></table></div> : <p role="status">Geen offertes met een geldige aanmaakdatum beschikbaar voor de maandstatistieken.</p>}
      </section>
      <section className="sales-card sales-records"><h2>Offertes</h2>{!data.quotations.length ? <p role="status">Geen actuele offertes met status 01, 02, 03, 05, 06 of 07 ontvangen.</p> : <div className="sales-table"><table><thead><tr>{['Bedrijf','Project','Offerte','Fase','Bronstatus','Aangemaakt','Bedrag'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{data.quotations.map(({key, project, document, stage, startedAt}) => <tr key={key}>
        <td>{project.companyName || project.companyCode}</td><td><Link href={'/projects/' + encodeURIComponent(project.id)}>{project.name}</Link></td><td>{document.number} · {document.name || document.description || 'Naam niet ontvangen'}</td><td>{stage}</td><td>{document.statusLabel || document.statusCode}</td><td>{date(startedAt)}</td><td>Niet beschikbaar</td>
      </tr>)}</tbody></table></div>}</section>
    </>}
  </>;
}
