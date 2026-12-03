import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quotationData, salesStage, quotationSla, quotationDashboard, quotationPriceCents, quotationDeadline, quotationCountdown} from './sales-quotations';
import {supportsAllCompanies, isPerformanceSalesRoute} from './company-routes';
import type {Project, PlenionDocument} from './projects';
const document: PlenionDocument = {sourceId:'12',number:'1809642',name:'Offerte',description:'',statusCode:'02',statusLabel:'02 - Offerte',documentType:'601',versionNumber:'1',revisionClosed:false,closed:false};
const project: Project = {id:'root',name:'Projectmap',customer:'',owner:'',status:'Actief',statusColor:'',dueDate:null,tasks:[],externalSource:'PLENION',companyCode:'QHOME',sourceStatusLabel:'07 - In uitvoering',sourceDocuments:[document]};

test('donut cohorts and grouped details share company-scoped source identities; reset is open', () => {
  const docs = ['01','02','03','04','05'].map(statusCode => ({...document,sourceId:statusCode,statusCode,dates:{created_date:'2026-11-01'}}));
  const source = {...project,sourceDocuments:[...docs,docs[0],{...docs[0],sourceId:'old',revisionClosed:true},{...docs[0],sourceId:'prior',dates:{created_date:'2025-11-01'}}]};
  const data = quotationData([source,{...source,id:'duplicate'}, {...source,id:'warco',companyCode:'WARCO'}]);
  const stats = quotationDashboard(data,'2026','11');
  assert.equal(stats.rows.length,10);
  for (const stage of ['In opmaak','Voltooid door calculator','Verstuurd','Gewonnen','Verloren'] as const) {
    const selected = quotationDashboard(data,'2026','11',stage);
    assert.deepEqual(selected.groups.flatMap(group => group.rows).map(row => row.key).sort(),stats.rows.filter(row => row.stage === stage).map(row => row.key).sort());
    assert.equal(selected.rows.length,stats.counts[stage]);
    assert.equal(selected.groups.length,2);
  }
  const reset = quotationDashboard(data,'2026','11','open');
  assert.equal(reset.rows.length,6);
  assert(reset.groups.flatMap(group=>group.rows).every(row=>!['Gewonnen','Verloren'].includes(row.stage)));
  assert.equal(quotationDashboard(data,'2026','12','open').rows.length,0);
});

test('deadline color boundaries use Brussels calendar days for every status and never other planning dates', () => {
  const root={...project,sourceDates:{deadline:'2026-12-04'},dueDate:'2026-12-04'};
  assert.equal(quotationDeadline(root,{...document,dates:{created_date:'2026-12-04',planned_date:'2026-12-04',delivery_date:'2026-12-04',document_date:'2026-12-04'}}).deadlineAt,null);
  for(const stage of ['In opmaak','Voltooid door calculator','Verstuurd','Gewonnen','Verloren'] as const) {
    for(const [deadline,tone] of [['2026-12-02','late'],['2026-12-03','today'],['2026-12-04','soon'],['2026-12-10','soon'],['2026-12-11','normal']] as const)
      assert.equal(quotationCountdown(deadline,stage,'2026-12-03').tone,tone);
    assert.equal(quotationCountdown(null,stage,'2026-12-03').label,'Niet ingesteld');
  }
});

const draftProject: Project = {...project, id:'haaltert', companyCode:'WARCO',
  name:'1980 · PTL_HAALTERT_Pontweg Lot 04', externalId:'1980', sourceRecordId:'19800',
  sourceStatusCode:'01', sourceStatusLabel:'01 - Calculatie (Offerte Opmaak)',
  sourceDescription:'PTL_HAALTERT_Pontweg Lot 04', sourceDates:{created_date:'2026-11-20'},
  sourceExtraFields:{CalcPrijs:'100.20'}, sourceDocuments:[]};

