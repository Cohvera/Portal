import {useRef} from 'react';
import Link from 'next/link';
import {DataHubIndicators} from '../../QboxConnectionIndicators';
import {monitorTime,type dataHubDiagnostics} from '../../../../lib/qbox-monitor';

export function DataHubDiagnostics({diagnostics,error}:{diagnostics:NonNullable<ReturnType<typeof dataHubDiagnostics>>;error:string}) {
 const dialog=useRef<HTMLDialogElement>(null);
 const {imported,sourceState,uploadState}=diagnostics;
 const tone=error?'unknown':sourceState==='healthy'&&uploadState==='healthy'?'healthy':'stale';
 const status=error?'Status tijdelijk onbekend':sourceState==='stale'?'Bronstand niet actueel':uploadState==='stale'?'Geen recente import':'Import ontvangen';
 return <>
 <section className="card qbox-connection-summary" aria-label="Status van de DataHub-import">
  <DataHubIndicators diagnostics={diagnostics} statusText={error?'Status niet beschikbaar':undefined}/>
  <button className="qbox-action qbox-action-primary" type="button" aria-haspopup="dialog"
   onClick={()=>dialog.current?.showModal()}>Verbindingsdiagnose</button>
  <dialog ref={dialog} className="qbox-diagnostics-dialog" aria-labelledby="datahub-diagnostics-title">
   <header className="qbox-dialog-heading">
    <h2 id="datahub-diagnostics-title">Verbindingsdiagnose</h2>
    <button className="qbox-action qbox-action-secondary" type="button" onClick={()=>dialog.current?.close()}>Sluiten</button>
   </header>
   <div className="qbox-diagnostics">
    <section className="card qbox-link-card">
     <h3>Projectimport via DataHub</h3>
     <p>Deze status is gebaseerd op de laatst ontvangen import. De DataHub-connector schrijft fouten in zijn eigen log.</p>
     <details><summary>Log bekijken op de machine met de DataHub-connector</summary>
      <pre><code>sudo journalctl -u cohvera-qbox.service -n 40 --no-pager</code></pre>
     </details>
    </section>
   </div>
  </dialog>
 </section>
 <section className="card qbox-import-panel" aria-labelledby="datahub-project-import-title">
  <header className="qbox-import-heading">
   <div><h2 id="datahub-project-import-title">Projectimport</h2><p className="muted">De laatst ontvangen projecten uit Plenion via DataHub.</p></div>
   <span className={`qbox-state qbox-state-${tone}`}>{status}</span>
  </header>
  <dl className="qbox-import-metrics">
   <div><dt>Geïmporteerde hoofdprojecten</dt><dd>{imported.projectCount.toLocaleString('nl-BE')}</dd></div>
   <div><dt>Laatste projectimport</dt><dd><time dateTime={imported.receivedAt}>{monitorTime(imported.receivedAt)}</time></dd></div>
   <div><dt>Plenion-bronstand</dt><dd><time dateTime={imported.sourceObservedAt}>{monitorTime(imported.sourceObservedAt)}</time></dd></div>
  </dl>
  <p className="qbox-import-note"><strong>Projectselectie</strong> · DataHub levert alle huidige projectversies aan. Je kunt de weergave filteren in het projectenoverzicht.</p>
  <footer className="qbox-import-links"><Link href="/projects">Projecten bekijken →</Link></footer>
 </section>
 </>;
}
