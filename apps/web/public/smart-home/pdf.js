import {techniques} from './catalog.js';
import {STATUS,allErrors,stats} from './model.js';
import {PDFDocument,StandardFonts,rgb} from './pdf-lib.js';
export async function createProjectPdf(state,{draft=false,audience='installer'}={}){
 if(!['installer','customer'].includes(audience))throw new Error('Onbekende documentversie.');
 const errors=allErrors(state);if(!draft&&errors.length)throw new Error('Vul eerst de ontbrekende gegevens in, of maak een concept-PDF.');
 const technical=audience==='installer',edition=technical?'INSTALLATEUR':'EINDKLANT';
 const pdf=await PDFDocument.create();pdf.setTitle('Integratiedocument - '+edition+' - '+(state.project.name||'Nieuw project'));pdf.setAuthor(state.project.author||'Q-HOME');pdf.setSubject('Integratie met Loxone');
 const asset=async name=>{const response=await fetch(new URL('./assets/'+name,import.meta.url));if(!response.ok)throw new Error('Logo kon niet worden geladen. Probeer de PDF opnieuw.');return response.arrayBuffer();};
 const qLogo=await pdf.embedPng(await asset('q-home-logo.png')),flagshipLogo=await pdf.embedJpg(await asset('loxone-flagship-partner.jpg'));
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const dark=rgb(.07,.14,.18),muted=rgb(.36,.43,.47),green=rgb(.70,.88,.40),pale=rgb(.95,.97,.93),line=rgb(.85,.89,.90),white=rgb(1,1,1),amber=rgb(.69,.39,.07);
 const W=595.28,H=841.89,M=44,WIDTH=W-2*M;let page,y;
 const clean=s=>Array.from(String(s??'').replace(/\t/g,'    ')).map(c=>{if(c==='\n')return c;try{regular.encodeText(c);return c}catch{return '?'}}).join('');
 function short(s,max=70){s=clean(s).replace(/\s+/g,' ');return s.length>max?s.slice(0,max-3)+'...':s;}
 function draw(s,x,yy,size=10,font=regular,color=dark){page.drawText(clean(s),{x,y:yy,size,font,color});}
 function addPage(label='INTEGRATIEDOCUMENT'){page=pdf.addPage([W,H]);page.drawRectangle({x:0,y:H-10,width:W,height:10,color:green});const q=qLogo.scaleToFit(56,56),f=flagshipLogo.scaleToFit(180,56);page.drawImage(qLogo,{x:M,y:H-73,width:q.width,height:q.height});page.drawImage(flagshipLogo,{x:W-M-f.width,y:H-73,width:f.width,height:f.height});draw(label,M,H-93,8,bold,muted);draw(edition+(draft?' / CONCEPT':''),W-180,H-93,8,bold,muted);y=H-121;}
 function ensure(h){if(y-h<62)addPage('VERVOLG / '+edition);}
 function wrap(value,font=regular,size=10,width=WIDTH){const lines=[];for(const para of clean(value).split('\n')){let current='';for(const word of para.split(/\s+/)){if(!word)continue;let rest=word;while(font.widthOfTextAtSize(rest,size)>width){let n=1;while(n<rest.length&&font.widthOfTextAtSize(rest.slice(0,n+1),size)<=width)n++;if(current){lines.push(current);current='';}lines.push(rest.slice(0,n));rest=rest.slice(n);}const next=current?current+' '+rest:rest;if(font.widthOfTextAtSize(next,size)>width){lines.push(current);current=rest}else current=next;}lines.push(current);}return lines;}
 function text(v,{size=10,font=regular,color=dark,gap=7}={}){for(const row of wrap(v,font,size)){ensure(size*1.5);if(row)draw(row,M,y,size,font,color);y-=size*1.45;}y-=gap;}
 function title(v){ensure(65);text(v,{size:25,font:bold,gap:13});}
 function heading(v){ensure(62);y-=9;page.drawRectangle({x:M,y:y-7,width:WIDTH,height:28,color:pale});draw(v,M+10,y+2,11,bold);y-=30;}
 function field(label,value,{fallback=false}={}){if(!String(value??'').trim()&&!fallback)return;ensure(45);text(label,{size:8,font:bold,color:muted,gap:2});text(value||'Nog aan te vullen',{size:10,gap:10});}
 function combined(label,values){field(label,values.filter(Boolean).join(' · '));}
 function status(v){return ({confirmed:'Bevestigd',partial:'Deels mogelijk',impossible:'Niet mogelijk',unknown:'Te controleren'})[v.feasibility];}
 const s=stats(state);
 // A fixed-height first page keeps the summary visible even with long project input.
 addPage('PROJECTSAMENVATTING');title('Alles in één overzicht');text(technical?'Technisch integratieplan met Loxone':'Jouw woning, slim verbonden',{size:12,color:muted,gap:9});
 text('Dit document brengt de specifieke integraties en technieken binnen jouw smarthomesysteem in kaart. Het beschrijft wat we in de huidige uitwerking voorzien hebben: welke toestellen we koppelen, hoe ze samenwerken en welke functies en afspraken daarbij horen.',{size:9,color:muted,gap:12});
 draw(short(state.project.name||'Nieuw project',54),M,y,17,bold);y-=24;
 for(const value of [[state.project.reference,state.project.client].filter(Boolean).join(' · '),state.project.address,[state.project.date,'Versie '+(state.project.version||'1.0'),state.project.author].filter(Boolean).join(' · ')]){draw(short(value,90),M,y,9,regular,muted);y-=16;}
 y-=12;const tiles=[[s.connected,'gekoppeld'],[s.open,'open afspraken'],[Object.values(state.techniques).filter(v=>v.status==='connect'&&v.tested).length,'samen getest']];
 const tw=(WIDTH-20)/3;tiles.forEach(([value,label],i)=>{const x=M+i*(tw+10);page.drawRectangle({x,y:y-62,width:tw,height:70,color:i===0?dark:pale});draw(String(value),x+14,y-18,25,bold,i===0?green:dark);draw(label,x+14,y-44,9,regular,i===0?white:muted);});y-=86;
 draw('TECHNIEK',M,y,8,bold,muted);draw('AFSPRAAK',M+174,y,8,bold,muted);draw('OPLEVERING',M+407,y,8,bold,muted);y-=15;
 for(const t of techniques){const v=state.techniques[t.id];page.drawRectangle({x:M,y:y-20,width:WIDTH,height:28,color:techniques.indexOf(t)%2===0?pale:white});page.drawCircle({x:M+9,y:y-5,size:3,color:v.status==='connect'?green:line});draw(t.name,M+20,y-8,9,bold);draw(v.status==='connect'?status(v)+' / Loxone':STATUS[v.status],M+174,y-8,8,regular,v.status==='undecided'?amber:muted);draw(v.status==='connect'?(v.tested?'Getest':'Te testen'):'-',M+407,y-8,8,regular,muted);y-=28;}
 y-=17;text(draft?'CONCEPT - '+errors.length+' aandachtspunten. Afspraken en technische haalbaarheid kunnen nog wijzigen.':s.open?'Er zijn nog open afspraken. Zie de betrokken fiches voor acties en opvolging.':'De integratieafspraken zijn vastgelegd. De teststatus staat per techniek vermeld.',{size:9,color:draft||s.open?amber:muted});
 for(const t of techniques){const v=state.techniques[t.id];if(v.status!=='connect')continue;addPage(t.group.toUpperCase()+' / INTEGRATIEFICHE');title(t.name);
 combined('Toestel / sensor',[v.brand,v.model]);combined('Locatie en aantal',[v.location,'Aantal: '+v.quantity]);
 // Diagram depicts the agreed information path, never a live measurement.
 ensure(95);const bw=(WIDTH-36)/3;const labels=[t.id==='regenwaterput'?'Sensor in regenwaterput':t.name,'Loxone','Status in de app'];
 labels.forEach((label,i)=>{const x=M+i*(bw+18);page.drawRectangle({x,y:y-41,width:bw,height:48,color:i===1?dark:pale});wrap(label,bold,9,bw-16).slice(0,2).forEach((row,j)=>draw(row,x+8,y-13-j*13,9,bold,i===1?white:dark));if(i<2){const ax=x+bw+3;page.drawLine({start:{x:ax,y:y-17},end:{x:ax+12,y:y-17},thickness:1,color:muted});page.drawLine({start:{x:ax+8,y:y-13},end:{x:ax+12,y:y-17},thickness:1,color:muted});}});y-=65;text('Schematisch overzicht van de gewenste koppeling.',{size:8,color:muted});
 heading('01 / Gewenste werking');for(const fn of v.functions)text('• '+fn,{gap:4});field('Andere wens',v.otherWish);field('Afspraken en uitzonderingen',v.notes);
 field('Haalbaarheid',status(v));
 if(technical){heading('02 / Technische aansluiting');field('Integratiemethode',v.method,{fallback:true});field('Module of interface',v.module,{fallback:true});field('Kabel, voeding en aansluitpunten',v.wiring,{fallback:true});field('Toestelinstellingen / parameters',v.settings,{fallback:true});field('Schema of documentatie',v.documentation,{fallback:true});
 heading('03 / Loxone Config');field('Configuratie: I/O, functieblokken en parameters',v.loxoneConfig,{fallback:true});field('Config-bestand / revisie',v.configReference,{fallback:true});if(v.catalogId)combined('Bron integratie',[v.catalogSource,v.catalogId,v.catalogRevision]);
 }else{heading('02 / Gebruik en meldingen');field('Wat moet je weten?',v.customerInstructions||'De bediening en meldingen worden samen bij de oplevering toegelicht.');}
 if(v.openPoints||v.owner||v.dueDate){heading('Open afspraken');field('Afspraak of beperking',v.openPoints);combined('Opvolging',[v.owner,v.dueDate]);}
 heading(technical?'04 / Controle bij oplevering':'03 / Samen controleren');field('Te testen',v.testPlan||'De afgesproken functies samen controleren.');field('Teststatus',v.tested?'Afgesproken functies samen getest':'Nog niet getest');combined('Controle uitgevoerd',[v.testDate,v.tester]);field('Resultaat of resterende actie',v.testResult);
 }
 if(errors.length&&draft){addPage('CONCEPT / AANDACHTSPUNTEN');title('Nog af te ronden');text('Vul deze punten aan voordat je een definitief document maakt.',{color:muted});for(const e of errors.filter(e=>technical||!e.text.includes('Loxone Config')))text('• '+e.text,{size:9,gap:5});}
 // Full metadata is repeated without truncation outside the compact cover.
 addPage('PROJECTGEGEVENS');title('Documentgegevens');for(const [label,key] of [['Project','name'],['Referentie','reference'],['Klant','client'],['Adres','address'],['Opsteller','author'],['Datum','date'],['Versie','version']])field(label,state.project[key]);text(technical?'Installateursversie: technische invulling volgens de projectfiche. Config-referenties zijn verwijzingen; er wordt geen .Loxone-bestand gegenereerd.':'Klantversie: afgesproken werking, gebruik en oplevering.',{size:9,color:muted});
 const pages=pdf.getPages();for(let i=0;i<pages.length;i++){const p=pages[i];p.drawLine({start:{x:M,y:40},end:{x:W-M,y:40},thickness:.5,color:line});p.drawText(short(state.project.reference||state.project.name||'Q-HOME',62),{x:M,y:25,size:8,font:regular,color:muted});p.drawText(`${edition} · ${i+1} / ${pages.length}`,{x:W-M-136,y:25,size:8,font:regular,color:muted});}
 return pdf.save();
}
