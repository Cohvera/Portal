import type {connectionDiagnostics,dataHubDiagnostics} from '../../lib/qbox-monitor';
import './qbox-connection-indicators.css';

export const pollLabels = {unknown:'Nog geen contact',healthy:'Qbox haalt aanvragen op',stale:'Geen recente controle',error:'Ophalen mislukt'};
export const hfsqlLabels = {unknown:'Nog geen resultaat',healthy:'HFSQL bereikbaar',stale:'Geen recente meting',error:'HFSQL-stap mislukt'};

type ConnectionStates = Pick<ReturnType<typeof connectionDiagnostics>, 'pollState' | 'hfsqlState'>;
type Indicator = {name:string;state:ConnectionStates['pollState'];label:string};

export function QboxConnectionIndicators({pollState,hfsqlState,statusText}: ConnectionStates & {statusText?: string}) {
 return <Indicators statusText={statusText} connections={[
  {name:'Portal ↔ Qbox',state:pollState,label:pollLabels[pollState]},
  {name:'Qbox → HFSQL',state:hfsqlState,label:hfsqlLabels[hfsqlState]},
 ]}/>;
}

export function DataHubIndicators({diagnostics,statusText}:{diagnostics:NonNullable<ReturnType<typeof dataHubDiagnostics>>;statusText?:string}) {
 const {uploadState,sourceState}=diagnostics;
 return <Indicators statusText={statusText} connections={[
  {name:'DataHub → Portal',state:uploadState,label:uploadState==='healthy'?'Projectimport ontvangen':'Laatste import ouder dan 24 uur'},
  {name:'Plenion-bronstand',state:sourceState,label:sourceState==='healthy'?'Bronstand actueel':'Bronstand verouderd of tijdstip ongeldig'},
 ]}/>;
}

function Indicators({connections,statusText}:{connections:Indicator[];statusText?:string}) {
 return <ul className="qbox-connection-indicators" aria-label="Verbindingsstatus">
  {connections.map(({name,state,label}) => <li key={name}>
   <span className={`qbox-status-dot qbox-status-dot-${statusText?'unknown':state}`} aria-hidden="true"/>
   <div><strong>{name}</strong><small>{statusText ?? label}</small></div>
  </li>)}
 </ul>;
}
