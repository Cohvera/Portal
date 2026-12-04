export const odooCompanies = {WARCO:'Warco',QHOME:'Q-Home',TOMME:'Tomme'} as const;
export type OdooCompanyCode = keyof typeof odooCompanies;
export const odooProtocol = 2;
export type OdooCompanyIdentity = {id:number;code:string;name?:string};
export type OdooProjectReference = {companyCode:string;odooCompanyId:number;remoteId:number|null;issue:string|null};
export function isOdooCompany(code:string):code is OdooCompanyCode {
  return Object.prototype.hasOwnProperty.call(odooCompanies,code);
}
