import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QuotationState} from '../app/hubs/performance/sales/Quotations';
import type {Project} from './projects';
const project: Project={id:'p',companyCode:'WARCO',companyName:'Warco',externalSource:'PLENION',name:'Testmap',customer:'',owner:'',status:'Actief',statusColor:'',dueDate:'2026-01-01',createdAt:'2026-01-01',sourceSeenAt:'2026-01-01',tasks:[],sourceDocuments:[{sourceId:'q',number:'Q1',name:'Testdocument',description:'',statusCode:'02',statusLabel:'02 - Offerte',documentType:'601',versionNumber:'1',revisionClosed:false,closed:false}]};
const render=(loading=false,error='',projects=[project])=>renderToStaticMarkup(createElement(QuotationState,{projects,loading,error,retry:()=>{}}));
test('loading and error hide stale data and totals; error provides retry',()=>{
  assert.match(render(true),/role="status"/);
  assert.doesNotMatch(render(true),/Testdocument|Offertes per fase/);
  assert.match(render(false,'Warco: geen toegang'),/role="alert"/);
  assert.match(render(false,'Warco: geen toegang'),/Opnieuw proberen/);
  assert.doesNotMatch(render(false,'failure'),/Testdocument|Offertes per fase/);
});
test('empty scope and missing documents have explicit empty states',()=>{
  assert.match(render(false,'',[]),/Geen geïmporteerde Plenion-projecten/);
  assert.match(render(false,'',[{...project,sourceDocuments:[]}]),/Geen actuele offertes met status/);
});
test('real records show company and original status, missing values never use Portal timestamps',()=>{
  const html=render();
  assert.match(html,/Warco/); assert.match(html,/Testdocument/); assert.match(html,/02 - Offerte/);
  assert.match(html,/Niet beschikbaar/); assert.doesNotMatch(html,/01\/01\/2026|526k|63%|9,4 dagen/);
  assert.match(render(false,'',[{...project,sourceDocuments:[{...project.sourceDocuments![0],dates:{created_date:'2026-11-30',document_date:'2026-12-01'}}]}]),/30\/11\/2026/);
});

test('monthly statistics show creation month and corrected won phase; excluded statuses stay hidden',()=>{
  const html=render(false,'',[{...project,sourceDocuments:[
    {...project.sourceDocuments![0],statusCode:'07',statusLabel:'07 - In uitvoering',dates:{created_date:'2026-11-30',document_date:'2026-12-01'}},
    {...project.sourceDocuments![0],sourceId:'lost',name:'Excluded lost record',statusCode:'04'},
  ]}]);
  assert.match(html,/Jaar 2026/); assert.match(html,/Offertes per aanmaakmaand/); assert.match(html,/Gewonnen/); assert.match(html,/30\/11\/2026/);
  assert.doesNotMatch(html,/Excluded lost record|Niet vastgesteld|geen gewonnen offerte/);
  assert.match(html,/startmoment van de offerte/);
});

test('dashboard exposes period controls, expandable parts and measured SLA coverage',()=>{
  const base=project.sourceDocuments![0];
  const html=render(false,'',[{...project,sourceSeenAt:'2026-12-01',sourceDocuments:[
    {...base,sourceId:'one',number:'Q1',name:'Leidingen',statusCode:'03',dates:{created_date:'2026-11-20',status_date:'2026-11-25'}},
    {...base,sourceId:'two',number:'Q2',name:'Warmtepomp',statusCode:'07',dates:{created_date:'2026-11-20',status_date:'2026-11-30'}},
  ]}]);
  assert.match(html,/<select[^>]*>.*2026/s);
  assert.match(html,/Maand<select/);
  assert.match(html,/Jaar 2026/);
  assert.match(html,/<details class="offer-group">/);
  assert.match(html,/2 offertes \/ deeloffertes/);
  assert.match(html,/Leidingen/); assert.match(html,/Warmtepomp/);
  assert.match(html,/5 dagen/); assert.match(html,/1 van 2 offertes meetbaar/);
  assert.match(html,/Offertes per aanmaakmaand/);
  assert.doesNotMatch(html,/NaN|Infinity|63,0%|5,26M/);
});

test('status dropdown offers all phases and defaults to all statuses',()=>{
  const html=render();
  assert.match(html,/<select aria-label="Status"><option value="all" selected="">Alle statussen/);
  for(const label of ['In opmaak','Voltooid door calculator','Verstuurd','Gewonnen']) assert(html.includes('value="'+label+'"'));
});

test('draft folder without child offers appears in the dashboard and explains counting',()=>{
  const html=render(false,'',[{...project,name:'1980 · PTL_HAALTERT_Pontweg Lot 04',
    externalId:'1980',sourceRecordId:'19800',sourceStatusCode:'01',
    sourceStatusLabel:'01 - Calculatie (Offerte Opmaak)',sourceDates:{created_date:'2026-11-20'},
    sourceDocuments:[]}]);
  assert.match(html,/PTL_HAALTERT_Pontweg Lot 04/);
  assert.match(html,/Offertes per aanmaakmaand/);
  assert.match(html,/20\/11\/2026/);
  assert.match(html,/1 offerte</);
  assert.match(html,/zolang er geen actuele gekoppelde offerte is/);
  assert.doesNotMatch(html,/de projectmap telt niet mee|projectmappen tellen niet mee/);
});

