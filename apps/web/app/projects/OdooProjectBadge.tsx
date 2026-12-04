import {isOdooCompany,odooCompanies} from '@cohvera/contracts';
import type {Project} from '../../lib/projects';
export function OdooProjectBadge({project}:{project:Pick<Project,'odooLink'|'companyCode'>}){
 const link=project.odooLink;
 if(!link)return null;
 const name=isOdooCompany(link.companyCode)?odooCompanies[link.companyCode]:link.companyCode;
 return <span className="projects-customer">Odoo Enterprise · {name} · bedrijf {link.connection.odooCompanyId}{link.remoteId?` · project ${link.remoteId}`:''}{link.issue?' · conflict':''}</span>;
}
