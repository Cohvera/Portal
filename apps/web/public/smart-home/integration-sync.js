import {techniques} from './catalog.js';
import {newFunction} from './phase5-model.js';
const fields=['status','brand','model','location','quantity','functions','otherWish','method','module','wiring','settings','loxoneConfig','configReference','customerInstructions','feasibility','openPoints'];
const signature=v=>{let h=14695981039346656037n;for(const c of JSON.stringify(fields.map(k=>k==='functions'?[...v[k]].sort():v[k]))){h=BigInt.asUintN(64,(h^BigInt(c.codePointAt(0)))*1099511628211n);}return h.toString(16).padStart(16,'0');};
const resetTest=i=>Object.assign(i,{test:'pending',tester:'',testDate:''});
// One stable integration per technique. Never infer configuration or test success from phase 2.
export function syncIntegrations(state){
 const p=state.phase5;if(!p)return;
 for(const t of techniques){const v=state.techniques[t.id];if(!v)continue;let i=p.items.find(i=>i.integration?.techniqueId===t.id);if(!i&&v.status!=='connect')continue;
  const baseline={name:t.name,location:v.location,description:(v.customerInstructions.trim()||[...v.functions,v.otherWish].filter(Boolean).join('; ')).slice(0,20000),customerNote:v.openPoints||'Nog te programmeren en te testen.'},sig=signature(v);
  if(!i){i=newFunction('integrations',t.name);Object.assign(i,baseline,{configuration:'planned',knowledgeKey:''});i.integration={techniqueId:t.id,signature:sig,baseline,missing:false,reviewRequired:false};p.items.push(i);continue;}
  const meta=i.integration,missing=v.status!=='connect';i.group='integrations';
  if(meta.signature!==sig||meta.missing!==missing){
   for(const k of Object.keys(baseline))if(i[k]===meta.baseline[k])i[k]=baseline[k];
   i.configuration=missing?'undecided':'planned';resetTest(i);meta.reviewRequired=true;
   Object.assign(meta,{signature:sig,baseline,missing});
  }
 }
}
export function integrationSourcePanel(state,i){if(!i.integration)return '';const m=i.integration,v=state.techniques[m.techniqueId],esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));return `<div class="import-source"><strong>${m.missing?'Niet meer als koppeling gekozen in fase 2':m.reviewRequired?'Fase 2 gewijzigd — opnieuw controleren':'Automatisch uit fase 2'}</strong><p>${esc([v.brand,v.model].filter(Boolean).join(' ')||'Merk/type nog te bepalen')}</p><p class="small-note">${m.missing?'Bepaal of deze integratie niet meer voorzien is. Eerdere gegevens blijven bewaard.':'Controleer de uitvoering en vul hieronder de configuratie en praktijktest in.'}</p>${m.reviewRequired?`<label class="function-choice"><input type="checkbox" data-integration-reviewed="${i.id}">Wijziging uit fase 2 gecontroleerd</label>`:''}<button class="text-button" data-tech="${m.techniqueId}">Bronfiche in fase 2 bekijken</button></div>`;}