test('Haaltert and other draft folders count once with their own source date and amount', () => {
  const second = {...draftProject,id:'other',externalId:'1979',sourceRecordId:'19790',sourceDocuments:null};
  const data = quotationData([draftProject,second,{...draftProject,id:'duplicate'}]);
  const view = quotationDashboard(data,'2026','11','In opmaak');
  assert.equal(view.rows.length,2); assert.equal(view.groups.length,2);
  assert.equal(view.counts['In opmaak'],2); assert.equal(view.months[0].total,2);
  assert.equal(view.totalValue,200.40); assert.equal(view.averageValue,100.20);
  assert.equal(view.slaSamples,0); assert.equal(view.rows[0].startedAt,'2026-11-20');
  assert(view.rows.some(row=>row.document.number==='1980'));
  assert.equal(quotationDashboard(data,'2026','12').rows.length,0);
  assert.equal(quotationDashboard(data,'2025','11').rows.length,0);
});

test('any current eligible child replaces the draft folder before period and status filtering', () => {
  for (const statusCode of ['01','02','03','05','06','07']) {
    const data=quotationData([{...draftProject,sourceDocuments:[
      {...document,statusCode,dates:{created_date:'2025-10-01'}},
      {...document,statusCode,dates:{created_date:'2025-10-01'}},
    ]}]);
    assert.equal(data.quotations.length,1);
    assert.equal(data.quotations[0].document.sourceId,document.sourceId);
    assert.equal(quotationDashboard(data,'2026','11','In opmaak').rows.length,0);
    assert.equal(quotationDashboard(data,'2025','10').rows.length,1);
  }
  const undated=quotationData([{...draftProject,sourceDocuments:[document]}]);
  assert.equal(undated.undated,1); assert.equal(undated.quotations.length,1);
  assert.equal(quotationDashboard(undated,'2026','11').rows.length,0);
});

test('historical and excluded children do not suppress a draft folder; other root phases stay excluded', () => {
  const data=quotationData([{...draftProject,sourceDocuments:[
    {...document,revisionClosed:true}, {...document,sourceId:'invoice',statusCode:'09'},
  ]}]);
  assert.equal(data.quotations.length,1);
  assert.equal(data.quotations[0].document.sourceId,draftProject.sourceRecordId);
  for (const code of ['02','03','04','05','06','07','09'])
    assert.equal(quotationData([{...draftProject,sourceStatusCode:code}]).quotations.length,0);
  for (const externalSource of [null,'TEAMLEADER'])
    assert.equal(quotationData([{...draftProject,externalSource}]).quotations.length,0);
  assert.equal(quotationData([{...draftProject,sourceStatusCode:null}]).quotations.length,1);
});

test('draft folder IDs stay company scoped and missing dates and prices remain unknown', () => {
  const data=quotationData([draftProject,{...draftProject,companyCode:'QHOME'},
    {...draftProject,id:'undated',sourceRecordId:'undated',sourceDates:null,sourceExtraFields:null}]);
  assert.equal(data.quotations.length,3); assert.equal(data.undated,1);
  assert.equal(quotationDashboard(data,'2026','11').rows.length,2);
  assert.equal(data.quotations.find(row=>row.document.sourceId==='undated')?.priceCents,null);
});

test('CalcPrijs parses exact decimal cents, including zero; missing or invalid values stay unknown', () => {
  for (const [raw, expected] of [['82208.30',8220830],['82208.300000',8220830],['32087,68',3208768],[' 0.00 ',0],['-12.5',-1250],['1',100]] as const)
    assert.equal(quotationPriceCents({...document,extraFields:{CalcPrijs:raw}}), expected);
  for (const raw of [null,'',' ','NaN','Infinity','12abc','82.208,30','1.234','9007199254740992'])
    assert.equal(quotationPriceCents({...document,extraFields:{CalcPrijs:raw}}), null);
  assert.equal(quotationPriceCents(document),null);
});

