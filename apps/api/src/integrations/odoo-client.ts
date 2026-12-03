import {createCipheriv, createDecipheriv, randomBytes} from 'node:crypto';

export type OdooSettings = {database:string; apiKey:string; companyId:number};
export class OdooError extends Error {}
export function encryptionKey() {
  const key=process.env.ODOO_TOKEN_ENCRYPTION_KEY??'';
  if(!/^[a-f0-9]{64}$/i.test(key)) throw new OdooError('Stel eerst de Odoo-versleutelingssleutel in op de server.');
  return Buffer.from(key,'hex');
}
export function seal(value:string) {
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',encryptionKey(),iv);
  const encrypted=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64');
}
export function unseal(value:string) {
  const data=Buffer.from(value,'base64'),cipher=createDecipheriv('aes-256-gcm',encryptionKey(),data.subarray(0,12));
  cipher.setAuthTag(data.subarray(12,28));
  return Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8');
}
export function odooOrigin() {
  const url=new URL(process.env.ODOO_URL||'https://odoo.cohvera.be');
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash) throw new OdooError('Gebruik een geldig HTTPS-adres voor ODOO_URL.');
  return url.origin;
}
/** Shared transport for server-side module adapters. No browser receives Odoo credentials. */
export class OdooClient {
  constructor(private readonly settings:OdooSettings,private readonly send:typeof fetch=fetch){}
  async call<T>(model:string,method:string,args:Record<string,unknown>={}):Promise<T> {
    if(!/^[a-z][a-z0-9_.]*$/.test(model)||!/^[a-z][a-z0-9_]*$/.test(method)) throw new OdooError('Ongeldige Odoo-aanroep.');
    let response:Response;
    try {response=await this.send(`${odooOrigin()}/json/2/${model}/${method}`,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{Authorization:`Bearer ${this.settings.apiKey}`,'Content-Type':'application/json','X-Odoo-Database':this.settings.database},
      body:JSON.stringify({...args,context:{...(args.context as object??{}),allowed_company_ids:[this.settings.companyId],lang:'nl_BE'}}),
    });} catch {throw new OdooError('Odoo is niet bereikbaar of de aanvraag duurde te lang. Probeer opnieuw; vaste projectcodes voorkomen duplicaten.');}
    if(!response.ok) throw new OdooError(response.status===401||response.status===403?'Odoo weigert toegang. Controleer de API-sleutel en bedrijfsrechten.':response.status===404?'Odoo 20 JSON-2 of de Cohvera-uitbreiding is niet beschikbaar.':`Odoo-aanvraag mislukt (HTTP ${response.status}). Controleer het Odoo-serverlog.`);
    try{return await response.json() as T;}catch{throw new OdooError('Odoo gaf een ongeldig antwoord.');}
  }
}
