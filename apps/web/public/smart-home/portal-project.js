const params=new URLSearchParams(location.search);
const code=params.get('company'),id=params.get('project');
async function request(url,options={}){
 const response=await fetch(url,{...options,headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'same-origin'});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(response.status===401?'Je sessie is verlopen. Download je reservekopie en meld opnieuw aan in Cohvera.':data.message||'Het dossier kon niet worden verwerkt.');
 return data;
}
export async function openPortalProject(){
 const loading=document.querySelector('#portal-loading');
 try{
  if(!code||!id||code.length>100||id.length>100)throw new Error('Kies eerst een project in Cohvera.');
  const url='/api/companies/'+encodeURIComponent(code)+'/smart-home/projects/'+encodeURIComponent(id);
  const loaded=await request(url);
  loading.remove();
  return {...loaded,url};
 }catch(error){loading.textContent=error.message+' ';const a=document.createElement('a');a.href='/tools/smart-home';a.textContent='Terug naar projectkeuze';loading.append(a);return null;}
}
export async function savePortalProject(portal,data){
 const result=await request(portal.url,{method:'PUT',body:JSON.stringify({version:portal.version,data})});
 portal.version=result.version;
 return result;
}