test('overview renders calculation price, total, average and partial coverage',()=>{
  const base=project.sourceDocuments![0];
  const html=render(false,'',[{...project,sourceDocuments:[
    {...base,sourceId:'one',extraFields:{CalcPrijs:'100.20'},dates:{created_date:'2026-11-01'}},
    {...base,sourceId:'two',extraFields:{CalcPrijs:'0'},dates:{created_date:'2026-11-01'}},
    {...base,sourceId:'missing',dates:{created_date:'2026-11-01'}},
  ]}]);
  assert.match(html,/Prijs calculatie project/);
  assert.match(html,/100,20/); assert.match(html,/50,10/); assert.match(html,/0,00/);
  assert.match(html,/2 van 3 offertes met bedrag/); assert.match(html,/excl\. btw/);
  assert.doesNotMatch(html,/Offertebedragen niet aangeleverd/);
});

test('deadline and structured source status history appear on each offer',()=>{
  const html=render(false,'',[{...project,sourceDates:{deadline:'2026-12-04'},sourceStatusEvents:[{sourceRecordId:'q',recordNumber:'Q1',kind:'transition',fromStatusCode:'01',fromStatusLabel:'01',statusCode:'02',statusLabel:'Calculator voltooid',sourceChangedAt:null,previousObservedAt:'2026-12-01T10:00:00Z',observedAt:'2026-12-01T11:00:00Z'}],sourceDocuments:[{...project.sourceDocuments![0],dates:{created_date:'2026-11-30'}}]}]);
  assert.match(html,/Projectdeadline/);assert.match(html,/04\/12\/2026/);
  assert.match(html,/Statusgeschiedenis \(1\)/);assert.match(html,/01 → 02/);
  assert.match(html,/Exacte wijzigingsdatum niet aangeleverd/);assert.match(html,/Gewijzigd tussen de bronstanden/);
});

test('executive PDF export is available only after successful data loading',()=>{
  assert.match(render(),/Executive PDF exporteren/);
  assert.doesNotMatch(render(true),/Executive PDF exporteren/);
  assert.doesNotMatch(render(false,'Ophalen mislukt'),/Executive PDF exporteren/);
});


test('combination chart renders purple bars, green line, dual axes, accessible month tooltips and missing amounts',async()=>{
  const {default:MonthlyQuotationChart,monthlyTooltip}=await import('../app/hubs/performance/sales/MonthlyQuotationChart');
  const {quotationData}=await import('./sales-quotations');
  const {monthlyQuotationData}=await import('./sales-monthly-quotations');
  const base=project.sourceDocuments![0];
  const rows=quotationData([{...project,sourceSeenAt:'2026-12-01',sourceDocuments:[
    {...base,sourceId:'a',statusCode:'03',dates:{created_date:'2026-01-01',status_date:'2026-01-03'},extraFields:{CalcPrijs:'120.20'}},
    {...base,sourceId:'b',statusCode:'03',dates:{created_date:'2026-02-01',status_date:'2026-02-03'}},
    {...base,sourceId:'c',statusCode:'03',dates:{created_date:'2026-03-01',status_date:'2026-03-03'},extraFields:{CalcPrijs:'0'}},
  ]}]).quotations;
  const html=renderToStaticMarkup(createElement(MonthlyQuotationChart,{rows,year:'2026'}));
  assert.match(html,/Jaar 2026/); assert.match(html,/Aantal offertes \/ deeloffertes/);assert.doesNotMatch(html,/Jaar verzending/);
  assert.match(html,/EUR excl. btw/); assert.match(html,/stroke="#54b954"/); assert.match(html,/stop-color="#6838ef"/);
  assert.equal((html.match(/role="button"/g)||[]).length,12);
  assert.match(html,/tabindex="0"/); assert.match(html,/februari 2026.*1 offertes \/ deeloffertes.*Niet beschikbaar.*1 bedragen ontbreken/);
  assert.match(html,/<path data-series="value" d=" M[^"]* M/); // Missing February breaks the line.
  assert.match(monthlyTooltip(monthlyQuotationData(rows,'2026').months[0]),/120,20/);
  assert.doesNotMatch(html,/NaN|Infinity/);
});