test('prices follow period/status/company scope, omit old revisions and duplicates, and count zero', () => {
  const offer = (id: string, price: string | null, statusCode = '03', created_date = '2026-11-01') =>
    ({...document,sourceId:id,statusCode,dates:{created_date},extraFields:{CalcPrijs:price}});
  const source = {...project,sourceExtraFields:{CalcPrijs:'999999'},sourceDocuments:[
    offer('a','82208.30'),offer('b','32087.68'),offer('zero','0'),offer('unknown',null),offer('invalid','bad'),
    offer('won','50','07'),offer('oct','999','03','2026-10-01'),offer('undated','999','03',''),
    {...offer('old','999'),revisionClosed:true},offer('invoice','999','09'),
  ]};
  const data = quotationData([source,{...source,id:'duplicate-parent'}]);
  const view = quotationDashboard(data,'2026','11','Verstuurd');
  assert.equal(view.totalValue,114295.98); assert.equal(view.pricedCount,3);
  assert.equal(view.averageValue,38098.66); assert.equal(view.rows.length,5);
  assert.equal(view.groups[0].totalValue,view.totalValue);
  assert.equal(quotationDashboard(data,'2026','11').totalValue,114345.98);
  assert.equal(quotationDashboard(data,'2026','10').totalValue,999);
  assert.equal(quotationDashboard(data,'2026','12').totalValue,null);
  assert.equal(quotationDashboard(data,'2026','12').averageValue,null);
  const companies=quotationData([source,{...project,companyCode:'WARCO',sourceDocuments:[offer('a','1')]}]);
  assert.equal(quotationDashboard(companies,'2026','11','Verstuurd').totalValue,114296.98);
});

test('only Performance and Sales routes extend the existing all-company boundaries', () => {
  for (const route of ['/hubs/performance','/hubs/performance/sales','/hubs/performance/sales/quotations']) {
    assert.equal(supportsAllCompanies(route),true); assert.equal(isPerformanceSalesRoute(route),true);
  }
  for (const route of ['/projects','/hubs/operations']) assert.equal(supportsAllCompanies(route),true);
  for (const route of ['/','/tasks','/projects/123','/projects/tv','/hubs/operations/123','/hubs/process','/hubs/performance/finance','/hubs/performance/sales-other','/tools','/admin/accounts']) assert.equal(supportsAllCompanies(route),false);
});
test('Sales uses exactly 01/02/03/04/05/06/07, including won execution records', () => {
  for (const [code,stage] of [['01','In opmaak'],['02','Voltooid door calculator'],['03','Verstuurd'],['04','Verloren'],['05','Gewonnen'],['06','Gewonnen'],['07','Gewonnen']]) {
    assert.equal(salesStage(code,'Other label'),stage);
    assert.equal(salesStage('',code + ' - Bronstatus'),stage);
    assert.equal(salesStage(String(Number(code))),stage);
  }
  for (const code of ['00','08','09','10','14','31699','31705','31704','51482']) assert.equal(salesStage(code,'03 - Offerte verstuurd'),null);
  assert.equal(salesStage('','Offerte verstuurd'),null);
  assert.equal(salesStage('04','Offerte verloren'),'Verloren');
  assert.equal(salesStage('07','07 - In uitvoering'),'Gewonnen');
});
test('folders, revisions and excluded statuses never count; IDs are scoped per company', () => {
  const data = quotationData([
    {...project,sourceDocuments:[document,{...document,sourceId:'old',revisionClosed:true},{...document,sourceId:'invoice',statusCode:'09',statusLabel:'09 - Gefactureerd'},{...document,sourceId:'lost',statusCode:'04',statusLabel:'04 - Offerte verloren'}]},
    {...project,id:'duplicate-parent',sourceDocuments:[document]},
    {...project,id:'warco-root',companyCode:'WARCO'},
    {...project,id:'manual',externalSource:null},
    {...project,id:'teamleader',externalSource:'TEAMLEADER'},
  ]);
  assert.equal(data.quotations.length,3);
  assert.equal(quotationData([{...project,sourceDocuments:[]}]).quotations.length,0);
  assert.equal(quotationData([{...project,sourceDocuments:null}]).quotations.length,0);
});
test('won codes participate regardless of document-type text and out-of-WIP', () => {
  const data=quotationData([{...project,sourceDocuments:[
    {...document,statusCode:'05',closed:true},
    {...document,sourceId:'06',statusCode:'06',documentType:''},
    {...document,sourceId:'07',statusCode:'07',statusLabel:'07 - In uitvoering'},
    {...document,sourceId:'14',statusCode:'14',statusLabel:'Offerte',documentType:'offerte'},
  ]}]);
  assert.equal(data.quotations.length,3);
  assert(data.quotations.every(row=>row.stage==='Gewonnen'));
});
test('Aangemaakt starts timing and determines month and year, independent of other dates', () => {
  const data=quotationData([{...project,sourceDates:{created_date:'2020-01-01'},sourceSeenAt:'2026-12-01',sourceDocuments:[
    {...document,sourceId:'a',statusCode:'01',dates:{created_date:'2025-11-30',document_date:'2026-12-01'}},
    {...document,sourceId:'b',statusCode:'07',dates:{created_date:'2026-11-30T23:59:59',sold_date:'2026-12-01',status_date:'2026-12-01'}},
    {...document,sourceId:'c',statusCode:'02',dates:{created_date:'2026-11-01'}},
    {...document,sourceId:'d',statusCode:'03',dates:{created_date:'2026-12-01'}},
  ]}]);
  assert.deepEqual(data.months.map(row=>[row.month,row.total]),[['2026-12',1],['2026-11',2],['2025-11',1]]);
  assert.equal(data.months[1].counts.Gewonnen,1);
  assert.equal(data.months[1].counts['Voltooid door calculator'],1);
  assert.equal(data.quotations.find(row=>row.document.sourceId==='b')?.startedAt,'2026-11-30');
  assert.equal(data.quotations[0].document.sourceId,'d');
});
test('missing or invalid Aangemaakt remains undated, never replaced with other timestamps', () => {
  const data=quotationData([{...project,createdAt:'2026-01-01',sourceDates:{created_date:'2026-02-01'},sourceDocuments:[
    {...document,sourceId:'missing',dates:{document_date:'2026-03-01'}},
    {...document,sourceId:'invalid',dates:{created_date:'2026-02-30'}},
    {...document,sourceId:'absent'},
  ]}]);
  assert.equal(data.quotations.length,3); assert.equal(data.undated,3); assert.equal(data.months.length,0);
  assert(data.quotations.every(row=>row.startedAt===null));
});
test('a status change to won stays in its original creation month', () => {
  const input={...project,sourceDocuments:[{...document,dates:{created_date:'2026-10-12'}}]};
  const before=quotationData([input]);
  const after=quotationData([{...input,sourceDocuments:[{...input.sourceDocuments[0],statusCode:'07',dates:{...input.sourceDocuments[0].dates,status_date:'2026-12-01'}}]}]);
  assert.equal(before.months[0].month,after.months[0].month);
  assert.equal(after.months[0].month,'2026-10'); assert.equal(after.months[0].counts.Gewonnen,1);
});

