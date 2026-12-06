"use client";
import {useEffect,useState,useRef} from "react";
import {useCompany} from "../../PortalShell";
import {request} from "../../../lib/projects";
type Row={id:string;name:string;customer:string;status:string;smartHomeDossier:{version:number;updatedAt:string}|null};
type Page={projects:Row[];nextCursor:string|null};
export default function SmartHomePage(){const {companyCode}=useCompany();return <Workspace key={companyCode} code={companyCode}/>;}
function Workspace({code}:{code:string}){
 const [rows,setRows]=useState<Row[]>([]),[query,setQuery]=useState(""),[cursor,setCursor]=useState<string|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 const generation=useRef(0);
 const base="/api/companies/"+encodeURIComponent(code)+"/smart-home/projects";
 useEffect(()=>{generation.current++;const abort=new AbortController();setLoading(true);setError("");setRows([]);setCursor(null);const timer=setTimeout(()=>{request<Page>(base+"?q="+encodeURIComponent(query),{signal:abort.signal}).then(p=>{setRows(p.projects);setCursor(p.nextCursor);}).catch(e=>{if(!abort.signal.aborted)setError(e.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});},200);return()=>{clearTimeout(timer);abort.abort();};},[base,query]);
 async function more(){if(!cursor)return;const requestGeneration=generation.current;setLoading(true);setError("");try{const p=await request<Page>(base+"?q="+encodeURIComponent(query)+"&cursor="+encodeURIComponent(cursor));if(requestGeneration!==generation.current)return;setRows(old=>[...old,...p.projects]);setCursor(p.nextCursor);}catch(e){if(requestGeneration===generation.current)setError((e as Error).message);}finally{if(requestGeneration===generation.current)setLoading(false);}}
 return <section><h1>Smart Home · Fase 2 &amp; 5</h1><p>Kies een project van het geselecteerde bedrijf. Integraties, programmatie, beelden en de configuratiebijlage worden samen bij dit project bewaard.</p><p><a href="/tools">Terug naar Tools &amp; Solutions</a></p><label>Project zoeken <input aria-label="Project zoeken" value={query} onChange={e=>setQuery(e.target.value)} maxLength={200}/></label>{error&&<p role="alert">{error}</p>}{loading&&<p role="status">Projecten laden…</p>}{!loading&&!error&&!rows.length&&<p>Geen projecten gevonden. Controleer de bedrijfsselectie en de gekoppelde projectbron in Cohvera.</p>}<ul style={{listStyle:"none",padding:0}}>{rows.map(p=><li key={p.id} style={{padding:"16px",margin:"12px 0",border:"1px solid #d5dfe2",borderRadius:10}}><a href={"/smart-home/index.html?company="+encodeURIComponent(code)+"&project="+encodeURIComponent(p.id)}><strong>{p.name}</strong> — {p.smartHomeDossier?"Dossier openen":"Dossier starten"}</a><p>{p.customer} · {p.status}{p.smartHomeDossier?" · Bewaard op "+new Date(p.smartHomeDossier.updatedAt).toLocaleString("nl-BE"):""}</p></li>)}</ul>{cursor&&<button disabled={loading} onClick={()=>void more()}>Meer projecten</button>}</section>;
}
