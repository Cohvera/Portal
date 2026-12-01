"use client";
import Link from "next/link";
import {useState} from "react";
import {useCompany} from "../../../PortalShell";
import "./sales.css";
const tabs=["Overzicht","Pipeline","Offertes","Opdrachten","Forecast","Klantenanalyse","Activiteit"] as const;
type Tab=typeof tabs[number];
type Row={name:string;value:number};
type View={metrics:[string,string][];title:string;rows:Row[];detail:string;columns:string[];records:string[][]};
const views:Record<Tab,View>={
Overzicht:{metrics:[["Pipeline","€ 1,24M"],["Offertes","92"],["Orderintake","€ 786k"],["Conversie","63%"]],title:"Commerciële evolutie",rows:[{name:"Juli",value:48},{name:"Augustus",value:62},{name:"September",value:56},{name:"Oktober",value:78},{name:"November",value:92}],detail:"Commerciële aandachtspunten",columns:["Onderwerp","Status"],records:[["Offertes opvolgen","12 open"],["Nieuwe aanvragen","8"],["Forecast","96% van doel"]]},
Pipeline:{metrics:[["Pipelinewaarde","€ 1,24M"],["Opportuniteiten","246"],["Gem. dealwaarde","€ 5,0k"],["Gewogen pipeline","€ 894k"]],title:"Pipeline per fase",rows:[{name:"Aanvraag",value:250},{name:"In opmaak",value:310},{name:"Verstuurd",value:420},{name:"Onderhandeling",value:260}],detail:"Top opportuniteiten",columns:["Project","Waarde","Kans"],records:[["Demoproject A","€ 42.000","75%"],["Demoproject B","€ 38.000","60%"],["Demoproject C","€ 31.000","40%"]]},
Offertes:{metrics:[["Offertewaarde","€ 526k"],["Aantal offertes","92"],["Conversie","63%"],["Doorlooptijd","9,4 dagen"]],title:"Offertes per status",rows:[{name:"In opmaak",value:28},{name:"Verstuurd",value:41},{name:"Evaluatie",value:16},{name:"Vervallen",value:7},{name:"Geweigerd",value:8}],detail:"Recente offertes",columns:["Offerte","Waarde","Status"],records:[["DEMO-001","€ 12.800","Verstuurd"],["DEMO-002","€ 9.400","Evaluatie"]]},
Opdrachten:{metrics:[["Orderintake","€ 786k"],["Opdrachten","178"],["Gem. opdracht","€ 4,4k"],["Op tijd gestart","91%"]],title:"Opdrachten per fase",rows:[{name:"Voorbereiding",value:12},{name:"Uitvoering",value:56},{name:"Oplevering",value:18},{name:"Gefactureerd",value:14}],detail:"Lopende opdrachten",columns:["Opdracht","Waarde","Voortgang"],records:[["DEMO-101","€ 42.000","65%"],["DEMO-102","€ 38.000","72%"]]},
Forecast:{metrics:[["Jaarforecast","€ 892k"],["Q4 forecast","€ 271k"],["Jaardoel","€ 930k"],["Realisatie doel","96%"]],title:"Cumulatieve forecast (k€)",rows:[{name:"Q1",value:180},{name:"Q2",value:390},{name:"Q3",value:621},{name:"Q4",value:892}],detail:"Forecast per segment",columns:["Segment","Forecast","Doel"],records:[["Projectbouw","€ 412k","€ 430k"],["Villabouw","€ 215k","€ 220k"],["Particulier","€ 161k","€ 180k"],["Renovatie","€ 104k","€ 100k"]]},
Klantenanalyse:{metrics:[["Actieve klanten","412"],["Omzet","€ 621k"],["Topklanten aandeel","48%"],["Herhaalopdrachten","68%"]],title:"Omzet per klanttype (%)",rows:[{name:"Bouwpromotor",value:52},{name:"Aannemer",value:24},{name:"Particulier",value:14},{name:"Andere",value:10}],detail:"Top klanten",columns:["Klant","Omzet"],records:[["Demoklant A","€ 124k"],["Demoklant B","€ 86k"],["Demoklant C","€ 72k"]]},
Activiteit:{metrics:[["Activiteiten","1.248"],["Meetings","286"],["Calls","342"],["Follow-ups open","78"]],title:"Activiteiten per type",rows:[{name:"Meetings",value:286},{name:"Calls",value:342},{name:"E-mails",value:520},{name:"Andere",value:100}],detail:"Recente activiteiten",columns:["Activiteit","Status"],records:[["Offerte opvolgen","Gepland"],["Klantmeeting","Afgerond"],["Telefonisch overleg","Open"]]}
};
export default function SalesPage(){
const {companyCode,companies}=useCompany();
const [tab,setTab]=useState<Tab>("Overzicht");
const v=views[tab],max=Math.max(...v.rows.map(r=>r.value));
return <main className="hub-page sales-hub"><div className="hub-page-inner">
<nav className="hub-breadcrumb" aria-label="Broodkruimel"><Link href="/">Cohvera Digital Hub</Link><span>/</span><Link href="/hubs/performance">Performance Hub</Link><span>/</span><span>Sales</span></nav>
<header className="sales-header"><div><h1>Sales</h1><p>Pipeline, offertes, conversie en omzetopvolging.</p></div><span>{companies.find(c=>c.code===companyCode)?.name||companyCode}</span></header>
<p className="sales-demo" role="status">Demomodus · Fictieve voorbeeldgegevens, identiek voor elk bedrijf. Geen live CRM- of ERP-koppeling.</p>
<nav className="sales-tabs" aria-label="Sales onderdelen">{tabs.map(t=><button type="button" key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
<section className="sales-metrics" aria-label="Kerncijfers">{v.metrics.map(([label,value])=><article key={label} className="sales-card"><span>{label}</span><strong>{value}</strong><small>Voorbeeldwaarde</small></article>)}</section>
<div className="sales-panels"><section className="sales-card"><h2>{v.title}</h2><div className="sales-bars">{v.rows.map(r=><div key={r.name} className="sales-bar"><span>{r.name}</span><div className="sales-track"><div style={{width:(100*r.value/max)+"%"}}/></div><strong>{r.value.toLocaleString("nl-BE")}</strong></div>)}</div></section>
<section className="sales-card"><h2>{v.detail}</h2><div className="sales-table"><table><thead><tr>{v.columns.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{v.records.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div></section></div>
</div></main>;
}
