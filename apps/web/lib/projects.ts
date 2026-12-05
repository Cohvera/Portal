"use client";
import type {Task, Project} from "@cohvera/contracts";
export type {Task, SourceDates, PlenionDocument, SourceStatusEvent, Project} from "@cohvera/contracts";
import { useCallback, useEffect, useState } from "react";
import {projectCompanies,loadCompanyRecords} from "./project-companies";
import { useCompany } from "../app/PortalShell";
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