test('SLA measures calendar days from Aangemaakt to status date only for current 03', () => {
  const source={...project,sourceSeenAt:'2026-12-01T10:00:00Z'};
  const sent={...document,statusCode:'03',dates:{created_date:'2026-11-25T23:59:59',status_date:'2026-11-30T01:00:00',document_date:'2026-11-27'}};
  assert.deepEqual(quotationSla(source,sent),{sentAt:'2026-11-30',slaDays:5,slaBasis:'source'});
  assert.equal(quotationSla(source,{...sent,dates:{created_date:'2026-11-30',status_date:'2026-11-30'}}).slaDays,0);
  for(const code of ['01','02','05','06','07']) assert.equal(quotationSla(source,{...sent,statusCode:code}).slaDays,null);
  for(const dates of [{created_date:'2026-11-30'}, {status_date:'2026-11-30'}, {created_date:'2026-11-30',status_date:'2026-11-29'}, {created_date:'2026-11-30',status_date:'2026-12-02'}, {created_date:'2026-11-30',status_date:'2026-02-30'}]) assert.equal(quotationSla(source,{...sent,dates:dates as Record<string,string|null>}).slaDays,null);
});
test('period-scoped totals, charts, part groups and SLA share the creation-date cohort', () => {
  const source={...project,sourceSeenAt:'2026-12-01T10:00:00Z',sourceDocuments:[
    {...document,sourceId:'a',statusCode:'03',dates:{created_date:'2026-11-20',status_date:'2026-11-25'}},
    {...document,sourceId:'b',statusCode:'03',dates:{created_date:'2026-11-23',status_date:'2026-11-30'}},
    {...document,sourceId:'c',statusCode:'07',dates:{created_date:'2026-11-24',status_date:'2026-11-30'}},
    {...document,sourceId:'d',statusCode:'03',dates:{created_date:'2026-10-01',status_date:'2026-10-31'}},
    {...document,sourceId:'unknown',statusCode:'03'},
  ]};
  const data=quotationData([source,{...source,id:'warco-root',companyCode:'WARCO',sourceDocuments:[{...document,sourceId:'a',dates:{created_date:'2025-11-01'}}]}]);
  const november=quotationDashboard(data,'2026','11');
  assert.equal(november.rows.length,3); assert.equal(november.groups.length,1); assert.equal(november.groups[0].rows.length,3);
  assert.equal(november.groups[0].allRows.length,5);
  assert.equal(november.counts.Gewonnen,1); assert.equal(november.counts.Verstuurd,2);
  assert.equal(november.averageSla,6); assert.equal(november.slaSamples,2);
  assert.equal(november.months.reduce((sum,bucket)=>sum+bucket.total,0),3);
  assert.equal(quotationDashboard(data,'2026','all').rows.length,4);
  assert.equal(quotationDashboard(data,'2025','11').groups[0].project.companyCode,'WARCO');
  assert.equal(quotationDashboard(data,'2026','12').averageSla,null);
  assert.equal(quotationDashboard(data,'2026','12').rows.length,0);
  assert.equal(data.undated,1);
});

