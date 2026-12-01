import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {quotationData,projectQuotationTiming,quotationAge} from './sales-quotations';
import {buildSalesBoardReport} from './sales-board-report';
import {boardProjectRows,createSalesBoardPdf} from './sales-board-pdf';
import type {Project,PlenionDocument} from './projects';
const document:PlenionDocument={sourceId:'q',number:'Q1',name:'Offerte',description:'',statusCode:'01',statusLabel:'01 - In opmaak',documentType:'601',versionNumber:'1',revisionClosed:false,closed:false,dates:{created_date:'2026-11-20',deadline:'2026-12-03'},extraFields:{CalcPrijs:'1250.00'}};
const project:Project={id:'p',companyCode:'WARCO',companyName:'Warco',externalSource:'PLENION',name:'Project René - warmtepomp',customer:'',owner:'',status:'Actief',statusColor:'',dueDate:null,tasks:[],sourceDates:{created_date:'2026-11-10',deadline:'2026-12-04'},sourceDocuments:[document],sourceSeenAt:'2026-12-01T10:00:00Z'};
const generatedAt=new Date('2026-12-01T12:00:00Z');

test('project timing uses source project start and deadline, with explicit offer fallback and completed wording',()=>{
  const rows=quotationData([project]).quotations;
  const timing=projectQuotationTiming(project,rows,'2026-12-01');
  assert.equal(timing.openDays,21);assert.equal(timing.ageLabel,'21 dagen open');assert.equal(timing.countdown.label,'Nog 3 dagen');assert.equal(timing.startOrigin,'Project aangemaakt');
  const fallback=projectQuotationTiming({...project,sourceDates:null,createdAt:'2020-01-01'},rows,'2026-12-01');
  assert.equal(fallback.openDays,11);assert.equal(fallback.startOrigin,'Oudste open offerte');assert.equal(fallback.deadlineAt,'2026-12-03');
  const closed=projectQuotationTiming(project,rows.map(row=>({...row,stage:'Gewonnen'})),'2026-12-10');
  assert.equal(closed.isOpen,false);assert.equal(closed.ageLabel,'30 dagen sinds aanmaak');assert.equal(closed.countdown.tone,'done');
  assert.equal(quotationAge('2026-12-01','2026-12-01',true).openDays,0);
  assert.equal(quotationAge('2026-12-02','2026-12-01',true).openDays,null);
  assert.equal(quotationAge(null,'2026-12-01',true).ageLabel,'Aanmaakdatum onbekend');
});
test('board snapshot follows year, month and status; project risks consider all parts of selected projects',()=>{
  const projects=[{...project,sourceDates:{created_date:'2026-11-01',deadline:'2026-11-30'},sourceDocuments:[document,{...document,sourceId:'won',statusCode:'05',dates:{created_date:'2026-11-25'}}]},
    {...project,id:'outside',sourceDocuments:[{...document,sourceId:'other',dates:{created_date:'2025-11-20'}}]}];
  const report=buildSalesBoardReport({projects,company:'Warco',year:'2026',month:'11',status:'Gewonnen',generatedAt});
  assert.equal(report.view.rows.length,1);assert.equal(report.groups.length,1);assert.equal(report.overdue,1);assert.equal(report.active,1);
  assert.equal(report.groups[0].rows.length,1);assert.equal(report.groups[0].allRows.length,2);
  assert.equal(report.period,'november 2026');assert.equal(report.statusLabel,'Gewonnen');assert.equal(report.view.totalValue,1250);
});
test('missing dates, deadlines and amounts are not fabricated; calendar day uses Brussels',()=>{
  const noData={...project,sourceDates:null,sourceDocuments:[{...document,dates:{created_date:'2026-11-20'},extraFields:{}}]};
  const report=buildSalesBoardReport({projects:[noData],company:'Warco',year:'2026',month:'all',status:'all',generatedAt:new Date('2026-12-01T23:30:00Z')});
  assert.equal(report.today,'2026-12-02');assert.equal(report.missingDeadlines,1);assert.equal(report.view.totalValue,null);assert.equal(report.view.averageSla,null);
  const empty=buildSalesBoardReport({projects:[],company:'Warco',year:'2026',month:'all',status:'all',generatedAt});
  assert.equal(empty.groups.length,0);assert.equal(empty.view.totalValue,null);assert.equal(empty.active,0);
});
test('board appendix includes every selected project beyond screen pagination and preserves company labels',()=>{
  const projects=Array.from({length:27},(_,index)=>({...project,id:String(index),name:'Project '+index,companyCode:index%2?'QHOME':'WARCO',companyName:index%2?'Q-Home':'Warco',sourceDocuments:[{...document,sourceId:String(index)}]}));
  const report=buildSalesBoardReport({projects,company:'Alle bedrijven',year:'2026',month:'all',status:'all',generatedAt});
  const rows=boardProjectRows(report);assert.equal(rows.length,27);assert(rows.some(row=>row[1].startsWith('Project 26\n')));assert(rows.some(row=>row[0]==='Q-Home'));assert.equal(report.view.totalValue,33750);
  const folder=[resolve('apps/web/public/fonts'),resolve('../web/public/fonts')].find(existsSync)!;
  const fonts={regular:readFileSync(resolve(folder,'LiberationSans-Regular.ttf')).toString('base64'),bold:readFileSync(resolve(folder,'LiberationSans-Bold.ttf')).toString('base64')};
  const pdf=createSalesBoardPdf(report,fonts);
  assert(pdf.getNumberOfPages()>=3);assert(pdf.output().startsWith('%PDF-'));
});
