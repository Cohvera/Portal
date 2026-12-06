import {reportReference} from './report-references.js';
export const reportStatus={present:'Aanwezig',partial:'Deels aanwezig',planned:'Nog te voorzien',absent:'Niet voorzien',unknown:'Te controleren'};
export const shorten=(s,n=110)=>{s=String(s||'').replace(/\s+/g,' ').trim();if(s.length<=n)return s;return s.slice(0,n-1).replace(/\s+\S*$/,'')+'…';};
const unique=xs=>[...new Set(xs.filter(Boolean).map(s=>s.trim()).filter(Boolean))];
export function compactCards(p){
 const buckets=new Map();for(const i of p.items.filter(i=>!i.integration)){const t=p.knowledge.topics.find(t=>t.id===i.knowledgeKey),key=t?.id||'other';if(!buckets.has(key))buckets.set(key,{key,topic:t,items:[]});buckets.get(key).items.push(i);}
 const order=p.knowledge.topics.map(t=>t.id);return [...buckets.values()].sort((a,b)=>(a.key==='other'?999:order.indexOf(a.key))-(b.key==='other'?999:order.indexOf(b.key))).map(({key,topic,items})=>{
  const active=items.filter(i=>['configured','partial'].includes(i.configuration));
  const uncertain=items.some(i=>i.configuration==='undecided'||i.source&&!i.source.reviewed||i.source?.missing);
  const status=uncertain?'unknown':active.length?(items.some(i=>i.configuration!=='configured')?'partial':'present'):items.some(i=>i.configuration==='planned')?'planned':'absent';
  const rooms=unique(active.map(i=>i.location));
  const scope=rooms.length?shorten(rooms.slice(0,3).join(', '),74)+(rooms.length>3?` + ${rooms.length-3} ruimtes`:''):active.length?`${active.length} functie${active.length===1?'':'s'} in de configuratie`:status==='absent'?'Niet opgenomen in deze woning':'Invulling nog te bevestigen';
  const features=(topic?.options||[]).map(o=>{const count=active.filter(i=>i.confirmedFeatures.includes(o.id)).length;return count?o.label+(count<active.length?` (${count}/${active.length})`:''):'';}).filter(Boolean);
  const notes=unique(items.filter(i=>i.configuration!=='absent').map(i=>i.customerNote));
  const tests=active.filter(i=>i.test==='pending').length,failed=active.filter(i=>i.test==='failed').length;
  const warning=[uncertain?'Controle nodig':'',failed?`${failed} test niet in orde`:'',tests?`${tests} nog te testen`:'',notes.length?`${notes.length} afspraak${notes.length===1?'':'en'}`:''].filter(Boolean).join(' · ');
  const custom=p.reportNotes?.[key]||'';
  const fallback=notes[0]||features.slice(0,2).join(' · ')||unique(active.map(i=>i.description))[0]||'';
  return {includeInReport:p.absentReportSelection?.[key]===true,key,title:topic?.title||'Overige functies',status,summary:shorten(topic?.summary?.split(/(?<=[.!?])\s/)[0]?.replace(/, bijvoorbeeld.*$/,'.')||'Extra functies op maat van deze woning.',120),scope,custom,addition:shorten(custom||fallback||(status==='absent'?'Interesse? Vraag Q-HOME wat mogelijk is in jouw woning.':''),150),warning,notes,features,items,active:active.length,reference:reportReference(p.knowledge,topic)};
 }).filter(c=>{const covered={warmtepomp:'heating',airco:'cooling',ventilatie:'ventilation',deursloten:'access',contacten:'windows',laadpaal:'charging',pv:'energy',batterij:'energy'};return !(c.status==='absent'&&!c.items.some(i=>(i.images||[]).some(a=>a.includeInReport))&&p.items.some(i=>i.integration&&!i.integration.missing&&i.configuration!=='absent'&&covered[i.integration.techniqueId]===c.key));});
}