test('status selection consistently filters totals, monthly chart, groups and SLA with year/month', () => {
  const data=quotationData([{...project,sourceSeenAt:'2026-12-01',sourceDocuments:[
    {...document,sourceId:'draft',statusCode:'01',dates:{created_date:'2026-11-01'}},
    {...document,sourceId:'calculator',statusCode:'02',dates:{created_date:'2026-11-01'}},
    {...document,sourceId:'sent',statusCode:'03',dates:{created_date:'2026-11-01',status_date:'2026-11-06'}},
    ...['05','06','07'].map(code=>({...document,sourceId:code,statusCode:code,dates:{created_date:'2026-11-02'}})),
    {...document,sourceId:'october',statusCode:'03',dates:{created_date:'2026-10-01',status_date:'2026-10-31'}},
    {...document,sourceId:'prior-year',statusCode:'03',dates:{created_date:'2025-11-01',status_date:'2025-11-30'}},
  ]}]);
  for(const [stage,expected] of [['In opmaak',1],['Voltooid door calculator',1],['Verstuurd',1],['Gewonnen',3]] as const) {
    const view=quotationDashboard(data,'2026','11',stage);
    assert.equal(view.rows.length,expected); assert.equal(view.counts[stage],expected);
    assert.equal(Object.values(view.counts).reduce((sum,n)=>sum+n,0),expected);
    assert.equal(view.months.length,1); assert.equal(view.months[0].month,'2026-11'); assert.equal(view.months[0].total,expected);
    assert.equal(view.groups[0].rows.length,expected); assert.equal(view.groups[0].allRows.length,8);
    assert.equal(view.averageSla,stage==='Verstuurd'?5:null);
    assert.equal(view.slaSamples,stage==='Verstuurd'?1:0);
  }
  assert.equal(quotationDashboard(data,'2026','11','all').rows.length,6);
  assert.equal(quotationDashboard(data,'2026','all','Verstuurd').rows.length,2);
  assert.equal(quotationDashboard(data,'2026','12','Gewonnen').rows.length,0);
});

