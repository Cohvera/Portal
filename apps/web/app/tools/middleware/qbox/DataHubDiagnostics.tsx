import {useRef} from 'react';
import {DataHubIndicators} from '../../QboxConnectionIndicators';
import {monitorTime,type dataHubDiagnostics} from '../../../../lib/qbox-monitor';

export function DataHubDiagnostics({diagnostics,error}:{diagnostics:NonNullable<ReturnType<typeof dataHubDiagnostics>>;error:string}) {
 const dialog=useRef<HTMLDialogElement>(null);
 const {imported}=diagnostics;
 return <section className="card qbox-connection-summary" aria-label="Status van de DataHub-import">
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
     <dl>
      <dt>Laatste upload naar Portal</dt><dd>{monitorTime(imported.receivedAt)}</dd>
      <dt>Tijdstip van de Plenion-bronstand</dt><dd>{monitorTime(imported.sourceObservedAt)}</dd>
      <dt>Geïmporteerde hoofdprojecten</dt><dd>{imported.projectCount}</dd>
     </dl>
     <p>Deze status is gebaseerd op de laatst ontvangen import. De DataHub-connector schrijft fouten in zijn eigen log.</p>
     <details><summary>Log bekijken op de machine met de DataHub-connector</summary>
      <pre><code>sudo journalctl -u cohvera-qbox.service -n 40 --no-pager</code></pre>
     </details>
    </section>
   </div>
  </dialog>
 </section>;
}
