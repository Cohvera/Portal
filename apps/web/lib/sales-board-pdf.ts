import {jsPDF} from 'jspdf';
import {autoTable} from 'jspdf-autotable';
import {salesStages} from './sales-quotations';
import type {SalesBoardReport} from './sales-board-report';

const navy:[number,number,number]=[22,33,57],purple:[number,number,number]=[111,69,219],muted:[number,number,number]=[111,120,139];
const colors:[number,number,number][]=[[121,73,255],[177,155,255],[70,187,244],[79,210,139],[220,90,90]];
const money=(value:number|null)=>value===null?'Niet beschikbaar':value.toLocaleString('nl-BE',{style:'currency',currency:'EUR'});
const day=(value:string|null)=>value?value.split('-').reverse().join('/'):'Niet beschikbaar';
const time=(value:string|null)=>value && Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('nl-BE',{timeZone:'Europe/Brussels'}):'Niet beschikbaar';
const duration=(value:number|null)=>value===null?'Niet beschikbaar':value.toLocaleString('nl-BE',{maximumFractionDigits:1})+' dagen';

export function boardProjectRows(report:SalesBoardReport):string[][] {
  return report.groups.map(group=>[
    group.project.companyName||group.project.companyCode||report.company,
    group.project.name+'\nVerantwoordelijke: '+(group.project.owner||'Niet toegewezen'),
    group.timing.ageLabel+'\n'+group.timing.startOrigin+': '+day(group.timing.startedAt),
    day(group.timing.deadlineAt)+'\n'+group.timing.deadlineOrigin,
    group.timing.countdown.label,
    group.rows.length+' / '+group.allRows.length,
    money(group.totalValue)+'\n'+group.pricedCount+' / '+group.rows.length+' met bedrag',
  ]);
}
export function createSalesBoardPdf(report:SalesBoardReport,fonts:{regular:string;bold:string}) {
  const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
  for(const [style,data] of [['normal',fonts.regular],['bold',fonts.bold]]) {
    pdf.addFileToVFS('board-'+style+'.ttf',data);pdf.addFont('board-'+style+'.ttf','Board',style);
  }
  pdf.setCreationDate(report.generatedAt);
  pdf.setProperties({title:'Cohvera - Offerteperformance - '+report.period,subject:report.company+' | '+report.statusLabel,author:'Cohvera Portal',creator:'Cohvera Portal'});
  function text(value:string,x:number,y:number,size=10,bold=false,color=navy) {
    pdf.setFont('Board',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(...color);pdf.text(value,x,y);
  }
  function paragraph(value:string,x:number,y:number,width:number,size=9,color=muted) {
    pdf.setFont('Board','normal');pdf.setFontSize(size);pdf.setTextColor(...color);
    const lines=pdf.splitTextToSize(value,width);pdf.text(lines,x,y,{lineHeightFactor:1.4});
    return y+lines.length*size*0.3528*1.4;
  }
  function brand(section:string) {
    const width=pdf.internal.pageSize.getWidth();
    pdf.setFillColor(...navy);pdf.rect(0,0,width,5,'F');
    text('COHVERA',16,16,12,true);text('RAAD VAN BESTUUR  /  '+section,16,23,8,false,purple);
  }
  brand('SALES');
  text('Offerteperformance',16,38,27,true);
  pdf.setFont('Board','normal');pdf.setFontSize(11);
  const companyLines=pdf.splitTextToSize(report.company,178) as string[];
  const companyTitle=companyLines.slice(0,2);
  if(companyLines.length>2)companyTitle[1]+='...';
  pdf.setTextColor(...navy);pdf.text(companyTitle,16,47,{lineHeightFactor:1.4});
  const companyBottom=47+companyTitle.length*11*0.3528*1.4;
  text(report.period+'  |  '+report.statusLabel,16,companyBottom+3,10,true,purple);
  text('Momentopname: '+time(report.generatedAt.toISOString())+' (Brussel)',16,companyBottom+10,8,false,muted);
  const start=Math.max(71,companyBottom+18),gap=5,cardWidth=56;
  const metrics=[
    ['Offertes / deeloffertes',String(report.view.rows.length),report.groups.length+' projectgroepen'],
    ['Offertewaarde excl. btw',money(report.view.totalValue),report.view.pricedCount+' / '+report.view.rows.length+' met bedrag'],
    ['Gem. offertewaarde',money(report.view.averageValue),'Alleen ontvangen bedragen'],
    ['Open projecten',String(report.active),'Nog offertes in opmaak / calculator'],
    ['Deadline overschreden',String(report.overdue),report.dueToday+' projecten vandaag indienen'],
    ['Gem. SLA naar verzending',(report.view.estimatedSlaSamples?'~ ':'')+duration(report.view.averageSla),report.view.slaSamples+' metingen; '+report.view.estimatedSlaSamples+' benaderd'],
  ];
  metrics.forEach(([label,value,note],index)=>{
    const x=16+(index%3)*(cardWidth+gap),y=start+Math.floor(index/3)*32;
    pdf.setFillColor(247,245,253);pdf.setDrawColor(232,226,247);pdf.roundedRect(x,y,cardWidth,27,2,2,'FD');
    text(label,x+4,y+6,7.5,false,muted);
    let size=value==='Niet beschikbaar'?10:15;
    pdf.setFont('Board','bold');pdf.setFontSize(size);if(pdf.getTextWidth(value)>cardWidth-8)size=11;
    text(value,x+4,y+15,size,true);
    text(note,x+4,y+22,6.6,false,muted);
  });
  const chartY=start+75;
  text('Offertes per aanmaakmaand',16,chartY,11,true);
  const chartX=22,chartWidth=94,base=chartY+48,chartHeight=35;
  const max=Math.max(1,...report.months.map(month=>month.total));
  const step=chartWidth/Math.max(1,report.months.length);
  pdf.setDrawColor(225,229,238);pdf.line(chartX,base,chartX+chartWidth,base);
  report.months.forEach((month,index)=>{
    const height=chartHeight*month.total/max,x=chartX+index*step+step*0.2;
    pdf.setFillColor(...purple);if(height)pdf.roundedRect(x,base-height,step*0.6,height,0.5,0.5,'F');
    text(String(month.total),x,base-height-2,6.5,true,purple);
    text(month.month.slice(5,7),x,base+5,6.5,false,muted);
  });
  text('Maandnummer | '+report.period,22,base+12,7,false,muted);
  text('Huidige status',128,chartY,11,true);
  salesStages.forEach((stage,index)=>{
    const y=chartY+12+index*13,count=report.view.counts[stage],share=report.view.rows.length?count/report.view.rows.length:0;
    text(stage,128,y,6.8,false,muted);text(String(count),184,y,8,true);
    pdf.setFillColor(239,240,246);pdf.roundedRect(128,y+2,61,3,1,1,'F');
    pdf.setFillColor(...colors[index]);if(share)pdf.roundedRect(128,y+2,61*share,3,0.5,0.5,'F');
  });
  const actionY=chartY+76;
  text('Aandachtspunten voor de board',16,actionY,12,true);
  let actionLine=actionY+8;
  for(const action of report.actions)actionLine=paragraph('- '+action,16,actionLine,178,9)+3;
  paragraph('Cijfers volgen de geselecteerde periode en status. Projecttiming omvat alle actuele offertes van de geselecteerde projectgroepen. Volledige projectbijlage en definities volgen.',16,Math.max(actionLine+3,261),178,7.5);

  pdf.addPage('a4','landscape');
  const rows=boardProjectRows(report);
  pdf.setFont('Board','normal');pdf.setFontSize(8);
  const appendixSubtitle=pdf.splitTextToSize(report.company+' | '+report.period+' | '+report.statusLabel+' | '+report.groups.length+' projecten',269) as string[];
  const tableTop=Math.max(45,40+appendixSubtitle.length*3.5+3);
  autoTable(pdf,{
    head:[['Bedrijf','Project / verantwoordelijke','Leeftijd / bron','Deadline','Aftelling / opvolging','Offertes selectie / totaal','Waarde in selectie excl. btw']],
    body:rows.length?rows:[['','Geen projecten in deze selectie.','','','','','']],
    startY:tableTop,margin:{left:14,right:14,top:tableTop,bottom:18},
    styles:{font:'Board',fontSize:8,cellPadding:3,overflow:'linebreak',textColor:navy,lineColor:[231,234,242],lineWidth:0.1},
    headStyles:{fillColor:navy,textColor:[255,255,255],fontStyle:'bold'},alternateRowStyles:{fillColor:[248,247,252]},
    columnStyles:{0:{cellWidth:23},1:{cellWidth:70},2:{cellWidth:37},3:{cellWidth:31},4:{cellWidth:37},5:{cellWidth:27},6:{cellWidth:44}},
    rowPageBreak:'avoid',showHead:'everyPage',
    didDrawPage:()=>{
      brand('PROJECTBIJLAGE');text('Projecten en opvolging',14,33,15,true);
      pdf.setFont('Board','normal');pdf.setFontSize(8);pdf.setTextColor(...muted);pdf.text(appendixSubtitle,14,40,{lineHeightFactor:1.2});
    },
  });
  pdf.addPage('a4','portrait');brand('BRONNEN EN DEFINITIES');
  text('Leeswijzer & datakwaliteit',16,38,21,true);
  const sections=[
    ['Rapportselectie',report.company+' | '+report.period+' | '+report.statusLabel+'. Aangemaakt bepaalt de aanmaakmaand. De fases zijn huidige statussen, geen historische maandultimo-standen. '+report.undated+' offertes zonder geldige aanmaakdatum vallen buiten de periodecijfers.'],
    ['Volledigheid en toegang','Dit rapport gebruikt de huidige, geaccepteerde importselectie en uitsluitend de bedrijven waarvoor de gebruiker projectgegevens mag lezen. De projectbijlage bevat alle geselecteerde projectgroepen, ook buiten de zichtbare schermpagina. Deeloffertes tellen eenmaal mee; een projectmap telt alleen zelfstandig mee volgens de bestaande offerteopmaakregel.'],
    ['Projecttiming','De projectaanmaakdatum is de basis voor dagen open. Ontbreekt die, dan staat de oudste open offerte als expliciete bron vermeld. Zonder open offertes wordt dagen sinds aanmaak getoond. De vroegste eigen deadline van de open offertes wordt gebruikt; zonder open offertes die van de overige onderdelen. Een projectmapdatum vervangt geen ontbrekende offertedeadline. Datums zonder uur worden in kalenderdagen geteld, volgens Europe/Brussels. '+report.missingDeadlines+' open projecten missen een deadline en '+report.missingAge+' missen een bruikbare leeftijd.'],
    ['Bedragen en conversie','Totaal en gemiddelde zijn gebaseerd op '+report.view.pricedCount+' van '+report.view.rows.length+' offertes met een geldig ontvangen calculatiebedrag, exclusief btw. Ontbrekende bedragen zijn geen nul. Conversie wordt niet berekend: verloren statussen vallen buiten deze selectie.'],
    ['SLA en onzekerheid','Aangemaakt tot de eerste geregistreerde verzending (03), in kalenderdagen. '+report.view.slaSamples+' meetbare offertes; '+report.view.estimatedSlaSamples+' daarvan gebruiken een syncwaarneming en zijn benaderingen (~). Een eerste ontvangen bronstand zonder verzenddatum bewijst geen verzending. Oude ontbrekende historie wordt niet gereconstrueerd. Er is geen SLA-norm ingesteld.'],
    ['Bronstand en actualiteit','Portal / geimporteerde Plenion-projecten en offertegegevens. Oudste bronstand: '+time(report.sourceFrom)+'. Nieuwste bronstand: '+time(report.sourceTo)+'. Opgemaakt: '+time(report.generatedAt.toISOString())+' (Brussel). Het rapport wijzigt geen brongegevens.'],
  ];
  let y=53;
  for(const [title,body] of sections){
    pdf.setFont('Board','normal');pdf.setFontSize(9);
    const needed=6+pdf.splitTextToSize(body,178).length*9*0.3528*1.4+10;
    if(y+needed>275){pdf.addPage('a4','portrait');brand('BRONNEN EN DEFINITIES');text('Leeswijzer - vervolg',16,38,19,true);y=53;}
    text(title,16,y,10,true,purple);y=paragraph(body,16,y+6,178,9)+10;
  }
  const count=pdf.getNumberOfPages();
  for(let page=1;page<=count;page++) {
    pdf.setPage(page);const width=pdf.internal.pageSize.getWidth(),height=pdf.internal.pageSize.getHeight();
    pdf.setDrawColor(232,235,242);pdf.line(14,height-15,width-14,height-15);
    text('Vertrouwelijk - Raad van bestuur | Cohvera Portal',14,height-9,7,false,muted);
    pdf.setFontSize(7);pdf.text(page+' / '+count,width-14,height-9,{align:'right'});
  }
  return pdf;
}