test('offerte deadlines use only their own record and count calendar days',()=>{
  const root={...project,sourceRecordId:'root-record',sourceDates:{deadline:'2026-12-04'}};
  assert.deepEqual(quotationDeadline(root,document),{deadlineAt:null,deadlineOrigin:null});
  assert.deepEqual(quotationDeadline(root,{...document,dates:{deadline:'2026-12-03'}}),{deadlineAt:'2026-12-03',deadlineOrigin:'offerte'});
  assert.equal(quotationDeadline(root,{...document,dates:{deadline:'2026-02-30'}}).deadlineAt,null);
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-01').label,'Nog 3 dagen');
  assert.equal(quotationCountdown('2026-12-04','Voltooid door calculator','2026-12-03').label,'Nog 1 dag');
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-04').label,'Vandaag indienen');
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-05').label,'1 dag te laat');
  for(const stage of ['Verstuurd','Gewonnen','Verloren'] as const)assert.equal(quotationCountdown('2026-12-04',stage,'2026-12-05').tone,'late');
  assert.equal(quotationCountdown(null,'In opmaak','2026-12-01').label,'Niet ingesteld');
});
test('recorded source sending date survives 03 to won without using the later status date',()=>{
  const root={...project,sourceSeenAt:'2026-12-01',sourceStatusEvents:[{sourceRecordId:document.sourceId,recordNumber:'1',kind:'transition',fromStatusCode:'02',fromStatusLabel:'02',statusCode:'03',statusLabel:'03 - Verstuurd',sourceChangedAt:'2026-11-25',previousObservedAt:'2026-11-24T10:00:00Z',observedAt:'2026-11-26T10:00:00Z'}]};
  const won={...document,statusCode:'05',dates:{created_date:'2026-11-20',status_date:'2026-11-30'}};
  assert.deepEqual(quotationSla(root,won),{sentAt:'2026-11-25',slaDays:5,slaBasis:'source'});
  const estimated={...root,sourceStatusEvents:root.sourceStatusEvents.map(event=>({...event,sourceChangedAt:null}))};
  assert.deepEqual(quotationSla(estimated,won),{sentAt:'2026-11-26',slaDays:6,slaBasis:'sync'});
  const firstSeen={...estimated,sourceStatusEvents:estimated.sourceStatusEvents.map(event=>({...event,kind:'baseline',previousObservedAt:null}))};
  assert.equal(quotationSla(firstSeen,won).slaDays,null);
});

test('a rejected or stale source date in recorded history is not reused as an exact SLA fallback',()=>{
  const root={...project,sourceSeenAt:'2026-12-01',sourceStatusEvents:[{sourceRecordId:document.sourceId,recordNumber:'1',kind:'transition',fromStatusCode:'01',fromStatusLabel:'01',statusCode:'03',statusLabel:'03 - Verstuurd',sourceChangedAt:null,previousObservedAt:null,observedAt:'2026-12-01T10:00:00Z'}]};
  assert.equal(quotationSla(root,{...document,statusCode:'03',dates:{created_date:'2026-11-20',status_date:'2026-11-21'}}).slaDays,null);
});


test('monthly creation cohorts ignore sending month and never duplicate folders or companies', async()=>{
  const {monthlyQuotationData}=await import('./sales-monthly-quotations');
  const sent={...document,statusCode:'03',dates:{created_date:'2025-12-20',status_date:'2026-01-03'},extraFields:{CalcPrijs:'100.20'}};
  const root={...project,sourceSeenAt:'2026-12-01',sourceRecordId:'folder',sourceStatusCode:'01',sourceDates:{created_date:'2026-01-01'},sourceDocuments:[sent,sent,{...sent,sourceId:'old',revisionClosed:true}]};
  const won={...root,companyCode:'WARCO',sourceDocuments:[{...sent,statusCode:'05',dates:{created_date:'2025-12-20',status_date:'2026-04-01'}}],sourceStatusEvents:[{sourceRecordId:document.sourceId,recordNumber:'1',kind:'transition',fromStatusCode:'02',fromStatusLabel:'02',statusCode:'03',statusLabel:'03',sourceChangedAt:'2026-01-05',previousObservedAt:'2026-01-01T10:00:00Z',observedAt:'2026-01-06T10:00:00Z'}]};
  const rows=quotationData([root,{...root,id:'duplicate'},won]).quotations;
  const view=monthlyQuotationData(rows,'2025');
  assert.deepEqual(view.years,['2025']); assert.equal(view.months.length,12);
  assert.equal(view.months[11].total,2); assert.equal(view.months[11].completeValue,200.40);
  assert.equal(view.months[3].total,0); assert.equal(view.months[3].completeValue,0);
  assert(monthlyQuotationData(rows,'2026').months.every(month=>month.total===0));
  assert.equal(monthlyQuotationData(quotationData([root]).quotations,'2025').months[11].total,1);
});

