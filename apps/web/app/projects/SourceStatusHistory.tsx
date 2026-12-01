import type {SourceStatusEvent} from '../../lib/projects';
import {formatProjectDate} from '../../lib/project-overview';
const observed=(value:string)=>new Date(value).toLocaleString('nl-BE',{timeZone:'Europe/Brussels'});
export function SourceStatusHistory({events,recordId}:{events?:SourceStatusEvent[];recordId?:string|null}) {
  const rows=(events??[]).filter(event=>event.sourceRecordId===recordId);
  return <details className="offer-status-history"><summary>Statusgeschiedenis ({rows.length})</summary>
    {!rows.length ? <p>Nog geen statusgeschiedenis geregistreerd. De registratie begint bij de eerstvolgende succesvolle Q-box-sync; oudere overgangen worden niet gereconstrueerd.</p> : <ol>{rows.map((event,index)=><li key={event.id??index}>
      <strong>{event.kind==='baseline'?'Eerste geregistreerde bronstand: ':`${event.fromStatusCode || '?'} → `}{event.statusCode} · {event.statusLabel || 'Omschrijving niet ontvangen'}</strong>
      {event.sourceChangedAt && <p>Plenion-statusdatum: {formatProjectDate(event.sourceChangedAt)}{event.sourceChangedAt.includes('T')?` ${event.sourceChangedAt.split('T')[1]} (brontijd)`:''}</p>}
      <p>{event.kind==='baseline'?'Bronstand ontvangen':'Wijziging waargenomen'}: {observed(event.observedAt)} (Brussel)</p>
      {event.kind==='transition' && !event.sourceChangedAt && <p>Exacte wijzigingsdatum niet aangeleverd.{event.previousObservedAt?` Gewijzigd tussen de bronstanden van ${observed(event.previousObservedAt)} en ${observed(event.observedAt)}.`:''}</p>}
    </li>)}</ol>}
  </details>;
}
