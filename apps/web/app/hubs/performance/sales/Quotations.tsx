"use client";
import Link from 'next/link';
import {useState} from 'react';
import {useCompany} from '../../../PortalShell';
import {useProjects} from '../../../../lib/projects';
import {quotationData, salesStage} from '../../../../lib/sales-quotations';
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
  const counts = new Map<string, number>();
  for (const row of data.quotations) counts.set(row.stage, (counts.get(row.stage) ?? 0) + 1);
  const date = (value?: string | null) => formatProjectDate(value) === 'Niet bekend' ? 'Niet beschikbaar' : formatProjectDate(value);
  return <>
    <p className="sales-source">Geïmporteerde Plenion-gegevens · Alleen de huidige projectselectie en toegankelijke bedrijven. Dit overzicht is geen volledige offertehistoriek.</p>
    <p>Projectmappen tellen niet mee als offertes. Alleen actuele documenten met een herkenbare offerte- of calculatiestatus of documentsoort tellen mee. Andere gekoppelde records blijven zichtbaar. Een order- of uitvoeringsstatus bewijst geen gewonnen offerte.</p>
    {data.projects.length === 0 ? <p role="status">Geen geïmporteerde Plenion-projecten beschikbaar voor deze selectie.</p> : <>
      <section className="sales-metrics" aria-label="Offertegegevens">
        {[["Herkenbare offertedocumenten", String(data.quotations.length)], ["Projectmappen (apart)", String(data.projects.length)], ["Offertewaarde", "Niet beschikbaar"], ["Conversie / doorlooptijd", "Niet beschikbaar"]].map(([label, value]) => <article className="sales-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </section>
      <section className="sales-card sales-records"><h2>Offertedocumenten per bronfase</h2>{counts.size ? <ul>{[...counts].map(([stage, count]) => <li key={stage}>{stage}: <strong>{count}</strong></li>)}</ul> : <p role="status">Geen herkenbare actuele offertedocumenten ontvangen.</p>}<p>Bedragen, conversie en doorlooptijden zijn niet betrouwbaar beschikbaar in het bestaande importschema. Administratieve afsluiting (Uit WIP) bepaalt geen verkoopresultaat.</p></section>
      <section className="sales-card sales-records"><h2>Actuele gekoppelde documenten</h2>{!data.documents.length ? <p role="status">Geen actuele gekoppelde documenten ontvangen.</p> : <div className="sales-table"><table><thead><tr>{['Bedrijf','Project','Document','Herkenning','Bronstatus','Bron-ID / code','Soort / versie','Documentdatum','Bedrag'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{data.documents.map(({key, project, document, quotation}) => <tr key={key}>
        <td>{project.companyName || project.companyCode}</td><td><Link href={`/projects/${encodeURIComponent(project.id)}`}>{project.name}</Link></td><td>{document.number} · {document.name || document.description || 'Naam niet ontvangen'}</td><td>{quotation ? 'Offerte / calculatie' : 'Niet vastgesteld'}</td><td>{document.statusLabel || 'Niet beschikbaar'}</td><td>{document.statusId || '—'} / {document.statusCode || '—'}</td><td>{document.documentType || '—'} / {document.versionNumber || '—'}</td><td>{date(document.dates?.document_date)}</td><td>Niet beschikbaar</td>
      </tr>)}</tbody></table></div>}</section>
      <section className="sales-card sales-records"><h2>Projectmappen — afzonderlijk van offertes</h2><div className="sales-table"><table><thead><tr>{['Bedrijf','Project','Bronstatus','Commerciële fase','Status-ID','Aangemaakt in Plenion'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{data.projects.map(project => <tr key={`${project.companyCode}:${project.id}`}><td>{project.companyName || project.companyCode}</td><td><Link href={`/projects/${encodeURIComponent(project.id)}`}>{project.name}</Link></td><td>{project.sourceStatusLabel || 'Niet beschikbaar'}</td><td>{salesStage(project.sourceStatusLabel || '', project.sourceExtraFields?.STAT)}</td><td>{project.sourceExtraFields?.STAT || 'Niet beschikbaar'}</td><td>{date(project.sourceDates?.created_date)}</td></tr>)}</tbody></table></div></section>
    </>}
  </>;
}
