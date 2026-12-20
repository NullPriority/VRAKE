import type {V} from '../contracts'
import type {Feature} from './types'
export function closest(path:V[],p:V){
 let gap=Infinity,i=0,t=0
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j],x=b.x-a.x,z=b.z-a.z
  const u=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)))
  const v=(p.x-a.x-x*u)**2+(p.z-a.z-z*u)**2
  if(v<gap){gap=v;i=j-1;t=u}
 }
 return {gap:Math.sqrt(gap),i,t}
}
export function conflicts(features:Feature[],p:V,radius:number){
 for(const f of features){
  if(f.clear?.some(q=>(p.x-q.p.x)**2+(p.z-q.p.z)**2<(radius+q.r)**2))return true
  if(f.kind==='median'||f.kind==='driveway')continue
  if(closest(f.guide,p).gap<radius+f.width*.5+1.25)return true
 }
 return false
}
