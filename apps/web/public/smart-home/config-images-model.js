export const MAX_IMAGE_DATA=3*1024*1024,MAX_PROJECT_IMAGE_DATA=12*1024*1024,MAX_IMAGES=6;
export function parseConfigImages(raw){if(raw==null)return [];if(!Array.isArray(raw)||raw.length>MAX_IMAGES)throw new Error('Maximaal 6 configuratiebeelden per functie.');const ids=new Set();return raw.map(r=>{
 if(!r||typeof r.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(r.id)||ids.has(r.id)||typeof r.name!=='string'||r.name.length>500||typeof r.caption!=='string'||r.caption.length>500||typeof r.dataUrl!=='string'||r.dataUrl.length>MAX_IMAGE_DATA||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(r.dataUrl)||!/^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)/.test(r.dataUrl)||!Number.isInteger(r.width)||!Number.isInteger(r.height)||r.width<1||r.height<1||r.width>2560||r.height>2560)throw new Error('Ongeldig configuratiebeeld in het projectbestand.');
 if(r.includeInReport!==undefined&&typeof r.includeInReport!=='boolean')throw new Error('Ongeldige rapportkeuze voor beeld.');
 ids.add(r.id);return {id:r.id,name:r.name,caption:r.caption,includeInReport:r.includeInReport===true,dataUrl:r.dataUrl,width:r.width,height:r.height};
 });}
export const imageDataSize=p=>p.items.reduce((n,i)=>n+(i.images||[]).reduce((s,a)=>s+a.dataUrl.length,0),0);

export const selectedReportImages=p=>p.items.flatMap(item=>(item.images||[]).filter(image=>image.includeInReport===true).map(image=>({item,image})));
