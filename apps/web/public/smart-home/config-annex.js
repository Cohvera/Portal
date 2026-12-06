import {PDFDocument} from './pdf-lib.js';
export const MAX_ANNEX_BYTES=8*1024*1024;
export function parseConfigAnnex(a){
 if(a==null)return null;
 if(typeof a.name!=='string'||!a.name.length||a.name.length>500||typeof a.includeInReport!=='boolean'||!Number.isInteger(a.pageCount)||a.pageCount<1||a.pageCount>200||typeof a.data!=='string'||a.data.length>Math.ceil(MAX_ANNEX_BYTES/3)*4||!/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(a.data)||a.data.length%4)throw new Error('Ongeldige configuratiebijlage.');
 return {name:a.name,data:a.data,pageCount:a.pageCount,includeInReport:a.includeInReport};
}
async function openAnnex(a){try{const doc=await PDFDocument.load(a.data);if(doc.getPageCount()<1||doc.getPageCount()>200)throw new Error();return doc;}catch{throw new Error('De configuratiebijlage is geen leesbare PDF zonder wachtwoord (maximaal 200 paginas).');}}
export async function appendConfigAnnex(pdf,p){const a=parseConfigAnnex(p.configAnnex);if(!a?.includeInReport)return;const doc=await openAnnex(a);for(const page of await pdf.copyPages(doc,doc.getPageIndices()))pdf.addPage(page);}
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
export function annexSummary(p){const a=p.configAnnex;return a?'<p class="small-note">Configuratiebijlage: '+esc(a.name)+' · '+a.pageCount+' pagina’s · '+(a.includeInReport?'achteraan toegevoegd aan elke rapport-PDF':'niet opgenomen in het rapport')+'.</p>':'';}
export function configAnnexPanel(p){return '<section class="panel"><h2>Loxone-configuratie als PDF-bijlage</h2><p>Voeg de PDF-export van je Loxone-configuratie toe. De originele pagina’s komen achteraan het klantenrapport en worden mee bewaard in het project.</p><label class="field"><span>PDF toevoegen of vervangen · maximaal 8 MB en 200 pagina’s</span><input id="config-annex-file" type="file" accept="application/pdf,.pdf"></label>'+annexSummary(p)+(p.configAnnex?'<label><input id="config-annex-include" type="checkbox" '+(p.configAnnex.includeInReport?'checked':'')+'> Toevoegen als annex aan klantenrapport</label><p><button class="button" id="config-annex-download">Bijlage downloaden</button> <button class="text-button" id="config-annex-remove">Bijlage verwijderen</button></p>':'')+'</section>';}
export function initConfigAnnex({getState,markDirty,render,toast,download}){
 let busy=false;
 document.addEventListener('change',async e=>{
  if(e.target.id==='config-annex-include'&&getState().phase5.configAnnex){getState().phase5.configAnnex.includeInReport=e.target.checked;markDirty();render();}
  if(e.target.id!=='config-annex-file')return;const file=e.target.files[0];e.target.value='';if(!file||busy)return;const state=getState();busy=true;
  try{if(file.size>MAX_ANNEX_BYTES)throw new Error('De configuratie-PDF is te groot (maximaal 8 MB).');const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));const data=btoa(binary),doc=await openAnnex({data}),a=parseConfigAnnex({name:file.name,data,pageCount:doc.getPageCount(),includeInReport:true});if(getState()!==state)return;state.phase5.configAnnex=a;markDirty();render();toast('Configuratie-PDF toegevoegd als annex. Bewaar het project om de bijlage te behouden.');}catch(error){toast(error.message);}finally{busy=false;}
 });
 document.addEventListener('click',e=>{const id=e.target.closest('button')?.id,a=getState().phase5.configAnnex;if(!a)return;if(id==='config-annex-remove'&&confirm('De configuratiebijlage verwijderen?')){getState().phase5.configAnnex=null;markDirty();render();}if(id==='config-annex-download')download(new Blob([Uint8Array.from(atob(a.data),c=>c.charCodeAt(0))],{type:'application/pdf'}),a.name);});
}
