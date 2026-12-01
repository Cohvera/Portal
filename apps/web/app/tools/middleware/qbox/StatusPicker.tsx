import {useState} from 'react';

export type StatusOption = {key:string;code:string;label:string;id?:string};

export function StatusPicker({options,selected,onChange}:{options:StatusOption[];selected:string[];onChange:(keys:string[])=>void}){
 const [query,setQuery]=useState('');
 const [onlySelected,setOnlySelected]=useState(false);
 const selectedKeys=new Set(selected);
 const knownKeys=new Set(options.map(option=>option.key));
 const missing=selected.filter(key=>!knownKeys.has(key));
 const terms=query.trim().toLocaleLowerCase('nl-BE').split(/\s+/);
 const visible=options.filter(option=>{
  const searchText=`${option.code} ${option.label} ${option.id??''}`.toLocaleLowerCase('nl-BE');
  return (!onlySelected||selectedKeys.has(option.key))&&terms.every(term=>searchText.includes(term));
 });
 const unselectedVisible=visible.filter(option=>!selectedKeys.has(option.key));
 const selectedVisible=new Set(visible.filter(option=>selectedKeys.has(option.key)).map(option=>option.key));

 return <div className="qbox-status-picker">
  <div className="qbox-picker-toolbar">
   <label className="qbox-filter-control">Zoek status
    <input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Naam, code of ID"/>
   </label>
   <label className="qbox-picker-toggle"><input type="checkbox" checked={onlySelected} onChange={event=>setOnlySelected(event.target.checked)}/> Alleen geselecteerde tonen</label>
  </div>
  <div className="qbox-picker-toolbar">
   <span className="qbox-picker-count" role="status">{selected.length} geselecteerd · {visible.length} van {options.length} getoond</span>
   {!!options.length&&<div className="qbox-picker-actions">
    <button className="qbox-action qbox-action-secondary" type="button" disabled={!unselectedVisible.length}
     onClick={()=>onChange([...selected,...unselectedVisible.map(option=>option.key)])}>Vink getoonde aan</button>
    <button className="qbox-action qbox-action-secondary" type="button" disabled={!selectedVisible.size}
     onClick={()=>onChange(selected.filter(key=>!selectedVisible.has(key)))}>Vink getoonde uit</button>
   </div>}
  </div>
  {visible.length>0?<ul className="qbox-status-options" aria-label="Beschikbare Plenion-statussen">
   {visible.map(option=><li key={option.key}>
    <label className="qbox-status-option">
     <input type="checkbox" checked={selectedKeys.has(option.key)}
      onChange={event=>onChange(event.target.checked?[...selected,option.key]:selected.filter(key=>key!==option.key))}/>
     <span className="qbox-status-code">{option.code}</span>
     <span className="qbox-status-name">{option.label}{option.id&&<small>ID {option.id}</small>}</span>
    </label>
   </li>)}
  </ul>:<p className="qbox-picker-empty">{!options.length?'Nog geen statuslijst ontvangen. Laat de Q-box synchroniseren.':onlySelected&&!query.trim()?'Er zijn geen gemelde statussen geselecteerd.':'Geen statussen gevonden. Pas je zoekterm of weergave aan.'}</p>}
  {!!missing.length&&<div className="qbox-settings-note qbox-settings-warning">
   <strong>Geselecteerd, maar afwezig in de gemelde statuslijst</strong>
   {missing.map(key=><label className="qbox-picker-toggle" key={key}><input type="checkbox" checked onChange={()=>onChange(selected.filter(value=>value!==key))}/> {key}</label>)}
  </div>}
 </div>;
}
