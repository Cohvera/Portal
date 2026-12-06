import {appendConfigAnnex} from './config-annex.js';
import {createReportImageRenderer} from './report-images.js';
import {syncIntegrations} from './integration-sync.js';
import {reportIntegrations,integrationIntro,reportTotals} from './report-integrations.js';
import {PDFDocument,StandardFonts,PDFString,rgb} from './pdf-lib.js';
import {programmingIssues} from './phase5-model.js';
import {iconPath} from './report-icons.js';
import {compactCards,reportStatus} from './compact-report.js';
export async function createProgrammingPdf(state,{draft=false}={}){
 syncIntegrations(state);
 const issues=programmingIssues(state);if(!draft&&issues.length)throw new Error('Vul de ontbrekende rapportgegevens in of download een concept.');
 const p=state.phase5,cards=compactCards(p).filter(c=>c.status!=='absent'||c.includeInReport),pdf=await PDFDocument.create();pdf.setTitle('Jouw woning in één oogopslag - '+state.project.name);pdf.setAuthor(state.project.author||'Q-HOME');
 const imageRenderer=await createReportImageRenderer(pdf);
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const dark=rgb(.08,.15,.19),muted=rgb(.35,.42,.46),white=rgb(1,1,1),green=rgb(.26,.46,.17),amber=rgb(.61,.35,.04),grey=rgb(.42,.46,.49),line=rgb(.84,.88,.89),colors={present:green,partial:amber,planned:amber,unknown:amber,absent:grey};
 const asset=await fetch(new URL('./assets/q-home-logo.png',import.meta.url));if(!asset.ok)throw new Error('Logo kon niet geladen worden.');const logo=await pdf.embedPng(await asset.arrayBuffer());
 const clean=s=>Array.from(String(s||'')).map(c=>{try{regular.encodeText(c);return c}catch{return '?';}}).join('').replace(/\s+/g,' ');
 function lines(s,width,size,font,max){const words=clean(s).split(' '),rows=[];let row='';for(const word of words){if(font.widthOfTextAtSize(row+(row?' ':'')+word,size)<=width)row+=(row?' ':'')+word;else{if(row)rows.push(row);row=word;while(font.widthOfTextAtSize(row,size)>width){let end=row.length;while(end>1&&font.widthOfTextAtSize(row.slice(0,end),size)>width)end--;rows.push(row.slice(0,end));row=row.slice(end);}}}if(row)rows.push(row);if(rows.length>max){rows.length=max;let last=rows[max-1];while(last&&font.widthOfTextAtSize(last+'...',size)>width)last=last.slice(0,-1);rows[max-1]=last+'...';}return rows;}
 function write(page,s,x,y,width,size=9,font=regular,color=dark,max=1){lines(s,width,size,font,max).forEach((t,i)=>page.drawText(t,{x,y:y-i*(size+2),size,font,color}));}

 const visible=cards.filter(c=>c.status!=='absent').sort((a,b)=>Number(!a.active)-Number(!b.active));
 const counts=reportTotals(state,cards);
 const pages=[];let page,top;
 function newPage(){page=pdf.addPage([595.28,841.89]);pages.push(page);top=690;
  page.drawRectangle({x:0,y:832,width:595.28,height:10,color:rgb(.70,.88,.40)});const l=logo.scaleToFit(48,48);page.drawImage(logo,{x:42,y:777,width:l.width,height:l.height});
  write(page,draft?'CONCEPT · FASE 5':'JOUW SLIMME WONING',108,802,445,10,bold,muted);write(page,state.project.name||'Nieuw project',108,778,445,20,bold);write(page,[state.project.client,state.project.address].filter(Boolean).join(' · '),42,749,510,10);
  write(page,`${counts.present} aanwezig   ·   ${counts.partial} deels   ·   ${counts.absent} niet voorzien   ·   ${counts.planned+counts.unknown} open`,42,727,510,10,bold);
  write(page,'Jouw functies met korte uitleg. Klik op een bronverwijzing om verder te lezen.',42,709,510,8.5,regular,muted);
 }
 function link(label,url,x,y,width){write(page,label,x,y,width,7.8,regular,green);if(!url)return;const w=Math.min(width,regular.widthOfTextAtSize(clean(label),7.8));page.drawLine({start:{x,y:y-1.5},end:{x:x+w,y:y-1.5},thickness:.4,color:green});page.node.addAnnot(pdf.context.register(pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,y-3,x+w,y+8],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(url)}})));}
 async function fittedImages(items,base,available,capacity){
  let parts=await imageRenderer.prepare(items);
  const total=a=>base+a.reduce((n,p)=>n+p.height,0);
  if(total(parts)<=available)return parts;
  for(const height of [140,120,100]){const next=await imageRenderer.prepare(items,486,height);if(total(next)<=available)return next;}
  if(total(parts)<=capacity)return parts;
  for(const height of [140,120,100]){parts=await imageRenderer.prepare(items,486,height);if(total(parts)<=capacity)break;}
  return parts;
 }
 newPage();
 for(const [cardIndex,c] of visible.entries()){
  let parts=await fittedImages(c.items,144,top-68,622);
  const next=visible[cardIndex+1];
  if(next&&parts.length){const small=await imageRenderer.prepare(c.items,486,100),nextSmall=await imageRenderer.prepare(next.items,486,100);if(288+14+[...small,...nextSmall].reduce((n,a)=>n+a.height,0)<=top-68)parts=small;}
  const full=144+parts.reduce((n,a)=>n+a.height,0),need=full<=622?full:144+(parts[0]?.height||0);if(top-need<68)newPage();
  const x=42,w=510,h=144,color=colors[c.status];
  page.drawRectangle({x,y:top-h,width:w,height:h,color:white,borderColor:line,borderWidth:.7});page.drawRectangle({x,y:top-h,width:3,height:h,color});
  page.drawRectangle({x:x+10,y:top-41,width:32,height:32,color:c.status==='present'?rgb(.91,.96,.85):c.status==='absent'?rgb(.92,.94,.95):rgb(1,.95,.84)});
  page.drawSvgPath(iconPath(c.key),{x:x+14,y:top-13,scale:1,borderColor:color,borderWidth:1.5});
  write(page,c.title,x+50,top-17,w-62,10.5,bold,dark,2);
  write(page,reportStatus[c.status],x+50,top-42,w-62,7.8,bold,color);
  write(page,c.summary,x+12,top-57,w-24,9,regular,muted,2);
  write(page,c.scope,x+12,top-81,w-24,8.5,bold);
  write(page,c.addition,x+12,top-94,w-24,8.5,regular,dark,2);
  if(c.warning){page.drawCircle({x:x+15,y:top-115,size:2.5,color:amber});write(page,c.warning,x+23,top-118,w-33,7.8,bold,amber);}
  else if(c.active){write(page,'Getest en in orde',x+12,top-118,w-24,7.8,bold,green);}
  if(c.reference){const r=c.reference;let lx=x+12;const title=r.title+' · PDF ';write(page,title,lx,top-134,w-24,7.8,regular,muted);lx+=regular.widthOfTextAtSize(clean(title),7.8);
   for(const [index,n] of r.pages.entries()){const label=(index?', ':'')+'p. '+n,url=r.url?.replace(/#page=\d+$/,'#page='+n),width=x+w-12-lx;if(width<20)break;link(label,url,lx,top-134,width);lx+=regular.widthOfTextAtSize(label,7.8);}
  }else write(page,'Projectspecifiek · geen bibliotheekbron gekoppeld',x+12,top-134,w-24,7.8,regular,muted);
  top-=144;
  for(const part of parts){if(top-part.height<68){newPage();write(page,c.title+' · beelden (vervolg)',54,top-16,486,11,bold);top-=30;}part.draw(page,54,top);top-=part.height;}
  top-=14;
 }

 const integrations=reportIntegrations(state);
 const integrationRows=integrations.map(r=>({heading:r.title+' · '+r.device,body:lines([r.location,r.description,r.openPoints?'Afspraak: '+r.openPoints:''].filter(Boolean).join(' · '),478,8.5,regular,3),status:r.status,passed:r.passed,item:r.item}));
 for(const row of integrationRows)row.parts=await fittedImages([row.item],37+row.body.length*10.5,512,512);
 const intro=lines(integrationIntro,450,9,regular,2);
 const rowHeight=r=>29+r.body.length*10.5;
 const startIntegration=(continued,required=240)=>{if(top<required)newPage();const start=top;write(page,'Integraties'+(continued?' (vervolg)':''),86,top-20,400,12,bold);page.drawSvgPath(iconPath('integrations'),{x:54,y:top-8,scale:1,borderColor:green,borderWidth:1.5});write(page,'INTEGRATIES · OPVOLGING IN FASE 5',86,top-34,400,7.8,bold,muted);intro.forEach((s,i)=>write(page,s,54,top-52-i*11,478,9,regular,muted));top-=78;return start;};
 let integrationTop=startIntegration(false,Math.min(622,78+(integrationRows[0]?rowHeight(integrationRows[0]):18)+(integrationRows[0]?.parts.reduce((n,a)=>n+a.height,0)||0)+100));
 const finishIntegration=()=>{write(page,'Bron: fase 2 · Integratiedocument (eindklant). Configuratie en tests: fase 5.',54,top-8,478,7.8,regular,muted);page.drawRectangle({x:42,y:top-20,width:510,height:integrationTop-top+20,borderColor:line,borderWidth:.7});top-=34;};
 if(!integrationRows.length){write(page,'Er zijn nog geen koppelingen geselecteerd in fase 2.',54,top,478,9,regular,muted);top-=18;}
 for(const row of integrationRows){if(top-rowHeight(row)-8-Math.min(512-rowHeight(row)-8,row.parts.reduce((n,a)=>n+a.height,0))<100){finishIntegration();newPage();integrationTop=startIntegration(true);}write(page,row.heading,54,top,478,10,bold);write(page,row.status,54,top-13,478,8,regular,row.passed?green:amber);row.body.forEach((s,i)=>write(page,s,54,top-26-i*10.5,478,8.5));top-=rowHeight(row)+8;for(const part of row.parts){if(top-part.height<100){finishIntegration();newPage();integrationTop=startIntegration(true);write(page,row.heading+' · beelden (vervolg)',54,top,478,10,bold);top-=22;}part.draw(page,54,top);top-=part.height;}}
 finishIntegration();

 const absent=cards.filter(c=>c.status==='absent');
 if(absent.length){
  const sectionHeading=continued=>{write(page,'Niet voorzien · mogelijkheden voor later'+(continued?' (vervolg)':''),42,top-16,510,11,bold,muted);write(page,'Interesse? Vraag Q-HOME wat mogelijk is in jouw woning.',42,top-32,510,8.5,regular,muted);top-=44;};
  if(top<200)newPage();sectionHeading(false);
  for(const c of absent){
   const summary=lines(c.summary,450,8.5,regular,2),note=c.custom?lines(c.custom,450,8.5,regular,2):[];
   const h=57+summary.length*10.5+(note.length?note.length*10.5+4:0);
   const parts=await fittedImages(c.items,h,top-68,578),full=h+parts.reduce((n,a)=>n+a.height,0);
   if(top-(full<=578?full:h+(parts[0]?.height||0))<68){newPage();sectionHeading(true);}
   page.drawRectangle({x:42,y:top-h,width:510,height:h,color:rgb(.97,.98,.98),borderColor:line,borderWidth:.6});
   page.drawSvgPath(iconPath(c.key),{x:53,y:top-10,scale:.8,borderColor:grey,borderWidth:1.5});
   write(page,c.title,82,top-18,350,10,bold,muted);write(page,'Niet voorzien',461,top-18,82,7.8,regular,grey);
   summary.forEach((s,i)=>write(page,s,54,top-36-i*10.5,486,8.5,regular,muted));
   note.forEach((s,i)=>write(page,s,54,top-40-summary.length*10.5-i*10.5,486,8.5));
   if(c.reference){const r=c.reference;let lx=54;const title=r.title+' · PDF ';write(page,title,lx,top-h+11,486,7.8,regular,muted);lx+=regular.widthOfTextAtSize(clean(title),7.8);for(const [i,n] of r.pages.entries()){const label=(i?', ':'')+'p. '+n;if(540-lx<20)break;link(label,r.url?.replace(/#page=\d+$/,'#page='+n),lx,top-h+11,540-lx);lx+=regular.widthOfTextAtSize(label,7.8);}}
   else write(page,'Projectspecifiek · geen bibliotheekbron gekoppeld',54,top-h+11,486,7.8,regular,muted);
   top-=h;for(const part of parts){if(top-part.height<68){newPage();sectionHeading(true);write(page,c.title+' · beelden (vervolg)',54,top-12,486,10,bold,muted);top-=26;}part.draw(page,54,top);top-=part.height;}top-=8;
  }
 }

 if(!cards.length&&!integrations.length)write(page,'Er zijn nog geen functies opgenomen in dit project.',42,top-20,510,11,regular,muted);
 if(p.configAnnex?.includeInReport){if(top<110)newPage();write(page,'Bijlage: Loxone-configuratie · '+p.configAnnex.name,42,top-22,510,9,bold,muted,2);top-=44;}
 pages.forEach((pg,n)=>{write(pg,'Aanwezig = geconfigureerd. Volledige werking en afspraken: uitgebreid verslag.',42,45,510,8,regular,muted);write(pg,`Versie ${p.reportVersion} · ${p.configDate||'datum open'}${draft?' · '+issues.length+' controlepunten':''}`,42,28,420,8,regular,muted);write(pg,`${n+1} / ${pages.length}`,520,28,40,8,bold,muted);});
 await appendConfigAnnex(pdf,p);return pdf.save();
}

