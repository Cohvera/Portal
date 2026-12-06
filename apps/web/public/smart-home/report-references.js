// Public original verified byte-for-byte against the library source on 2026-12-06.
// Match by hash, not only id, so another project/library edition never gets a false page link.
const originals={de83400fcd7b7c08dcd07f0c98ec1c1863256cdf4ccd89b2c49c7145209ce20d:{title:'Loxone Compendium',url:'https://loxone-website-prod.nbg1.your-objectstorage.com/uploads/sites/9/2023/01/Compendium-Long-BENELUX.pdf'}};
export function reportReference(knowledge,topic){
 const refs=(topic?.sources||[]).map(r=>({ref:r,source:knowledge.sources.find(s=>s.id===r.id)}));
 const match=refs.find(r=>originals[r.source?.sha256]&&r.ref.pages.length)||refs.find(r=>r.ref.pages.length);
 if(!match)return null;
 const {ref,source}=match,original=originals[source?.sha256];
 return {title:original?.title||source?.title||ref.id,pages:ref.pages,label:`${original?.title||source?.title||ref.id} · PDF p. ${ref.pages.join(', ')}`,url:original?`${original.url}#page=${ref.pages[0]}`:null};
}
