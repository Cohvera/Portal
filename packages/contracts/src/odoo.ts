export const odooCompanies = {WARCO:'Warco',QHOME:'Q-Home',TOMME:'Tomme'} as const;
export type OdooCompanyCode = keyof typeof odooCompanies;
export const odooProtocol = 2;
export type OdooCompanyIdentity = {id:number;code:string;name?:string};
export type OdooProjectReference = {companyCode:string;odooCompanyId:number;remoteId:number|null;issue:string|null};
export type OdooStageOption={id:number;name:string;companyId:number|null;fold:boolean;hasEmailTemplate:boolean};
export type OdooMappingRow={source:'PLENION'|'TEAMLEADER';key:string;label:string;code:string|null;count:number;stageId:number|null;stageName:string|null};
export type OdooMappingOptions={mode:'automatic'|'manual';revision:number;rows:OdooMappingRow[];stages:OdooStageOption[]};
export function isOdooCompany(code:string):code is OdooCompanyCode {
  return Object.prototype.hasOwnProperty.call(odooCompanies,code);
}
