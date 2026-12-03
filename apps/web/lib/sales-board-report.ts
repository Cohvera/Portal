import type {Project} from './projects';
import {quotationData,quotationDashboard,projectQuotationTiming,type SalesStage} from './sales-quotations';

export type BoardReportInput={projects:Project[];company:string;year:string;month:string;status:SalesStage|'all';generatedAt?:Date};
const monthNames=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
export function buildSalesBoardReport(input:BoardReportInput) {
  const generatedAt=input.generatedAt??new Date();
  const today=generatedAt.toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});
  const data=quotationData(input.projects);
  const view=quotationDashboard(data,input.year,input.month,input.status);
  const period=input.year==='all'?'Geen gedateerde offertes':input.month==='all'?'Jaar '+input.year:monthNames[Number(input.month)-1]+' '+input.year;
  const statusLabel=input.status==='all'?'Alle statussen':input.status;
  const rank:Record<string,number>={late:0,today:1,soon:2,neutral:3,normal:4,done:5};
  const groups=view.groups.map(group=>({...group,timing:projectQuotationTiming(group.project,group.allRows,today)})).sort((a,b)=>
    ((a.timing.isOpen?rank[a.timing.countdown.tone]:5)-(b.timing.isOpen?rank[b.timing.countdown.tone]:5)) ||
    (a.timing.deadlineAt??'9999').localeCompare(b.timing.deadlineAt??'9999') ||
    (b.timing.openDays??-1)-(a.timing.openDays??-1) || a.project.name.localeCompare(b.project.name));
  const active=groups.filter(group=>group.timing.isOpen);
  const overdue=active.filter(group=>group.timing.countdown.tone==='late').length;
  const dueToday=active.filter(group=>group.timing.countdown.tone==='today').length;
  const missingDeadlines=active.filter(group=>!group.timing.deadlineAt).length;
  const missingAge=active.filter(group=>group.timing.openDays===null).length;
  const sources=groups.flatMap(group=>group.project.sourceSeenAt?[group.project.sourceSeenAt]:[]).sort();
  const months=(input.month==='all'?Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')):[input.month]).map(month=>({month:input.year+'-'+month,total:view.months.find(bucket=>bucket.month===input.year+'-'+month)?.total??0}));
  const undated=data.quotations.filter(row=>!row.startedAt && (input.status==='all'||row.stage===input.status)).length;
  const actions=groups.length?[
    overdue?`${overdue} projecten met overschreden deadline: bevestig de inleverplanning en de verantwoordelijke.`:'Geen overschreden deadlines bij de open projecten met bekende deadline.',
    dueToday?`${dueToday} projecten hebben vandaag hun uiterlijke inleverdatum.`:`${active.length} geselecteerde projecten hebben nog open offertes (in opmaak, bij de calculator of verstuurd).`,
    missingDeadlines?`${missingDeadlines} open projecten zonder deadline: vul de uiterlijke inleverdatum aan.`:'Alle open projecten hebben een bekende offertedeadline.',
  ]:['Geen projecten in deze selectie.','Controleer de periode, status en geimporteerde projectselectie.','Er zijn geen projectrisico’s of bedragen voor deze selectie berekend.'];
  return {company:input.company,period,statusLabel,today,generatedAt,view,groups,months,active:active.length,overdue,dueToday,missingDeadlines,missingAge,undated,actions,
    sourceFrom:sources[0]??null,sourceTo:sources.at(-1)??null,
    filename:`cohvera-board-offertes-${input.year}-${input.month==='all'?'jaar':input.month}-${input.status==='all'?'alle-statussen':input.status.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${today}.pdf`};
}
export type SalesBoardReport=ReturnType<typeof buildSalesBoardReport>;
