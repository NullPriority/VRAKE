import * as T from 'three/webgpu'
import type {Snapshot} from '../contracts'
import {roads} from '../plateau/streets'
import {stage} from '../world/endless'
import {closest} from './clearance'

/** Guide the route the taxi is actually driving. A detour can legitimately
 * point away from the previously chosen address until it rejoins. */
export function followStreet(f:Snapshot){
 const {hud:h,car:c}=f
 if(!h.endless||!h.passenger||!h.locked)return f
 const s=stage(h.stage??0,h.stageX??0,h.theme,h.plateauSeed)
 const branch=h.routes?.find(r=>r.id===h.choice)?.risk
 let cut=h.diversion?.active?s.features?.find(k=>k.name===h.diversion?.label):undefined
 if(!cut){
  // A channel bank or rooftop exit is much wider than its scoring line.
  // Keep directing the car along the road after the trick has paid out.
  let gap=Infinity
  for(const k of s.plateau?roads(s).filter(v=>v.type==='cut'):s.features??[]){
   if(k.from!==branch||k.kind==='median'||k.kind==='driveway')continue
   const d=closest(k.guide,c.p)
   const limit=k.kind==='channel'||k.kind==='roundabout'?26:k.width*.68
   if(d.gap>limit||d.gap>=gap||d.i+d.t<.1||d.i+d.t>=k.guide.length-1)continue
   if(k.kind==='transfer'&&c.p.y<(k.launch?.y??0)-10)continue
   gap=d.gap;cut=k
  }
 }
 if(!cut)return f
 const path=cut.guide,{i}=closest(path,c.p)
 let j=i+1
 while(j<path.length-1&&Math.hypot(path[j].x-c.p.x,path[j].z-c.p.z)<Math.max(12,c.speed*.65))j++
 const guide=path[j]
 if(!guide||Math.hypot(guide.x-c.p.x,guide.z-c.p.z)<5)return f
 const to=cut.to&&s.routes.find(r=>r.risk===cut.to)
 const routeHint=to?'Jump to '+to.title:cut.id.endsWith('/destination')?'Land inside the bay':cut.name
 return {...f,hud:{...h,routeHint,guide,diversion:{label:cut.name,distance:0,active:true,side:0,points:cut.points}}}
}

/** A single gentle crane move in the prerecorded view reveals the lower
 * road under the car. The interactive chase is always under player control. */
export function skyCamera(camera:T.PerspectiveCamera,f:Snapshot){
 const h=f.hud,p=f.car.p
 if(!h.endless||h.plateauSeed!==undefined||!h.passenger||Math.abs((h.stage??0)*936+p.z+418)>47)return
 const fly=stage(h.stage??0,h.stageX??0,h.theme).features?.find(k=>k.kind==='transfer')
 if(!fly?.launch||!fly.landing)return
 const a=fly.launch,b=fly.landing
 const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z)
 const u=((p.x-a.x)*x+(p.z-a.z)*z)/d
 const across=((p.x-a.x)*z-(p.z-a.z)*x)/d
 const s=T.MathUtils.smoothstep
 const w=s(u,-29,16)*(1-s(u,d*.53,d+20))*(1-s(Math.abs(across),6,17))*s(p.y-a.y,-13,-3)
 if(w<=0)return
 const eye=new T.Vector3(p.x-x/d*9.2-z/d*9.5,p.y+9.4,p.z-z/d*9.2+x/d*9.5)
 const look=new T.Vector3(p.x+x/d*3.6,p.y-.86,p.z+z/d*3.6)
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,look,camera.up))
 camera.position.lerp(eye,w);camera.quaternion.slerp(q,w)
 camera.fov+=(59-camera.fov)*w
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