test('monthly amounts distinguish partial, unavailable, zero, negative and invalid source prices', async()=>{
  const {monthlyQuotationData}=await import('./sales-monthly-quotations');
  const sources=[['known','100.20','01'],['missing','','01'],['invalid','oops','02'],['zero','0','03'],['negative','-12.50','04']];
  const rows=quotationData([{...project,sourceSeenAt:'2026-12-01',sourceDocuments:sources.map(([sourceId,price,month])=>({...document,sourceId,statusCode:'03',extraFields:{CalcPrijs:price},dates:{created_date:'2026-'+month+'-02',status_date:'2026-11-30'}}))}]).quotations;
  const months=monthlyQuotationData(rows,'2026').months;
  assert.equal(months[0].total,2); assert.equal(months[0].totalValue,100.20); assert.equal(months[0].averageValue,100.20); assert.equal(months[0].completeValue,null); assert.equal(months[0].missingCount,1);
  assert.equal(months[1].totalValue,null); assert.equal(months[1].completeValue,null);
  assert.equal(months[2].completeValue,0); assert.equal(months[3].completeValue,-12.5);
});

test('monthly creation chart includes prices without sending dates and excludes missing creation dates', async()=>{
  const {monthlyQuotationData}=await import('./sales-monthly-quotations');
  const root={...project,sourceSeenAt:'2026-12-01',sourceDocuments:[{...document,statusCode:'05',dates:{created_date:'2026-01-01'}}],sourceStatusEvents:[{sourceRecordId:document.sourceId,recordNumber:'1',kind:'transition',fromStatusCode:'02',fromStatusLabel:'02',statusCode:'03',statusLabel:'03',sourceChangedAt:null,previousObservedAt:'2026-01-01T10:00:00Z',observedAt:'2026-02-01T10:00:00Z'}]};
  const unknown={...root,companyCode:'WARCO',sourceStatusEvents:[],sourceDocuments:[{...document,statusCode:'03',dates:{created_date:'2026-01-01',status_date:'2026-02-30'}}]};
  const result=monthlyQuotationData(quotationData([root,unknown,{...project,companyCode:'UNDATED',sourceDocuments:[{...document,dates:{status_date:'2026-01-03'}}]}]).quotations,'2026');
  assert.equal(result.unknownCount,1);assert.deepEqual(result.years,['2026']);
  assert.equal(result.months[0].total,2);assert.equal(result.months[1].total,0);
});


test('observed Poperinge prices are plotted in November and December 2026 without requiring sending dates',async()=>{
  const {monthlyQuotationData}=await import('./sales-monthly-quotations');
  // Minimal fixture of the 25 prices/dates/statuses verified in the live detail
  // view, not an import snapshot. Test source IDs only provide stable identity.
  const prices=[...Array(4).fill('18677.08'),...Array(4).fill('18770.88'),...Array(8).fill('6278.79'),...Array(8).fill('276.00'),'72346.80'];
  const rows=quotationData([{...project,sourceDocuments:prices.map((price,index)=>({...document,sourceId:'observed-price-'+index,statusCode:'02',dates:{created_date:index===24?'2026-11-30':'2026-12-01'},extraFields:{CalcPrijs:price}}))}]);
  const overview=quotationDashboard(rows,'2026','all');
  assert.equal(overview.rows.length,25);assert.equal(overview.pricedCount,25);
  assert.equal(overview.totalValue,274576.96);
  assert(rows.quotations.every(row=>row.sentAt===null));
  const monthly=monthlyQuotationData(overview.rows,'2026');
  assert.equal(monthly.months[10].total,1);assert.equal(monthly.months[10].completeValue,72346.80);
  assert.equal(monthly.months[11].total,24);assert.equal(monthly.months[11].completeValue,202230.16);
  assert.equal(monthly.months.reduce((sum,month)=>sum+month.total,0),overview.rows.length);
  assert.equal(Math.round(monthly.months.reduce((sum,month)=>sum+(month.completeValue??0),0)*100),27457696);
  assert.equal(monthlyQuotationData(quotationDashboard(rows,'2026','12','Voltooid door calculator').rows,'2026','12').months.length,1);
  assert.equal(monthlyQuotationData(quotationDashboard(rows,'2026','12','Verstuurd').rows,'2026','12').months[0].total,0);
});
