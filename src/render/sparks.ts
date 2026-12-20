import * as T from 'three/webgpu'
import {Fn, float, instanceIndex, instancedArray, positionLocal, sin, cos, uniformArray, vec3, vec4, uint} from 'three/tsl'
import {HZ,type Snapshot,type V,type Impact} from '../contracts'

type Strike=Impact&{tick?:number;part?:string;sequence?:number;substep?:number}
/** Four pooled GPU bursts share one dispatch. Positions are evaluated from the original impact tick in world space. */
export function sparks(renderer:T.WebGPURenderer,scene:T.Scene){
 const count=128,slots=4,positions=instancedArray(count,'vec4'),tails=instancedArray(count,'vec3')
 const sources=Array.from({length:slots},()=>new T.Vector4())
 const velocities=Array.from({length:slots},()=>new T.Vector4())
 const points=uniformArray<'vec4'>(sources,'vec4'),speeds=uniformArray<'vec4'>(velocities,'vec4')
 const compute=Fn(()=>{
  const id=instanceIndex.mod(uint(slots))
  const i=float(instanceIndex)
  const origin=points.element(id),velocity=speeds.element(id),age=origin.w
  const angle=i.mul(2.39996)
  const power=velocity.w.mul(sin(i.mul(17)).add(1.55))
  const v=vec3(sin(angle).mul(power),velocity.w.mul(cos(i.mul(74)).add(1.22)).mul(.67),cos(angle).mul(power)).add(velocity.xyz)
  const flight=v.mul(age).sub(vec3(0,age.mul(age).mul(4.905),0))
  // Smaller fragments cool sooner. Dissolve both the streak and the core so
  // sparks never hang as a stationary field or disappear together mid-flight.
  const lifetime=sin(i.mul(4.55)).mul(.17).add(.51)
  const heat=age.div(lifetime).smoothstep(.12,1).oneMinus()
  positions.element(instanceIndex).assign(vec4(origin.xyz.add(flight),heat))
  tails.element(instanceIndex).assign(v.sub(vec3(0,age.mul(9.81),0)).mul(heat))
 })().compute(count)
 const mat=new T.MeshBasicNodeMaterial()
 const point=positions.toAttribute()
 mat.positionNode=positionLocal.mul(point.w).add(tails.toAttribute().mul(positionLocal.y)).add(point.xyz)
 mat.colorNode=vec3(8,point.w.mul(2.6),point.w.pow(3).mul(.38)).mul(point.w)
 const mesh=new T.InstancedMesh(new T.OctahedronGeometry(.024),mat,count)
 mesh.frustumCulled=false;mesh.visible=false;mesh.name='Impact sparks'
 scene.add(mesh)
 const times=new Float64Array(slots).fill(-1)
 let last=-1,bursts=0,shed=0,scraped=-100
 const birth=(tick:number,p:V,v:V,intensity:number)=>{
  const i=bursts++%slots
  times[i]=tick
  sources[i].set(p.x,p.y,p.z,0)
  velocities[i].set(.12*v.x,Math.max(0,.08*v.y),.12*v.z,intensity)
 }
 function reset(){
  times.fill(-1);mesh.visible=false;last=-1;shed=bursts=0;scraped=-100
 }
 return {
  reset,
  warm(){
   for(const v of sources)v.set(0,-2200,0,0)
   mesh.count=1;mesh.visible=true
   renderer.compute(compute)
  },
  info:()=>({bursts,count:mesh.visible?mesh.count:0,detachedMask:shed}),
  apply(f:Snapshot,n:number){
   const {car,hud}=f,tick=hud.tick
   if(tick<last)reset()
   if(last!==tick){
    last=tick
    const hits=car.impacts as Strike[]
    // Contact episodes are already coalesced by the solver. Keep the strongest two in a presentation frame.
    const strong=hits.length?hits.filter(h=>h.speed>=3&&h.direct&&!h.part?.startsWith('wheel')).sort((a,b)=>b.speed-a.speed):hits
    for(let i=0;i<Math.min(strong.length,2);i++){
     const hit=strong[i]
     const time=(hit.tick??tick)+(hit.substep??0)*.5
     birth(time,hit.point,car.v,Math.min(4.3,.85+hit.speed*.19+hit.impulse*.00016))
    }
    for(const w of car.detached??[]){
     if(shed&(1<<w.index))continue
     shed|=1<<w.index
     if(tick-w.tick<12)birth(w.tick,w.p,w.v,3.7)
    }
    // A dragging metal corner may re-emit only with a hull-contact witness from the solver.
    if(car.hull&&car.speed>4&&tick-scraped>10&&!strong.length){
     const touch=hits.find(h=>h.direct&&!h.part?.startsWith('wheel'))
     if(touch){birth(touch.tick??tick,touch.point,car.v,1.35);scraped=tick}
    }
   }
   let visible=false
   for(let i=0;i<slots;i++){
    const age=(tick-times[i])/HZ
    if(times[i]<0||age>.7||age<0){sources[i].set(0,-2000,0,0);continue}
    sources[i].w=age;visible=true
   }
   mesh.count=n
   mesh.visible=n>0&&visible
   if(mesh.visible)renderer.compute(compute)
  }
 }
}
