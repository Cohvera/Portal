"use client";
import {useCallback,useEffect,useState} from 'react';
import type {OdooMappingOptions} from '@cohvera/contracts';
import {request} from '../../../../lib/projects';

export function StatusMappings({base,manage,disabled,onSaved,onEditing}:{base:string;manage:boolean;disabled:boolean;onSaved:()=>Promise<void>;onEditing:(editing:boolean)=>void}){
 const [data,setData]=useState<OdooMappingOptions|null>(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const load=useCallback(async(signal?:AbortSignal)=>{
  setBusy(true);setError('');
  try{const result=await request<OdooMappingOptions>(base+'/status-mappings',{signal});if(!signal?.aborted){setData(result);setDirty(false);}}
  catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Fasen ophalen is niet gelukt.');}
  finally{if(!signal?.aborted)setBusy(false);}
 },[base]);
 useEffect(()=>{const abort=new AbortController();void load(abort.signal);return()=>abort.abort();},[load]);
 useEffect(()=>{onEditing(dirty||busy);return()=>onEditing(false);},[dirty,busy,onEditing]);
 async function save(){
  if(!data)return;setBusy(true);setError('');setMessage('');
  try{
   await request(base+'/status-mappings',{method:'POST',body:JSON.stringify({mode:data.mode,revision:data.revision,rows:data.rows.map(({source,key,stageId})=>({source,key,stageId}))})});
   setMessage('Mapping opgeslagen. Automatische synchronisatie is gepauzeerd. Voer nu een proefcontrole uit en controleer de voorgestelde fasen voordat je synchroniseert.');
   await load();await onSaved();
  }catch(e){setError(e instanceof Error?e.message:'Mapping opslaan is niet gelukt.');}finally{setBusy(false);}
 }
 const locked=disabled||busy||!manage;
 return <section className="card odoo-status-mapping"><h2>Statusmapping naar Odoo</h2>
  <p>Koppel de projectstatussen uit Plenion en Teamleader aan de Odoo-projectfasen van dit bedrijf. Verschillende bronstatussen mogen dezelfde Odoo-fase gebruiken. Er wordt niets teruggeschreven naar Plenion of Teamleader.</p>
  {error&&<p role="alert" className="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  <div className="qbox-actions"><button type="button" className="qbox-action qbox-action-secondary" disabled={disabled||busy} onClick={()=>{setMessage('');void load();}}>{dirty?'Wijzigingen verwerpen en vernieuwen':'Bronstatussen en Odoo-fasen ophalen'}</button></div>
  {data&&<>
   <label>Fasen bepalen <select aria-label="Fasen bepalen" disabled={locked} value={data.mode} onChange={e=>{setData({...data,mode:e.target.value as OdooMappingOptions['mode']});setDirty(true);setMessage('');}}><option value="automatic">Automatisch op basis van statusnaam</option><option value="manual">Mijn mapping gebruiken</option></select></label>
   <p>{data.mode==='manual'?'De gekozen mapping bepaalt ook voor bestaande projecten de Odoo-fase, zelfs als die nu anders is. Een bronstatus zonder geldige mapping wordt overgeslagen en gemeld.':'De connector zoekt of maakt een Odoo-fase met dezelfde statusnaam. Afwijkende Odoo-fasen worden als conflict gemeld.'}</p>
   {!data.rows.length?<p>Er zijn nog geen projectstatussen uit Plenion of Teamleader voor dit bedrijf.</p>:<div className="qbox-table-scroll"><table><thead><tr><th>Bron</th><th>Projectstatus</th><th>Projecten</th><th>Odoo-projectfase</th></tr></thead><tbody>{data.rows.map((row,index)=><tr key={JSON.stringify([row.source,row.key])}>
    <td>{row.source}</td><td>{row.label}<br/><small>{row.key.startsWith('id:')?'Bron-ID: '+row.key.slice(3):row.code?'Broncode: '+row.code:'Geen broncode beschikbaar'}</small></td><td>{row.count}</td>
    <td><select aria-label={`Odoo-fase voor ${row.source}: ${row.label}`} disabled={locked||data.mode!=='manual'} value={row.stageId??''} onChange={e=>{const stageId=e.target.value?Number(e.target.value):null;setData({...data,rows:data.rows.map((r,i)=>i===index?{...r,stageId}:r)});setDirty(true);setMessage('');}}>
     <option value="">Geen mapping — overslaan</option>
     {row.stageId&&!data.stages.some(s=>s.id===row.stageId)&&<option value={row.stageId} disabled>{row.stageName||row.stageId} (niet beschikbaar)</option>}
     {data.stages.map(stage=><option key={stage.id} value={stage.id} disabled={stage.hasEmailTemplate}>{stage.name} · #{stage.id}{stage.companyId===null?' · gedeeld':''}{stage.fold?' · ingeklapt':''}{stage.hasEmailTemplate?' · automatische e-mail (geblokkeerd)':''}</option>)}
    </select></td></tr>)}</tbody></table></div>}
   {manage&&<div className="qbox-actions"><button type="button" className="qbox-action qbox-action-primary" disabled={locked||!dirty} onClick={()=>void save()}>Mapping opslaan en automatische sync pauzeren</button></div>}
   {dirty&&<p role="status">Je hebt nog niet opgeslagen wijzigingen. Sla de mapping op voordat je een proefcontrole of synchronisatie start.</p>}
  </>}
 </section>;
}
