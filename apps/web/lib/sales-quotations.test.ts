import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quotationData, salesStage} from './sales-quotations';
import {supportsAllCompanies, isPerformanceSalesRoute} from './company-routes';
import type {Project, PlenionDocument} from './projects';
const document: PlenionDocument = {sourceId:'12',number:'1809642',name:'Offerte',description:'',statusCode:'02',statusLabel:'02 - Offerte',documentType:'601',versionNumber:'1',revisionClosed:false,closed:false};
const project: Project = {id:'root',name:'Projectmap',customer:'',owner:'',status:'Actief',statusColor:'',dueDate:null,tasks:[],externalSource:'PLENION',companyCode:'QHOME',sourceStatusLabel:'07 - In uitvoering',sourceDocuments:[document]};

test('only Performance and Sales routes extend the existing all-company boundaries', () => {
  for (const route of ['/hubs/performance','/hubs/performance/sales','/hubs/performance/sales/quotations']) {
    assert.equal(supportsAllCompanies(route),true); assert.equal(isPerformanceSalesRoute(route),true);
  }
  for (const route of ['/projects','/hubs/operations']) assert.equal(supportsAllCompanies(route),true);
  for (const route of ['/','/tasks','/projects/123','/projects/tv','/hubs/operations/123','/hubs/process','/hubs/performance/finance','/hubs/performance/sales-other','/tools','/admin/accounts']) assert.equal(supportsAllCompanies(route),false);
});
test('Sales uses exactly 01/02/03/05/06/07, including won execution records', () => {
  for (const [code,stage] of [['01','In opmaak'],['02','Voltooid door calculator'],['03','Verstuurd'],['05','Gewonnen'],['06','Gewonnen'],['07','Gewonnen']]) {
    assert.equal(salesStage(code,'Other label'),stage);
    assert.equal(salesStage('',code + ' - Bronstatus'),stage);
    assert.equal(salesStage(String(Number(code))),stage);
  }
  for (const code of ['00','04','08','09','10','14','31699','31705','31704','51482']) assert.equal(salesStage(code,'03 - Offerte verstuurd'),null);
  assert.equal(salesStage('','Offerte verstuurd'),null);
  assert.equal(salesStage('04','Offerte verloren'),null);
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
  assert.equal(data.quotations.length,2);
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
