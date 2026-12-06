import {selectedReportImages} from './config-images-model.js';
import {StandardFonts,rgb} from './pdf-lib.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const hasReportImages=items=>items.some(i=>(i.images||[]).some(a=>a.includeInReport===true));
export function reportImagesForItems(items){const images=selectedReportImages({items});return images.length?`<div class="client-image-gallery">${images.map(({item,image})=>`<figure><h3>${esc(item.name)}${item.location?' · '+esc(item.location):''}</h3><img src="${image.dataUrl}" alt="${esc(image.caption||item.name)}" loading="lazy">${image.caption?`<figcaption>${esc(image.caption)}</figcaption>`:''}</figure>`).join('')}</div>`:'';}
export async function createReportImageRenderer(pdf){
 const cache=new Map();
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold),dark=rgb(.08,.15,.19),muted=rgb(.35,.42,.46);
 const clean=s=>Array.from(String(s||'')).map(c=>{try{regular.encodeText(c);return c;}catch{return '?';}}).join('').replace(/\s+/g,' ');
 function wrap(value,size,font,width){const out=[];let line='';for(const word of clean(value).split(' ')){if(font.widthOfTextAtSize(line+(line?' ':'')+word,size)<=width)line+=(line?' ':'')+word;else{if(line)out.push(line);line=word;while(font.widthOfTextAtSize(line,size)>width){let n=line.length;while(n>1&&font.widthOfTextAtSize(line.slice(0,n),size)>width)n--;out.push(line.slice(0,n));line=line.slice(n);}}}if(line)out.push(line);return out;}
 return {async prepare(items,width=486,maxHeight=160){const parts=[];for(const {item,image} of selectedReportImages({items})){
  const name=clean(item.name+(item.location?' · '+item.location:'')),label=name.length>110?name.slice(0,107)+'...':name,titleLines=wrap(label,9,bold,width),captionLines=wrap(image.caption,9,regular,width);
  let embedded;try{embedded=cache.get(image.dataUrl);if(!embedded){embedded=image.dataUrl.startsWith('data:image/png;')?await pdf.embedPng(image.dataUrl):await pdf.embedJpg(image.dataUrl);cache.set(image.dataUrl,embedded);}}catch{throw new Error('Een geselecteerd rapportbeeld kan niet worden geopend. Verwijder het en voeg het opnieuw toe.');}
  const fit=embedded.scaleToFit(width,maxHeight),height=titleLines.length*12+fit.height+captionLines.length*11+32;
  parts.push({height,draw(page,x,top){titleLines.forEach((s,j)=>page.drawText(s,{x,y:top-12-j*12,size:9,font:bold,color:muted}));const imageTop=top-titleLines.length*12-10;page.drawImage(embedded,{x:x+(width-fit.width)/2,y:imageTop-fit.height,width:fit.width,height:fit.height});captionLines.forEach((s,j)=>page.drawText(s,{x,y:imageTop-fit.height-15-j*11,size:9,font:regular,color:dark}));}});
 }return parts;}};
}
