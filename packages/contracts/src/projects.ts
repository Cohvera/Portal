/** Stable portal project ID is the foreign reference for warehouse records. */
export interface ProjectReferenceV1 {
  id: string;
  companyCode: string;
  odoo?: {companyCode:string;odooCompanyId:number;remoteId:number|null};
  name: string;
  reference?: string | null;
  street?: string | null;
  owner: string;
  status: string;
  statusColor: string;
}
export interface ProjectReferencePageV1 {
  version: 1;
  projects: ProjectReferenceV1[];
  nextCursor: string | null;
}
