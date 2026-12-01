import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sourceStatusEvents} from './source-status-history';
const observed=new Date('2026-12-01T10:00:00Z');
const doc={sourceId:'d',number:'18001',statusId:'1',statusCode:'01',statusLabel:'01 - In opmaak',revisionClosed:false,dates:{created_date:'2026-11-20',status_date:'2026-11-20'}};
const current={id:'root',number:'1980',statusId:'7',code:'07',label:'07 - In uitvoering',dates:{},documents:[doc]};
const before={sourceRecordId:'root',externalId:'1980',sourceExtraFields:{STAT:'7'},sourceStatusCode:'07',sourceStatusLabel:'07 - In uitvoering',sourceSeenAt:new Date('2026-11-30T10:00:00Z'),sourceDocuments:[doc],sourceStatusEvents:[{sourceRecordId:'root'},{sourceRecordId:'d'}]};
test('first receipt is a baseline, unchanged snapshots do not create transitions',()=>{
  const first=sourceStatusEvents(undefined,current,observed);
  assert.equal(first.length,2); assert(first.every(row=>row.kind==='baseline' && row.previousObservedAt===null));
  assert.deepEqual(sourceStatusEvents(before,current,observed),[]);
  assert.deepEqual(sourceStatusEvents(before,{...current,documents:[{...doc,statusLabel:'01 - renamed'}]},observed),[]);
});
test('01 to 02 records source date and observation interval separately',()=>{
  const events=sourceStatusEvents(before,{...current,documents:[{...doc,statusId:'2',statusCode:'02',statusLabel:'02 - Calculator voltooid',dates:{created_date:'2026-11-20',status_date:'2026-12-01'}}]},observed);
  assert.equal(events.length,1);assert.equal(events[0].kind,'transition');assert.equal(events[0].fromStatusCode,'01');assert.equal(events[0].statusCode,'02');
  assert.equal(events[0].sourceChangedAt,'2026-12-01');assert.equal(events[0].observedAt,observed);assert.equal(events[0].previousObservedAt,before.sourceSeenAt);
});
test('absent, unchanged, future and pre-creation StatDat use observation, never fake source dates',()=>{
  for(const status_date of [null,'2026-11-20','2026-11-25','2026-12-02','2026-11-01']) {
    const [event]=sourceStatusEvents(before,{...current,documents:[{...doc,statusId:'2',statusCode:'02',dates:{created_date:'2026-11-20',status_date}}]},observed);
    assert.equal(event.sourceChangedAt,null);assert.equal(event.kind,'transition');assert.equal(event.observedAt,observed);
  }
});
test('rollout retains the last real baseline before a new transition, including an old sent date',()=>{
  const previous={...before,sourceStatusEvents:[],sourceDocuments:[{...doc,statusId:'3',statusCode:'03',dates:{status_date:'2026-11-29'}}]};
  const events=sourceStatusEvents(previous,{...current,documents:[{...doc,statusId:'5',statusCode:'05',dates:{status_date:'2026-12-01'}}]},observed);
  assert(events.some(row=>row.kind==='baseline' && row.sourceRecordId==='d' && row.statusCode==='03' && row.sourceChangedAt==='2026-11-29' && row.observedAt===before.sourceSeenAt));
  assert(events.some(row=>row.kind==='transition' && row.fromStatusCode==='03' && row.statusCode==='05'));
});
test('new document IDs are baselines, historical revisions are ignored and IDs never merge by name',()=>{
  const events=sourceStatusEvents(before,{...current,documents:[{...doc,sourceId:'new'},{...doc,sourceId:'historic',revisionClosed:true}]},observed);
  assert.equal(events.length,1);assert.equal(events[0].sourceRecordId,'new');assert.equal(events[0].kind,'baseline');
});
