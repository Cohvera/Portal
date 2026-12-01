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
test('source labels corroborate proposed IDs; IDs and execution codes alone never imply won', () => {
  for (const [id,label,stage] of [
    ['31699','01 - Calculatie (Offerte Opmaak)','In opmaak'],
    ['31705','02 - Calculatie (Offerte voltooid)','Klaar voor verzending'],
    ['31698','03 - Offerte Verstuurd','Verstuurd'],
    ['31704','04 - Verloren','Verloren'],
    ['51482','05 - Order','Order'],
  ]) {
    assert.equal(salesStage(label,id),stage);
    assert.equal(salesStage('',id),'Niet vastgesteld');
    assert.equal(salesStage('07 - In Uitvoering',id),'Niet vastgesteld');
  }
  assert.equal(salesStage('09 - Gefactureerd'),'Niet vastgesteld');
  assert.equal(salesStage('14 - Onbekende bronstatus'),'Niet vastgesteld');
});
test('folders and historical revisions are never offers, and source IDs are scoped per company', () => {
  const data = quotationData([
    {...project,sourceDocuments:[document,{...document,sourceId:'old',revisionClosed:true},{...document,sourceId:'invoice',statusCode:'09',statusLabel:'09 - Gefactureerd'},{...document,sourceId:'other',statusCode:'',statusLabel:''}]},
    {...project,id:'duplicate-parent',sourceDocuments:[document]},
    {...project,id:'warco-root',companyCode:'WARCO'},
    {...project,id:'manual',externalSource:null},
    {...project,id:'teamleader',externalSource:'TEAMLEADER'},
  ]);
  assert.equal(data.projects.length,3);
  assert.equal(data.documents.length,4);
  assert.equal(data.quotations.length,2);
  assert.equal(data.documents.filter(row => row.quotation === false).length,2);
  assert.equal(quotationData([{...project,sourceDocuments:[]}]).quotations.length,0);
  assert.equal(quotationData([{...project,sourceDocuments:null}]).quotations.length,0);
});
test('neither generic numeric document types nor closure flags prove a quotation or sale', () => {
  const data=quotationData([{...project,sourceDocuments:[
    {...document,statusCode:'07',statusLabel:'07 - In uitvoering',closed:true},
    {...document,sourceId:'14',statusCode:'14',statusLabel:'14 - Onbekend'},
    {...document,sourceId:'closed-offer',closed:true},
  ]}]);
  assert.equal(data.quotations.length,1);
  assert.equal(data.quotations[0].stage,'Offerte / calculatie');
});
