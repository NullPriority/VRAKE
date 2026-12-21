import type * as T from 'three/webgpu'
import type {EndlessStage} from '../world/endless'
import type {Streetscape} from '../art/world/modules/surfacing'
import type {ground} from '../surfaces'
import type {PlateauRoad} from './geometry'
import {crossing} from './art/creek'
import {Field} from './art/terrain'
import {streetJobs,promenade} from './art/street'
import {forks} from './art/forks'
import {gardens} from './art/gardens'

export function plateauJobs(s:EndlessStage,root:T.Group,palette:Streetscape,coast:ReturnType<typeof ground>,buildings:T.Material,offThread=false):Array<()=>void>{
 const field=new Field(s),roads=(s.features??[]) as PlateauRoad[]
 const jobs=roads.flatMap(f=>[()=>field.cut(f),...streetJobs(s,f,root,palette)])
 const waterways=roads.filter(f=>f.sections.some(q=>q.span)).map(f=>crossing(field,f,root,palette))
 jobs.push(()=>field.grade())
 if(!offThread)jobs.push(()=>forks(s,root,palette))
 for(const place of waterways)if(place)jobs.push(place)
 for(let start=0;start<156;start+=26)jobs.push(()=>field.draw(root,coast.grass,start,start+26))
 for(const f of roads)jobs.push(...promenade(s,f,root,palette,buildings,field))
 jobs.push(...gardens(field,root))
 return jobs
}
