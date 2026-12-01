"use client";
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {useCompany} from '../../../PortalShell';
import {useProjects} from '../../../../lib/projects';
import {quotationData, quotationDashboard, quotationCountdown, salesStages, type SalesStage, type QuotationRow} from '../../../../lib/sales-quotations';
import {OfferBars, OfferDonut, monthNames, stageColors} from './QuotationCharts';
import {SourceStatusHistory} from '../../../projects/SourceStatusHistory';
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
function OfferDetails({rows, selectedKeys, today}: {rows: QuotationRow[]; selectedKeys?: Set<string>; today:string|null}) {
  return <ul className="offer-parts">{rows.map(row => <li key={row.key}>
    <div className="offer-part-title"><strong>{row.document.number} · {row.document.name || row.document.description || 'Naam niet ontvangen'}</strong><span className="offer-badge" style={{borderColor: stageColors[row.stage], color: stageColors[row.stage]}}>{row.stage}</span></div>
    <p>{row.project.companyName || row.project.companyCode} · {row.project.name}</p>
    {row.document.description && row.document.description !== row.document.name && <p>{row.document.description}</p>}
    <dl><div><dt>Aangemaakt</dt><dd>{date(row.startedAt)}</dd></div><div><dt>Verstuurd{row.slaBasis==='sync'?' (syncwaarneming)':''}</dt><dd>{date(row.sentAt)}</dd></div><div><dt>SLA · kalenderdagen</dt><dd>{row.slaBasis==='sync'?'≈ ':''}{days(row.slaDays)}</dd></div><div><dt>Prijs calculatie project</dt><dd>{money(row.priceCents === null ? null : row.priceCents / 100)}</dd></div></dl>
    <Deadline row={row} today={today}/>
    <SourceStatusHistory events={row.project.sourceStatusEvents} recordId={row.document.sourceId}/>
    {selectedKeys && !selectedKeys.has(row.key) && <p className="offer-outside">Buiten geselecteerde periode of status · niet meegeteld in de cijfers</p>}
    <small>Bronstatus: {row.document.statusLabel || row.document.statusCode} · Versie {row.document.versionNumber || 'onbekend'}</small>
  </li>)}</ul>;
}
function Deadline({row,today}:{row:QuotationRow;today:string|null}) {
  const clock=quotationCountdown(row.deadlineAt,row.stage,today);
  return <span className={'offer-deadline offer-deadline-'+clock.tone}><strong>{clock.label}</strong>{row.deadlineAt && <small>{row.deadlineOrigin==='project'?'Projectdeadline':'Offertedeadline'} · {date(row.deadlineAt)}</small>}</span>;
}
function GroupDeadline({rows,today}:{rows:QuotationRow[];today:string|null}) {
  const row=rows.filter(row=>row.deadlineAt && (row.stage==='In opmaak'||row.stage==='Voltooid door calculat…10498 tokens truncated…rts, part groups and SLA share the creation-date cohort', () => {
  const source={...project,sourceSeenAt:'2026-12-01T10:00:00Z',sourceDocuments:[
    {...document,sourceId:'a',statusCode:'03',dates:{created_date:'2026-11-20',status_date:'2026-11-25'}},
    {...document,sourceId:'b',statusCode:'03',dates:{created_date:'2026-11-23',status_date:'2026-11-30'}},
    {...document,sourceId:'c',statusCode:'07',dates:{created_date:'2026-11-24',status_date:'2026-11-30'}},
    {...document,sourceId:'d',statusCode:'03',dates:{created_date:'2026-10-01',status_date:'2026-10-31'}},
    {...document,sourceId:'unknown',statusCode:'03'},
  ]};
  const data=quotationData([source,{...source,id:'warco-root',companyCode:'WARCO',sourceDocuments:[{...document,sourceId:'a',dates:{created_date:'2025-11-01'}}]}]);
  const november=quotationDashboard(data,'2026','11');
  assert.equal(november.rows.length,3); assert.equal(november.groups.length,1); assert.equal(november.groups[0].rows.length,3);
  assert.equal(november.groups[0].allRows.length,5);
  assert.equal(november.counts.Gewonnen,1); assert.equal(november.counts.Verstuurd,2);
  assert.equal(november.averageSla,6); assert.equal(november.slaSamples,2);
  assert.equal(november.months.reduce((sum,bucket)=>sum+bucket.total,0),3);
  assert.equal(quotationDashboard(data,'2026','all').rows.length,4);
  assert.equal(quotationDashboard(data,'2025','11').groups[0].project.companyCode,'WARCO');
  assert.equal(quotationDashboard(data,'2026','12').averageSla,null);
  assert.equal(quotationDashboard(data,'2026','12').rows.length,0);
  assert.equal(data.undated,1);
});

test('status selection consistently filters totals, monthly chart, groups and SLA with year/month', () => {
  const data=quotationData([{...project,sourceSeenAt:'2026-12-01',sourceDocuments:[
    {...document,sourceId:'draft',statusCode:'01',dates:{created_date:'2026-11-01'}},
    {...document,sourceId:'calculator',statusCode:'02',dates:{created_date:'2026-11-01'}},
    {...document,sourceId:'sent',statusCode:'03',dates:{created_date:'2026-11-01',status_date:'2026-11-06'}},
    ...['05','06','07'].map(code=>({...document,sourceId:code,statusCode:code,dates:{created_date:'2026-11-02'}})),
    {...document,sourceId:'october',statusCode:'03',dates:{created_date:'2026-10-01',status_date:'2026-10-31'}},
    {...document,sourceId:'prior-year',statusCode:'03',dates:{created_date:'2025-11-01',status_date:'2025-11-30'}},
  ]}]);
  for(const [stage,expected] of [['In opmaak',1],['Voltooid door calculator',1],['Verstuurd',1],['Gewonnen',3]] as const) {
    const view=quotationDashboard(data,'2026','11',stage);
    assert.equal(view.rows.length,expected); assert.equal(view.counts[stage],expected);
    assert.equal(Object.values(view.counts).reduce((sum,n)=>sum+n,0),expected);
    assert.equal(view.months.length,1); assert.equal(view.months[0].month,'2026-11'); assert.equal(view.months[0].total,expected);
    assert.equal(view.groups[0].rows.length,expected); assert.equal(view.groups[0].allRows.length,8);
    assert.equal(view.averageSla,stage==='Verstuurd'?5:null);
    assert.equal(view.slaSamples,stage==='Verstuurd'?1:0);
  }
  assert.equal(quotationDashboard(data,'2026','11','all').rows.length,6);
  assert.equal(quotationDashboard(data,'2026','all','Verstuurd').rows.length,2);
  assert.equal(quotationDashboard(data,'2026','12','Gewonnen').rows.length,0);
});

test('offerte deadlines count calendar days and inherit an explicitly labelled project deadline',()=>{
  const root={...project,sourceRecordId:'root-record',sourceDates:{deadline:'2026-12-04'}};
  assert.deepEqual(quotationDeadline(root,document),{deadlineAt:'2026-12-04',deadlineOrigin:'project'});
  assert.deepEqual(quotationDeadline(root,{...document,dates:{deadline:'2026-12-03'}}),{deadlineAt:'2026-12-03',deadlineOrigin:'offerte'});
  assert.equal(quotationDeadline(root,{...document,dates:{deadline:'2026-02-30'}}).deadlineAt,null);
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-01').label,'Nog 3 dagen');
  assert.equal(quotationCountdown('2026-12-04','Voltooid door calculator','2026-12-03').label,'Nog 1 dag');
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-04').label,'Vandaag indienen');
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-05').label,'1 dag te laat');
  for(const stage of ['Verstuurd','Gewonnen'] as const)assert.equal(quotationCountdown('2026-12-04',stage,'2026-12-05').tone,'done');
  assert.equal(quotationCountdown(null,'In opmaak','2026-12-01').label,'Geen offertedeadline');
});
test('recorded source sending date survives 03 to won without using the later status date',()=>{
  const root={...project,sourceSeenAt:'2026-12-01',sourceStatusEvents:[{sourceRecordId:document.sourceId,recordNumber:'1',kind:'transition',fromStatusCode:'02',fromStatusLabel:'02',statusCode:'03',statusLabel:'03 - Verstuurd',sourceChangedAt:'2026-11-25',previousObservedAt:'2026-11-24T10:00:00Z',observedAt:'2026-11-26T10:00:00Z'}]};
  const won={...document,statusCode:'05',dates:{created_date:'2026-11-20',status_date:'2026-11-30'}};
  assert.deepEqual(quotationSla(root,won),{sentAt:'2026-11-25',slaDays:5,slaBasis:'source'});
  const estimated={...root,sourceStatusEvents:root.sourceStatusEvents.map(event=>({...event,sourceChangedAt:null}))};
  assert.deepEqual(quotationSla(estimated,won),{sentAt:'2026-11-26',slaDays:6,slaBasis:'sync'});
  const firstSeen={...estimated,sourceStatusEvents:estimated.sourceStatusEvents.map(event=>({...event,kind:'baseline',previousObservedAt:null}))};
  assert.equal(quotationSla(firstSeen,won).slaDays,null);
});

test('a rejected or stale source date in recorded history is not reused as an exact SLA fallback',()=>{
  const root={...project,sourceSeenAt:'2026-12-01',sourceStatusEvents:[{sourceRecordId:document.sourceId,recordNumber:'1',kind:'transition',fromStatusCode:'01',fromStatusLabel:'01',statusCode:'03',statusLabel:'03 - Verstuurd',sourceChangedAt:null,previousObservedAt:null,observedAt:'2026-12-01T10:00:00Z'}]};
  assert.equal(quotationSla(root,{...document,statusCode:'03',dates:{created_date:'2026-11-20',status_date:'2026-11-21'}}).slaDays,null);
});
