"use client";
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {useCompany} from '../../../PortalShell';
import {useProjects} from '../../../../lib/projects';
import {quotationData, quotationDashboard, quotationCountdown, salesStages, type SalesStage, type QuotationRow} from '../../../../lib/sales-quotations';
import {OfferBars, OfferDonut, monthNames, stageColors} from './QuotationCharts';
import {SourceStatusHistory} from '../../../projects/SourceStatusHistory';
import {formatProjectDate} from '../../../../lib/project-overview';

export default function Quotations() {
  const {can} = useCompany();
  return can('projects.read') ? <QuotationRecords /> : <p role="alert">Je hebt geen toegang tot projectgegeven…12498 tokens truncated…tationCountdown('2026-12-04','In opmaak','2026-12-01').label,'Nog 3 dagen');
  assert.equal(quotationCountdown('2026-12-04','Voltooid door calculator','2026-12-03').label,'Nog 1 dag');
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-04').label,'Vandaag indienen');
  assert.equal(quotationCountdown('2026-12-04','In opmaak','2026-12-05').label,'1 dag te laat');
  for(const stage of ['Verstuurd','Gewonnen'] as const)assert.equal(quotationCountdown('2026-12-04',stage,'2026-12-05').tone,'done');
  assert.equal(quotationCountdown(null,'In opmaak','2026-12-01').label,'Geen offertedeadline');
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