test('shared combination chart keeps purple counts independent of zero, missing and large amounts',async()=>{
  const {default:MonthlyQuotationChart}=await import('../app/hubs/performance/sales/MonthlyQuotationChart');
  const {quotationData}=await import('./sales-quotations');
  const renderPrice=(price:string|undefined)=>{
    const base=project.sourceDocuments![0];
    const rows=quotationData([{...project,sourceSeenAt:'2026-12-01',sourceDocuments:Array.from({length:9},(_,index)=>({...base,sourceId:String(index),statusCode:'03',dates:{created_date:'2026-10-01',status_date:'2026-10-03'},extraFields:{CalcPrijs:price??null}}))}]).quotations;
    return renderToStaticMarkup(createElement(MonthlyQuotationChart,{rows,year:'2026'}));
  };
  const bars=(html:string)=>html.match(/<rect data-series="count"[^>]+/g)!.map(tag=>tag.replace(/fill="[^"]*"/g,''));
  const zero=renderPrice('0');
  for(const price of [undefined,'-12.50','5000000.00','100.20']) assert.deepEqual(bars(renderPrice(price)),bars(zero));
  // EUR 0 and zero counts use the same plotting baseline, on separate axes.
  const points=[...zero.matchAll(/<circle[^>]* cy="([^"]+)"/g)].map(match=>Number(match[1]));
  const bottoms=bars(zero).map(tag=>Number(/ y="([^"]+)"/.exec(tag)![1])+Number(/ height="([^"]+)"/.exec(tag)![1]));
  assert(points.length>0); assert(points.every(y=>bottoms.every(bottom=>y===bottom)));
  assert(zero.indexOf('data-series="value"')>zero.lastIndexOf('data-series="count"'));
  assert.equal((zero.match(/<line /g)||[]).length,5); // One set of gridlines.
  assert.match(zero,/oktober 2026.*9 offertes \/ deeloffertes.*0,00/);
  assert.match(renderPrice(undefined),/oktober 2026.*9 offertes \/ deeloffertes.*Niet beschikbaar.*9 bedragen ontbreken/);
  assert.match(zero,/Eén grafiekvlak/);
});


test('dashboard chart shares the creation year and has no independent 2023 sending selector',()=>{
  const base=project.sourceDocuments![0];
  const html=render(false,'',[{...project,sourceSeenAt:'2026-12-02',sourceDocuments:[
    {...base,sourceId:'current',statusCode:'02',dates:{created_date:'2026-12-01'},extraFields:{CalcPrijs:'18677.08'}},
    {...base,sourceId:'old',statusCode:'03',dates:{created_date:'2023-10-01',status_date:'2023-10-02'}},
  ]}]);
  assert.match(html,/Jaar aanmaak<select/);assert.doesNotMatch(html,/Jaar verzending/);
  assert.match(html,/Offertes per aanmaakmaand · 2026/);
  assert.match(html,/december 2026.*1 offertes \/ deeloffertes.*18.677,08/);
  assert.doesNotMatch(html,/oktober 2023 ·/);
  assert.equal((html.match(/<select/g)||[]).length,3);
});

test('deadline is explicit per offer, inherits only a received project date and flags missing source values',()=>{
  const base=project.sourceDocuments![0];
  const html=render(false,'',[{...project,sourceDates:{created_date:'2026-11-20',deadline:'2026-12-04'},sourceDocuments:[
    {...base,sourceId:'own',dates:{created_date:'2026-11-20',deadline:'2026-12-03'}},
    {...base,sourceId:'inherited',dates:{created_date:'2026-11-20'}},
  ]}]);
  assert.match(html,/<dt>Offertedeadline<\/dt><dd>03\/12\/2026/);
  assert.match(html,/<dt>Offertedeadline \(project\)<\/dt><dd>04\/12\/2026/);
  const missing=render(false,'',[{...project,sourceDocuments:[{...base,dates:{created_date:'2026-11-20'}}]}]);
  assert.match(missing,/Deadline niet ontvangen/);assert.match(missing,/Bronwaarde ontbreekt in de laatste import/);
});

test('Q-box settings expose creation date and deadline as fixed fields without changing the saved extra selection',async()=>{
  const {ColumnSettings}=await import('../app/tools/middleware/qbox/ColumnSettings');
  const data:import('./qbox-monitor').Monitor={configuration:{commandPollAt:null,syncRequestId:null,syncAcknowledgedId:null,syncRequestedAt:null,projectFilter:null,availableStatuses:[],revision:1,appliedRevision:1,selectedColumns:[],schemaColumns:['DatCre','Deadline','CalcPrijs'],schemaReportedAt:'2026-12-02',readerVersion:'3.12'},state:'healthy',lastContactAt:null,lastImport:null,events:[],expectedIntervalMinutes:15,columns:[{source:'DatCre',field:'created_date'},{source:'Deadline',field:'deadline'}],extraColumns:[{source:'CalcPrijs',label:'Prijs calculatie project',group:'Offertes'}],columnSelectionEnabled:true,exportSchemaVersion:3};
  const html=renderToStaticMarkup(createElement(ColumnSettings,{data,companyCode:'WARCO',canManage:true,onSaved:()=>{}}));
  assert.match(html,/Aanmaakdatum <code>DatCre/);assert.match(html,/Deadline <code>Deadline/);
  assert.equal((html.match(/disabled="" readOnly="" checked=""/g)||[]).length,2);
  assert.match(html,/geen extra selectie nodig/);assert.match(html,/0 extra velden gekozen/);
  assert.match(html,/Geen openstaande wijzigingen/);
});
