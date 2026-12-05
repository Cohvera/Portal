export type ProjectStatusSource={status:string;externalSource?:string|null;sourceStatusLabel?:string|null};
export function sourceOwnsProjectStatus(project:ProjectStatusSource){
  return project.externalSource==='PLENION'||project.externalSource==='TEAMLEADER';
}
/** Use the same status in project lists and outbound integrations. */
export function visibleProjectStatus(project:ProjectStatusSource){
  return sourceOwnsProjectStatus(project)?project.sourceStatusLabel||project.status:project.status;
}
