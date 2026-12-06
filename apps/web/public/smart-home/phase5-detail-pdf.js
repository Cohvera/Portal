import {appendConfigAnnex} from './config-annex.js';
import {createReportImageRenderer,hasReportImages} from './report-images.js';
import {syncIntegrations} from './integration-sync.js';
import {reportSections,confirmedTexts} from './loxone-knowledge.js';
import {PDFDocument,StandardFonts,rgb} from './pdf-lib.js';
import {groups,configStates,testStates,programmingIssues,reportItems} from './phase5-model.js';
export async function createDetailedProgrammingPdf(state,{draft=false}={}){
 syncIntegrations(state);
 const issues=programmingIssues(state);if(!draft&&issues.length)throw new Error('Vul de ontbrekende rapportgegevens in of download een concept.');
 const p=state.phase5,pdf=await PDFDocument.create();pdf.setTitle('Programmatie - '+state.project.name);pdf.setAuthor(state.project.author||'Q-HOME');
 const asset=async name=>{const r=await fetch(new URL('./assets/'+name,import.meta.url));if(!r.ok)throw new Error('Logo kon niet worden geladen. Probeer opnieuw.');return r.arrayBuffer();};const logo=await pdf.embedPng(await asset('q-home-logo.png')),partner=await pdf.embedJpg(await asset('loxone-flagship-partner.jpg'));
 const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold),dark=rgb(.08,.15,.19),muted=rgb(.35,.42,.46);let page,y;
 function clean(s){return Array.from(String(s??'')).map(c=>{if(c==='\n')return c;try{font.encodeText(c);return c}catch{return '?'}}).join('');}
 function add(){page=pdf.addPage([595.28,841.89]);y=715;}
 function ensure(n){if(y-n<55)add();}
 function text(value,size=10,strong=false,gap=8){const f=strong?bold:font;for(const para of clean(value).split('\n')){let line='';const flush=()=>{ensure(size*1.5);if(line)page.drawText(line,{x:45,y,size,font:f,color:dark});y-=size*1.5;line='';};for(const word of para.split(/\s+/)){if(!word)continue;if(f.widthOfTextAtSize(line+(line?' ':'')+word,size)<=505){line+=(line?' ':'')+word;continue;}if(line)flush();for(const char of word){if(f.widthOfTextAtSize(line+char,size)>505)flush();line+=char;}}flush();}y-=gap;}
 function heading(s){ensure(80);y-=8;text(s,14,true,12);}
 add();text('Uw slimme woning',25,true,12);text(state.project.name||'Nieuw project',17,true);text([state.project.client,state.project.address].filter(Boolean).join(' · '));text('Opgesteld door '+(state.project.author||'Nog in te vullen'));text('Rapportversie '+p.reportVersion+' · Configuratiedatum '+(p.configDate||'Nog in te vullen'));
 text(p.intro);text('Algemene uitleg beschrijft het principe. Alleen “In jouw woning” beschrijft de vastgelegde uitvoering. Mogelijkheden die daar niet genoemd worden zijn geen bevestigde voorziening.',9);text('Achtergrondbibliotheek '+p.knowledge.version,9);heading('Welke configuratie beschrijft dit rapport?');text('Bestand / verwijzing: '+(p.configFile||'Nog in te vullen'));text('Configuratieversie: '+(p.configVersion||'Nog in te vullen'));if(p.miniserver)text('Installatie: '+p.miniserver);
 const imageRenderer=await createReportImageRenderer(pdf);
 async function itemImages(i){for(const part of await imageRenderer.prepare([i],505)){ensure(part.height+8);part.draw(page,45,y);y-=part.height+8;}}
 const active=reportItems(p);text(`${active.length} functies geheel of deels geconfigureerd; ${active.filter(i=>i.test==='passed').length} getest en in orde.`);text('Geconfigureerd betekent opgenomen in de programmatie. De teststatus toont of de werking ook gecontroleerd is. Open tests en beperkingen blijven hieronder zichtbaar.');
 if(draft&&issues.length){heading('Nog aan te vullen');for(const issue of issues)text('- '+issue,9,false,3);}
 const used=new Map();
 for(const [key,title] of Object.entries(groups)){
  const sections=reportSections(p).filter(s=>s.group===key);if(!sections.length)continue;heading(title);
  for(const section of sections){
   if(section.topic){used.set(section.topic.id,section.topic);heading(section.topic.title);text('Algemene uitleg',10,true);text(section.topic.summary);}
   ensure(145);text('In jouw woning',11,true);const shortNote=p.reportNotes?.[section.topic?.id||'other'];if(shortNote)text(shortNote);
   for(const i of section.items){ensure(100);text(i.name+(i.location?' · '+i.location:''),12,true);if(i.integration){const v=state.techniques[i.integration.techniqueId];text([v.brand,v.model].filter(Boolean).join(' '),10);if(i.integration.reviewRequired)text('Wijziging uit fase 2 nog te controleren.',10,true);}if(i.description)text(i.description);for(const detail of confirmedTexts(p,i))text('- '+detail);if(!i.description&&!confirmedTexts(p,i).length)text('Werking nog te beschrijven.');text(configStates[i.configuration]+' · '+testStates[i.test],10,true);if(i.test!=='pending')text('Gecontroleerd op '+(i.testDate||'datum ontbreekt')+' door '+(i.tester||'naam ontbreekt'),9);if(i.customerNote)text('Aandachtspunt / afspraak: '+i.customerNote);await itemImages(i);y-=8;}
  }
 }
 const planned=p.items.filter(i=>i.configuration==='planned');if(planned.length){heading('Nog te programmeren');for(const i of planned){ensure(60);text(i.name,11,true);text(i.customerNote||'Vervolgafspraak nog vast te leggen.');await itemImages(i);}}
 const absent=p.items.filter(i=>i.configuration==='absent'&&p.absentReportSelection?.[i.knowledgeKey||'other']===true);if(absent.length){heading('Niet voorzien in deze configuratie');text(absent.map(i=>i.name).join(', '));for(const i of absent.filter(i=>hasReportImages([i]))){text(i.name+' · niet voorzien',11,true);await itemImages(i);}}
 if(used.size){heading('Achtergrond bij dit rapport');text('Vaste Q-HOME-toelichting op basis van Loxone-documentatie. Tekstversie '+p.knowledge.version+'. De genoemde PDF-pagina’s verwijzen naar de aangeleverde bronnen.',9);const refs=new Map();for(const t of used.values())for(const r of t.sources){if(!refs.has(r.id))refs.set(r.id,new Set());r.pages.forEach(n=>refs.get(r.id).add(n));}for(const [id,pages] of refs){const source=p.knowledge.sources.find(s=>s.id===id);text(source.title+' · PDF p. '+[...pages].sort((a,b)=>a-b).join(', '),9);}}
 for(const i of p.items.filter(i=>i.configuration==='undecided'&&hasReportImages([i]))){heading(i.name+' · nog te controleren');await itemImages(i);}
 const pages=pdf.getPages();pages.forEach((pg,i)=>{pg.drawRectangle({x:0,y:832,width:595.28,height:10,color:rgb(.70,.88,.40)});const a=logo.scaleToFit(56,56),b=partner.scaleToFit(160,50);pg.drawImage(logo,{x:45,y:766,width:a.width,height:a.height});pg.drawImage(partner,{x:550-b.width,y:766,width:b.width,height:b.height});pg.drawText('FASE 5 - PROGRAMMATIE'+(draft?' / CONCEPT':''),{x:45,y:745,size:9,font:bold,color:muted});pg.drawLine({start:{x:45,y:42},end:{x:550,y:42},thickness:.5,color:rgb(.85,.89,.90)});pg.drawText(`${i+1} / ${pages.length}`,{x:505,y:28,size:9,font,color:muted});});await appendConfigAnnex(pdf,p);return pdf.save();
}

