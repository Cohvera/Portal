"use client";
import { useCallback, useEffect, useState } from "react";
import {projectCompanies,loadCompanyRecords} from "./project-companies";
import { useCompany } from "../app/PortalShell";
export type Task = {id: string; projectId: string; title: string; description: string; assignee: string; priority: string; status: string; dueDate: string | null};
export type SourceDates = Record<string,string|null>;
export type PlenionDocument = {statusId?:string;extraFields?:Record<string,string|null>;dates?:SourceDates;sourceId:string; number:string; name:string; description:string; statusCode:string; statusLabel:string; documentType:string; versionNumber:string; revisionClosed:boolean; closed:boolean};
export type SourceStatusEvent = {id?:string;sourceRecordId:string;recordNumber:string;kind:string;fromStatusCode:string|null;fromStatusLabel:string|null;statusCode:string;statusLabel:string;sourceChangedAt:string|null;previousObservedAt:string|null;observedAt:string};
export type Project = {odooLink?:{companyCode:string;remoteId:number|null;issue:string|null;connection:{odooCompanyId:number}}|null;sourceStatusEvents?:SourceStatusEvent[];createdAt?:string|null;companyCode?:string;companyName?:string;sourceExtraFields?:Record<string,string|null>|null;sourceStatusCode?:string|null;sourceDates?:SourceDates|null;sourceDocuments?: PlenionDocument[] | null;sourceDescription?: string | null; sourcePlannedAt?: string | null; sourceSeenAt?: string | null; sourceRecordId?: string | null; sourceStatusLabel?: string | null; sourceIsClosed?: boolean | null; sourceIsActive?: boolean | null; externalSource?: string | null; externalId?: string | null; id: string; name: string; customer: string; owner: string; status: string; statusColor: string; dueDate: string | null; tasks: Task[]};
export const projectStatuses: Record<string,string> = {Gepland:"#64748b",Actief:"#2563eb",Gepauzeerd:"#d97706",Afgerond:"#16834b"};
export const statuses: Record<string,string> = {TODO:"Te doen",IN_PROGRESS:"Bezig",BLOCKED:"Geblokkeerd",DONE:"Klaar"};
export const priorities: Record<string,string> = {LOW:"Laag",NORMAL:"Normaal",HIGH:"Hoog"};
export const members = ["Remko", "Milan", "Sofie", "Thomas"];
export const today = () => new Date().toLocaleDateString("sv-SE");
export const overdue = (task: Task) => task.status !== "DONE" && !!task.dueDate && task.dueDate.slice(0,10) < today();
export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, {...init, headers:{"Content-Type":"application/json",...init?.headers}, cache:"no-store"});
  const data = await r.json().catch(()=>({}));
  if (!r.ok) throw new Error(data.message || `API-fout: ${r.status}`);
  return data;
}
export function useProjects() {
  const {companyCode,companies,can} = useCompany();
  const companyKey=JSON.stringify(projectCompanies(companies,companyCode,code=>can("projects.read",code)));
  const load=useCallback((signal?:AbortSignal)=>loadCompanyRecords<Project>(JSON.parse(companyKey),company=>request<Project[]>(`/api/companies/${encodeURIComponent(company.code)}/projects`,{signal})),[companyKey]);
  const [result,setResult] = useState<{code:string; projects:Project[]}>({code:"",projects:[]});
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(true);
  const url = `/api/companies/${encodeURIComponent(companyCode)}/projects`;
  const refresh = useCallback(async () => {
    const projects = await load();
    setResult({code:companyKey,projects});
  },[load,companyKey]);
  useEffect(()=>{
    const controller = new AbortController();
    setLoading(true);setError("");
    load(controller.signal).then(projects=>setResult({code:companyKey,projects})).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[load,companyKey]);
  return {projects:result.code===companyKey?result.projects:[],error,setError,loading,refresh,url,companyCode};
}
