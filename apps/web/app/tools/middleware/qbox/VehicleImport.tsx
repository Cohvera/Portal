import Link from 'next/link';
import {monitorTime,type VehicleImport as VehicleImportData} from '../../../../lib/qbox-monitor';
import {fleetPublication,inspection,sortInspectionVehicles,tvToday} from '../../../../lib/tv';

const publicationLabels = {
 current:'Beschikbaar op tv',
 missing:'Geen voertuiglijst ontvangen',
 stale:'Bronstand verouderd',
 'different-snapshot':'Wacht op bijpassende projectimport',
};

export function VehicleImport({data,snapshotId,error,canManage}:{
 data:VehicleImportData;snapshotId?:string|null;error:string;canManage:boolean;
}) {
 const now=Date.now();
 const day=tvToday(now);
 const imported=sortInspectionVehicles(data.fleet?.vehicles??[]);
 const publication=fleetPublication(data.fleet,snapshotId,now);
 const status=error?'Status tijdelijk onbekend':data.managedInPortal?'Tv gebruikt de Portal-lijst':publicationLabels[publication];
 const tone=error?'unknown':data.managedInPortal?'unknown':publication==='current'?'healthy':publication==='missing'?'unknown':'stale';
 const vehicles=imported.map(vehicle=>({...vehicle,inspection:inspection(vehicle.next_inspection,day)}));
 const attention=vehicles.filter(vehicle=>vehicle.inspection.color!=='green').length;
 return <section className="card qbox-import-panel" aria-labelledby="qbox-vehicle-import-title">
  <header className="qbox-import-heading">
   <div><h2 id="qbox-vehicle-import-title">Voertuigenimport</h2><p className="muted">De laatst ontvangen voertuiglijst uit de DataHub-koppeling.</p></div>
   <span className={`qbox-state qbox-state-${tone}`}>{status}</span>
  </header>
  <dl className="qbox-import-metrics">
   <div><dt>Ontvangen voertuigen</dt><dd>{data.fleet?vehicles.length:'—'}</dd></div>
   <div><dt>Keuring vraagt aandacht</dt><dd>{data.fleet?attention:'—'}</dd></div>
   <div><dt>Laatste tv-upload</dt><dd>{monitorTime(data.receivedAt)}</dd></div>
  </dl>
  {data.fleet?<p className="qbox-import-note">Voertuigenbronstand {monitorTime(data.fleet.source_observed_at)}</p>
   :<p className="qbox-import-note">{data.receivedAt?'De laatste tv-upload bevatte geen voertuiglijst.':'Zodra de connector een voertuiglijst uploadt, verschijnt ze hier.'}</p>}
  {vehicles.length>0&&<ul className="qbox-vehicle-list" aria-label="Ontvangen voertuigen">
   {vehicles.map(vehicle=><li key={vehicle.source_id}>
    <div><strong>{vehicle.plate}</strong>{vehicle.name&&<span>{vehicle.name}</span>}</div>
    <div>
     {vehicle.next_inspection&&<time dateTime={vehicle.next_inspection}>{vehicle.next_inspection.split('-').reverse().join('/')}</time>}
     <span className={`qbox-inspection qbox-inspection-${vehicle.inspection.color}`}><i aria-hidden="true"/>{vehicle.inspection.label}</span>
    </div>
   </li>)}
  </ul>}
  {data.fleet&&vehicles.length===0&&<p className="qbox-import-note">De ontvangen lijst is leeg.</p>}
  <footer className="qbox-import-links">
   <Link href="/projects/tv">Naar het tv-scherm →</Link>
   {canManage&&<Link href="/tools/middleware/vehicle-inspections">Voertuigen beheren →</Link>}
  </footer>
 </section>;
}
