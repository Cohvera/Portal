export type RunDetail={name:string;action:string;fields:string[]};
export function RunDetails({details}:{details:RunDetail[]|null}){
 if(!details?.length)return null;
 return <details><summary>Projectresultaten ({details.length}{details.length===100?' · maximaal 100 getoond':''})</summary><ul>{details.map((d,i)=><li key={i}><strong>{d.name}</strong> · {d.action}{d.fields.length?` · ${d.fields.join(', ')}`:''}</li>)}</ul></details>;
}
