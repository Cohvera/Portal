import {syncIntegrations} from './integration-sync.js';
import {newPhase5,parsePhase5} from './phase5-model.js';
import {techniques} from './catalog.js';
import {newPhase2,parsePhase2} from './phase2-model.js';
export const STATUS={undecided:'Nog te bepalen',connect:'Koppelen met Loxone',standalone:'Aanwezig zonder koppeling',absent:'Niet voorzien'};
export const today=()=>new Date().toLocaleDateString('sv-SE');
export function blankTechnique(){return {status:'undecided',brand:'',model:'',location:'',quantity:'1',functions:[],otherWish:'',notes:'',method:'',module:'',wiring:'',documentation:'',settings:'',loxoneConfig:'',configReference:'',customerInstructions:'',feasibility:'unknown',openPoints:'',owner:'',dueDate:'',testPlan:'',tested:false,testDate:'',tester:'',testResult:'',catalogId:'',catalogSource:'',catalogRevision:''};}
export function newProject(){return {schemaVersion:9,project:{name:'',reference:'',client:'',address:'',author:'',date:today(),version:'1.0'},techniques:Object.fromEntries(techniques.map(t=>[t.id,blankTechnique()])),phase2:newPhase2(),phase5:newPhase5()};}
export function techniqueErrors(t,v){
 const e=[];
 if(v.status==='undecided')return ['Kies of deze techniek wordt voorzien.'];
 if(v.status!=='connect')return e;
 if(!v.brand.trim())e.push('Vul het merk in.');
 if(!v.model.trim())e.push('Vul het exacte type in.');
 if(!/^\d+$/.test(v.quantity)||Number(v.quantity)<1||Number(v.quantity)>999)e.push('Vul een aantal van 1 tot 999 in.');
 if(!v.functions.length&&!v.otherWish.trim())e.push('Kies een functie of beschrijf een andere wens.');
 if(!v.method.trim())e.push('Vul de integratiemethode in.');
 if(!v.loxoneConfig.trim())e.push('Beschrijf de Loxone Config voor de installateur.');
 if(v.feasibility==='unknown')e.push('Bevestig de technische haalbaarheid.');
 if(['partial','impossible'].includes(v.feasibility)&&!v.openPoints.trim())e.push('Beschrijf de beperking en de verdere afspraak.');
 return e;
}
export function allErrors(s){
 const out=[];
 if(!s.project.name.trim())out.push({id:'project',text:'Projectnaam ontbreekt.'});
 if(!s.project.author.trim())out.push({id:'project',text:'Naam van de opsteller ontbreekt.'});
 if(!s.project.date)out.push({id:'project',text:'Documentdatum ontbreekt.'});
 for(const t of techniques)for(const text of techniqueErrors(t,s.techniques[t.id]))out.push({id:t.id,text:t.name+': '+text});
 return out;
}
export function stats(s){const values=Object.values(s.techniques);return {decided:values.filter(v=>v.status!=='undecided').length,connected:values.filter(v=>v.status==='connect').length,ready:techniques.filter(t=>!techniqueErrors(t,s.techniques[t.id]).length).length,open:values.filter(v=>v.status==='connect'&&(v.openPoints.trim()||v.feasibility==='unknown')).length};}
export function parseProject(raw){
 if(!raw||![1,2,3,4,5,6,7,8,9].includes(raw.schemaVersion)||!raw.project||!raw.techniques)throw new Error('Dit bestand is geen ondersteund Q-HOME-project.');
 const out=newProject();
 for(const k of Object.keys(out.project)){
  if(typeof raw.project[k]!=='string'||raw.project[k].length>3000)throw new Error('Ongeldige projectgegevens.');
  out.project[k]=raw.project[k];
 }
 for(const t of techniques){
  const r=raw.techniques[t.id];if(r===undefined&&t.id==='regenwaterput')continue;if(!r||!Object.hasOwn(STATUS,r.status))throw new Error('Ongeldige techniekgegevens.');
  for(const k of Object.keys(out.techniques[t.id])){
   if(k==='functions'){
    if(!Array.isArray(r[k])||r[k].some(x=>typeof x!=='string'||!t.functions.includes(x)))throw new Error('Ongeldige functiekeuze.');
    out.techniques[t.id][k]=[...new Set(r[k])];
   }else if(k==='tested'){
    if(typeof r[k]!=='boolean')throw new Error('Ongeldige testgegevens.');out.techniques[t.id][k]=r[k];
   }else{
    if(r[k]===undefined&&['catalogId','catalogSource','catalogRevision','loxoneConfig','configReference','customerInstructions'].includes(k))continue;
    if(typeof r[k]!=='string'||r[k].length>20000)throw new Error('Ongeldig invulveld.');out.techniques[t.id][k]=r[k];
   }
  }
  if(!['unknown','confirmed','partial','impossible'].includes(r.feasibility))throw new Error('Ongeldige haalbaarheid.');
  if(!/^\d+$/.test(r.quantity)||Number(r.quantity)<1||Number(r.quantity)>999)throw new Error('Ongeldig aantal.');
 }
 for(const date of [out.project.date,...Object.values(out.techniques).flatMap(t=>[t.dueDate,t.testDate])])if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Ongeldige datum.');
 out.phase2=parsePhase2(raw.phase2);
 out.phase5=parsePhase5(raw.phase5);
 syncIntegrations(out);
 return out;
}

export function serializeProject(state){syncIntegrations(state);return JSON.stringify(state,null,2);}
