"use client";
import {isOdooCompany,odooCompanies} from '@cohvera/contracts';
import Link from 'next/link';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {useCompany} from '../../../PortalShell';
import {request} from '../../../../lib/projects';
import '../qbox/qbox.css';
import {RunDetails,type RunDetail} from './RunDetails';
import {StatusMappings} from './StatusMappings';
import './odoo.css';
type Status={configured:boolean;url:string;running:boolean;connection:null|{database:string;odooCompanyId:number;enabled:boolean;testedAt:string|null;lastSuccessAt:string|null;nextSyncAt:string|null;lastError:string|null};runs:{id:string;startedAt:string;finishedAt:string|null;preview:boolean;processed:number;conflicts:number;error:string|null;details:RunDetail[]|null}[];issues:{projectId:string;remoteId:number|null;issue:string}[]};
const time=(v:string|null)=>v?new Date(v).toLocaleString('nl-BE'):'Nog niet beschikbaar';
export default function OdooPage(){
 const {companyCode,can,canManageCatalog}=useCompany();
 if(!isOdooCompany(companyCode))return <main className="main"><h1>Odoo Enterprise</h1><p>Selecteer Warco, Q-Home of Tomme om de eigen bedrijfsgegevens en projecten te beheren.</p><Link href="/tools">Terug naar Middleware</Link></main>;
 if(!can('projects.read'))return <main className="main"><h1>Odoo</h1><p>Je hebt geen toegang tot deze koppeling.</p></main>;
 return <Dashboard key={companyCode} code={companyCode} manage={can('projects.manage')} admin={canManageCatalog}/>;
}
function Dashboard({code,manage,admin}:{code:string;manage:boolean;admin:boolean}){
 const [data,setData]=useState<Status|null>(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [mappingEditing,setMappingEditing]=useState(false);
 const base=`/api/companies/${encodeURIComponent(code)}/middleware/odoo`;
 const refresh=useCallback(async(signal?:AbortSignal)=>{
  try{const row=await request<Status>(base,{signal});if(!signal?.aborted){setData(row);setError('');}}
  catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Status ophalen mislukt.');}
 },[base]);
 useEffect(()=>{const abort=new AbortController();void refresh(abort.signal);const timer=setInterval(()=>void refresh(abort.signal),15000);return()=>{abort.abort();clearInterval(timer);};},[refresh]);
 async function action(name:string,body:unknown={}){
  setBusy(true);setError('');setMessage('');
  try{await request(base+'/'+name,{method:'POST',body:JSON.stringify(body)});setMessage(name==='test'?'Verbinding en bedrijfsrechten gecontroleerd.':name==='configure'?'Instellingen opgeslagen. Test nu de verbinding.':name==='automatic'?'Automatische synchronisatie aangepast.':'Gestart. Het resultaat verschijnt in het synchronisatielog.');await refresh();return true;}
  catch(e){setError(e instanceof Error?e.message:'Aanvraag mislukt.');return false;}finally{setBusy(false);}
 }
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,fields=new FormData(form);if(await action('configure',{database:fields.get('database'),companyId:Number(fields.get('companyId')),apiKey:fields.get('apiKey')}))(form.elements.namedItem('apiKey') as HTMLInputElement).value='';}
 const c=data?.connection,disabled=busy||!!data?.running;
 return <main className="main qbox-monitor">
  <nav className="qbox-navigation"><Link href="/tools">← Tools & Middleware</Link><Link href="/projects">Projecten →</Link></nav>
  <header className="section-heading qbox-heading"><div><p className="eyebrow">Middleware · {code}</p><h1>Odoo Enterprise · {isOdooCompany(code)?odooCompanies[code]:code}</h1><p>Projecten synchroniseren tussen Cohvera Portal en Odoo 20 Enterprise, in beide richtingen.</p></div><button className="qbox-action qbox-action-secondary" disabled={busy} onClick={()=>void refresh()}>Status vernieuwen</button></header>
  {error&&<div className="alert" role="alert">{error}</div>}{message&&<p role="status">{message}</p>}
  {!data?<p>Status ophalen…</p>:<>
   <section className="qbox-metrics">
    <article className="card"><h2>Verbinding</h2><strong>{!data.configured?'Server instellen':data.running?'Synchroniseren':c?.testedAt?'Getest':'Nog niet getest'}</strong><p>{data.url} · {c?.database||'Geen database ingesteld'}</p></article>
    <article className="card"><h2>Laatste volledige sync</h2><strong>{time(c?.lastSuccessAt??null)}</strong><p>Conflicten worden gemeld, zodat wijzigingen behouden blijven.</p></article>
    <article className="card"><h2>Automatisch</h2><strong>{c?.enabled?'Elke 15 minuten':'Uitgeschakeld'}</strong><p>Volgende poging: {c?.enabled?time(c.nextSyncAt):'Handmatig starten'}</p></article>
   </section>
   {c?.lastError&&<div className="alert" role="alert">{c.lastError}</div>}
   <section className="card"><h2>Eigen bedrijfsgegevens en projecten</h2><p><strong>{isOdooCompany(code)?odooCompanies[code]:code}</strong> gebruikt een eigen Odoo-bedrijfsnummer, verbinding en projectkoppelingen. Warco, Q-Home en Tomme blijven gescheiden, ook binnen dezelfde Enterprise-database.</p><p>Naam, klantnaam, verantwoordelijke, status en einddatum worden uitgewisseld. In Odoo staan de Portal-velden op het tabblad ‘Cohvera Portal’. De projectstatus bepaalt ook de echte Odoo-projectfase. Klant- en medewerkerrecords worden apart beheerd.</p><p>Bestaande Odoo-projecten komen alleen naar de Portal als ‘Synchroniseren met Cohvera’ is aangevinkt. Er worden geen projecten verwijderd. De eerste overdracht gebruikt vaste projectcodes; bestaande gelijknamige projecten worden niet automatisch samengevoegd.</p></section>
   {admin&&<section className="card"><h2>Verbinding instellen</h2>{!data.configured?<p>Stel de Odoo-versleutelingssleutel in op de Portal-server en herstart de API.</p>:<form className="task-form" onSubmit={save} key={`${c?.database}-${c?.odooCompanyId}`}>
    <fieldset disabled={disabled}><label>Odoo-databasenaam<input name="database" required maxLength={128} defaultValue={c?.database??''}/></label><label>Odoo-bedrijfsnummer voor {isOdooCompany(code)?odooCompanies[code]:code}<input name="companyId" type="number" min="1" step="1" required defaultValue={c?.odooCompanyId}/></label><label>Odoo-API-sleutel<input name="apiKey" type="password" autoComplete="new-password" required={!c} maxLength={4096} placeholder={c?'Leeg laten om huidige sleutel te behouden':''}/></label></fieldset><p>Installeer eerst de Cohvera-uitbreiding in Odoo en stel daar de bedrijfscode <strong>{code}</strong> in. Gebruik een integratiegebruiker met projectrechten en het recht ‘Cohvera Portal-synchronisatie’.</p><div className="qbox-actions"><button className="qbox-action qbox-action-primary" disabled={disabled}>Instellingen opslaan</button><button type="button" className="qbox-action qbox-action-secondary" disabled={disabled||!c} onClick={()=>void action('test')}>Verbinding testen</button></div>
   </form>}</section>}
   {c?.testedAt&&<StatusMappings key={`${code}-${c.database}-${c.odooCompanyId}-${c.testedAt}`} base={base} manage={manage} disabled={disabled} onSaved={refresh} onEditing={setMappingEditing}/>}
   {manage&&<section className="card"><h2>Synchroniseren</h2><p>Er wordt niet teruggeschreven naar Plenion of Teamleader. Hun bronstatus bepaalt de Odoo-fase via de ingestelde statusmapping. Bij eigen Portal- en Odoo-projecten werkt de status in beide richtingen.</p><p>Controleer eerst een proefcontrole. Die schrijft geen projectgegevens en toont bij een ingestelde mapping de huidige en voorgestelde Odoo-fase. Bij verschillende wijzigingen aan hetzelfde veld blijft het project staan tot de waarden aan beide kanten gelijk zijn gemaakt.</p><div className="qbox-actions"><button className="qbox-action qbox-action-secondary" disabled={disabled||mappingEditing||!c?.testedAt} onClick={()=>void action('preview')}>Proefcontrole</button><button className="qbox-action qbox-action-primary" disabled={disabled||mappingEditing||!c?.testedAt} onClick={()=>void action('sync')}>Nu synchroniseren</button>{admin&&<button className="qbox-action qbox-action-secondary" disabled={busy||mappingEditing||!c?.testedAt} onClick={()=>void action('automatic',{enabled:!c?.enabled})}>{c?.enabled?'Automatisch uitzetten':'Automatisch aanzetten'}</button>}</div></section>}
   {data.issues.length>0&&<section className="card"><h2>Projecten met een conflict</h2><ul>{data.issues.map(i=><li key={i.projectId}>Project {i.projectId} · Odoo {i.remoteId??'onbekend'}: {i.issue}</li>)}</ul></section>}
   <section className="card"><h2>Synchronisatielog</h2>{!data.runs.length?<p>Nog geen controles of synchronisaties uitgevoerd.</p>:<div className="qbox-table-scroll"><table><thead><tr><th>Gestart</th><th>Soort</th><th>Resultaat</th></tr></thead><tbody>{data.runs.map(r=><tr key={r.id}><td>{time(r.startedAt)}</td><td>{r.preview?'Proefcontrole':'Synchronisatie'}</td><td>{r.error||(!r.finishedAt?'Bezig of onderbroken':`${r.processed} verwerkt · ${r.conflicts} conflicten`)}<RunDetails details={r.details}/></td></tr>)}</tbody></table></div>}</section>
  </>}
 </main>;
}
