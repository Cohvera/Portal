"use client";

import {useState} from 'react';
import {request} from '../../../../lib/projects';
import type {Monitor,ProjectSelection} from '../../../../lib/qbox-monitor';
import {StatusPicker,type StatusOption} from './StatusPicker';

const allProjects:ProjectSelection={statusCodes:[],outOfWip:'any'};
const wipLabels={any:'Alle projecten',off:'Uit WIP staat uit',on:'Uit WIP staat aan'};
const relationshipLabels={any:'Alle relaties',prospect:'Alleen prospecten',customer:'Alleen klanten'};

export function ColumnSettings({data,companyCode,canManage,onSaved}:{data:Monitor;companyCode:string;canManage:boolean;onSaved:()=>void}){
 const config=data.configuration;
 const [saved,setSaved]=useState<{revision:number;filter:ProjectSelection|null;columns:string[]}|null>(null);
 const savedFilter=(saved?saved.filter:config?.projectFilter)??allProjects;
 const savedColumns=saved?.columns??config?.selectedColumns??[];
 const revision=saved?.revision??config?.revision;
 const [draft,setDraft]=useState<ProjectSelection>(savedFilter);
 const [selected,setSelected]=useState(savedColumns);
 const [statusMode,setStatusMode]=useState(draft.statusCodes.length||draft.statusIds?.length?'selected':'all');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState<{text:string;error?:boolean}|null>(null);
 const [major,minor]=(config?.readerVersion??'').split('.').map(Number);
 const supportsFilters=major>3||(major===3&&minor>=3);
 const supportsRelationship=major>3||(major===3&&minor>=5);
 const supportsStatusIds=major>3||(major===3&&minor>=7);
 const statuses=config?.availableStatuses??[];
 const hasStatusIds=supportsStatusIds&&statuses.length>0&&statuses.every(status=>status.id);
 const useIds=!!draft.statusIds?.length||(hasStatusIds&&draft.statusCodes.every(code=>statuses.some(status=>status.code===code)));
 const optionsByKey=new Map<string,StatusOption>();
 for(const status of statuses){
  const key=useIds?status.id:status.code;
  if(!key)continue;
  const previous=optionsByKey.get(key);
  optionsByKey.set(key,{
   key,code:status.code,id:useIds?status.id:undefined,
   label:previous&&previous.label!==status.label?`${previous.label} / ${status.label}`:status.label,
  });
 }
 const options=[...optionsByKey.values()].sort((a,b)=>a.code.localeCompare(b.code,'nl-BE',{numeric:true})||a.label.localeCompare(b.label,'nl-BE'));
 const selectedStatuses=useIds
  ? draft.statusIds??options.filter(option=>draft.statusCodes.includes(option.code)).map(option=>option.key)
  : draft.statusCodes;
 const relationship=draft.relationshipType??'any';
 const available=new Set(config?.schemaColumns.map(column=>column.toLowerCase()));
 const relationshipAvailable={any:true,prospect:available.has('idprospect'),customer:available.has('klcleunik')};
 const changed=JSON.stringify(draft)!==JSON.stringify(savedFilter)||statusMode==='selected'&&!selectedStatuses.length
  ||JSON.stringify([...selected].sort())!==JSON.stringify([...savedColumns].sort());
 const groups=[...new Set(data.extraColumns.map(column=>column.group))];
 const statusIssue=statusMode==='all'?'':!selectedStatuses.length?'Vink minstens één status aan of kies Alle statussen.'
  :selectedStatuses.length>100?'Kies maximaal 100 statussen of kies Alle statussen.'
  :selectedStatuses.some(key=>!optionsByKey.has(key))?'Vink de ontbrekende statussen uit of laat de Q-box de statuslijst vernieuwen.'
  :useIds&&!supportsStatusIds?'Voor selectie op status-ID is reader 3.7 of nieuwer nodig.':'';
 const relationshipIssue=relationship!=='any'&&(!supportsRelationship||!relationshipAvailable[relationship]);
 const applyState=!config?.schemaReportedAt?'Wacht op de eerste sync':config.appliedRevision===revision?'Instellingen toegepast':'Opgeslagen · wacht op sync';

 function chooseStatuses(keys:string[]){
  const sorted=[...keys].sort();
  const {statusIds,...rest}=draft;
  setDraft({...rest,statusCodes:useIds?[]:sorted,...(useIds&&sorted.length?{statusIds:sorted}:{})});
 }

 function reset(){
  setDraft(savedFilter);
  setSelected(savedColumns);
  setStatusMode(savedFilter.statusCodes.length||savedFilter.statusIds?.length?'selected':'all');
  setMessage(null);
 }

 async function save(){
  if(!config?.schemaReportedAt||statusIssue||relationshipIssue)return;
  const {statusIds,...rest}=draft;
  const withStatusIds=statusMode==='selected'&&useIds;
  const statusCodes=statusMode==='selected'&&!useIds?[...selectedStatuses].sort():[];
  const projectFilter=statusCodes.length||withStatusIds||draft.outOfWip!=='any'||relationship!=='any'
   ?{...rest,statusCodes,...(withStatusIds?{statusIds:[...selectedStatuses].sort()}:{}),...(relationship!=='any'?{relationshipType:relationship}:{})}
   :null;
  setBusy(true);
  setMessage(null);
  try{
   const result=await request<{revision:number;projectFilter:ProjectSelection|null;selectedColumns:string[]}>(`/api/companies/${encodeURIComponent(companyCode)}/middleware/qbox/columns`,{
    method:'PUT',body:JSON.stringify({revision,selectedColumns:selected,projectFilter}),
   });
   setSaved({revision:result.revision,filter:result.projectFilter,columns:result.selectedColumns});
   setDraft(result.projectFilter??allProjects);
   setSelected(result.selectedColumns);
   onSaved();
   setMessage({text:'Opgeslagen. De Q-box past je instellingen toe bij de volgende sync.'});
  }catch(error){
   setMessage({text:error instanceof Error?error.message:'Opslaan mislukt.',error:true});
  }finally{setBusy(false);}
 }

 return <section className="card qbox-settings" aria-labelledby="qbox-settings-title">
  <header className="qbox-settings-heading">
   <div><h2 id="qbox-settings-title">Projecten en gegevens</h2>
    <p>Kies welke hoofdprojecten je ophaalt uit Plenion. Bijbehorende offertes en facturen worden mee opgehaald.</p></div>
   <span className="qbox-settings-state">{applyState}</span>
  </header>

  {!canManage&&<p className="qbox-settings-note">Je hebt projectbeheerrechten nodig om deze instellingen te wijzigen.</p>}
  {!supportsFilters&&<p className="qbox-settings-note">Projectfilters zijn beschikbaar vanaf reader 3.3. Werk de Q-box bij en synchroniseer om ze te wijzigen.</p>}

  <fieldset className="qbox-settings-block" disabled={busy||!canManage||!supportsFilters}>
   <legend>Projectselectie</legend>
   <fieldset className="qbox-status-mode">
    <legend>Plenion-statussen</legend>
    <div className="qbox-mode-options">
     <label><input type="radio" name="qbox-status-mode" checked={statusMode==='all'} onChange={()=>{setStatusMode('all');chooseStatuses([]);}}/>
      <span><strong>Alle statussen</strong><small>Ook nieuwe statussen worden automatisch meegenomen.</small></span></label>
     <label><input type="radio" name="qbox-status-mode" checked={statusMode==='selected'} onChange={()=>setStatusMode('selected')}/>
      <span><strong>Alleen gekozen statussen</strong><small>Beperk de import tot de statussen die je aanvinkt.</small></span></label>
    </div>
    {statusMode==='selected'&&<>
     <StatusPicker options={options} selected={selectedStatuses} onChange={chooseStatuses}/>
     {!useIds&&statuses.length>0&&<p className="qbox-settings-help">Selectie op statuscode. Statussen met dezelfde code worden samen geselecteerd. Met reader 3.7 en een actuele statuslijst kun je statussen afzonderlijk kiezen.</p>}
     {statusIssue&&<p className="qbox-settings-help qbox-error-text">{statusIssue}</p>}
    </>}
   </fieldset>

   <div className="qbox-filter-grid">
    <label className="qbox-filter-control">Uit WIP
     <select value={draft.outOfWip} onChange={event=>setDraft({...draft,outOfWip:event.target.value as ProjectSelection['outOfWip']})}>
      {Object.entries(wipLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </select>
    </label>
    <label className="qbox-filter-control">Prospect of klant
     <select value={relationship} disabled={!supportsRelationship&&relationship==='any'} onChange={event=>{
      const {relationshipType,...other}=draft;
      const value=event.target.value as keyof typeof relationshipLabels;
      setDraft(value==='any'?other:{...other,relationshipType:value});
     }}>
      <option value="any">{relationshipLabels.any}</option>
      <option value="prospect" disabled={!supportsRelationship||!relationshipAvailable.prospect}>{relationshipLabels.prospect}</option>
      <option value="customer" disabled={!supportsRelationship||!relationshipAvailable.customer}>{relationshipLabels.customer}</option>
     </select>
     {!supportsRelationship?<small>Beschikbaar vanaf reader 3.5.</small>
      :(!relationshipAvailable.prospect||!relationshipAvailable.customer)&&<small>Een relatieoptie wordt pas beschikbaar zodra de Q-box het bijbehorende veld meldt.</small>}
    </label>
   </div>
   {relationshipIssue&&<p className="qbox-settings-help qbox-error-text">Het ingestelde relatiefilter is momenteel niet beschikbaar. Kies Alle relaties of werk de Q-box bij en synchroniseer.</p>}

   <div className="qbox-selection-summary">
    <div><strong>Importselectie</strong><p>{statusMode==='all'?'Alle statussen':selectedStatuses.length===1?'1 status':`${selectedStatuses.length} statussen`} · {draft.outOfWip==='any'?'Alle WIP-waarden':wipLabels[draft.outOfWip]} · {relationshipLabels[relationship]}</p></div>
    <p>Projecten buiten de selectie verdwijnen na de volgende geslaagde sync uit de actuele lijst. Hun gegevens blijven bewaard.</p>
   </div>
  </fieldset>

  <details className="qbox-settings-disclosure">
   <summary><span>Extra exportgegevens</span><small>{selected.length} extra {selected.length===1?'veld':'velden'} gekozen</small></summary>
   <div className="qbox-settings-details">
    <p>Vink aan welke extra gegevens je bij projecten, offertes en facturen wilt zien.</p>
    {!config?.schemaReportedAt&&<p className="qbox-settings-note">Na de eerste sync verschijnen hier de beschikbare velden.</p>}
    <div className="qbox-extra-groups">
     {groups.map(group=><fieldset key={group} className="qbox-column-group" disabled={busy||!canManage||!config?.schemaReportedAt}>
      <legend>{group}</legend>
      {group==='Offertes'&&[{field:'created_date',label:'Aanmaakdatum'},{field:'deadline',label:'Deadline'}].map(item=>{
       const column=data.columns.find(column=>column.field===item.field);
       if(!column)return null;
       return <label key={item.field}><input type="checkbox" checked disabled readOnly/>
        <span>{item.label} <code>{column.source}</code><small>Standaard exportveld · automatisch meegestuurd, geen extra selectie nodig</small>{!available.has(column.source.toLowerCase())&&<small>Bronkolom niet gemeld door de Q-box; controleer de laatste sync</small>}</span>
       </label>;
      })}
      {data.extraColumns.filter(column=>column.group===group).map(column=>{
       const present=available.has(column.source.toLowerCase());
       const automatic=present&&(column.source==='STAT'||((major>3||(major===3&&minor>=6))&&['IDProsPect','KLCLEUNIK'].includes(column.source)));
       return <label key={column.source}>
        <input type="checkbox" checked={automatic||selected.includes(column.source)} disabled={automatic||(!present&&!selected.includes(column.source))}
         onChange={event=>setSelected(current=>event.target.checked?[...current,column.source]:current.filter(value=>value!==column.source))}/>
        <span>{column.label} <code>{column.source}</code>{automatic&&<small>Automatisch meegestuurd voor de projectfilter</small>}{!present&&<small>Niet beschikbaar in de gemelde database</small>}</span>
       </label>;
      })}
     </fieldset>)}
    </div>
    <details className="qbox-required-fields"><summary>Verplichte exportvelden bekijken</summary>
     <div className="qbox-table-scroll"><table><thead><tr><th>HFSQL-kolom</th><th>Exportveld</th></tr></thead>
      <tbody>{data.columns.map(column=><tr key={column.field}><td>{column.source}</td><td><code>{column.field}</code></td></tr>)}</tbody>
     </table></div>
    </details>
   </div>
  </details>

  {canManage&&<footer className="qbox-settings-footer">
   <div><strong>{changed?'Wijzigingen nog niet opgeslagen':'Geen openstaande wijzigingen'}</strong>
    <p>{!config?.schemaReportedAt?'Opslaan is mogelijk nadat de Q-box de beschikbare velden heeft gemeld.':'Opgeslagen instellingen worden bij de volgende sync toegepast.'}</p>
   </div>
   <div className="qbox-settings-actions">
    {changed&&<button type="button" className="qbox-action qbox-action-secondary" disabled={busy} onClick={reset}>Wijzigingen ongedaan maken</button>}
    <button type="button" className="qbox-action qbox-action-primary" disabled={busy||!changed||!config?.schemaReportedAt||!!statusIssue||relationshipIssue} onClick={save}>{busy?'Opslaan…':'Instellingen opslaan'}</button>
   </div>
  </footer>}
  {message&&<p className={message.error?'qbox-settings-note qbox-settings-warning':'qbox-settings-note'} role={message.error?'alert':'status'}>{message.text}</p>}
 </section>;
}
