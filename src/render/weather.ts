import * as T from 'three/webgpu'
import {HZ,type Snapshot,type DistrictTheme} from '../contracts'
import type {Settings} from '../dev/graphics/settings'
const {clamp,smoothstep}=T.MathUtils

/** Presentation-only weather. Work in camera-local coordinates at the
 * end of the calculation to preserve detail in long downhill shifts.
 * The lattice wraps in world coordinates so passing particles stay put. */
export function weather(scene:T.Scene,camera:T.PerspectiveCamera,phone:boolean){
 const N=phone?570:1470
 let seed=123602
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 const cells=Array.from({length:N},()=>({x:random()*54,y:random()*25,z:random()*64,
   size:.011+.039*random()**2,wind:random()*1.7,fall:1.37+random()*1.5,
   phase:6.28*random(),density:random()}))
 const pixels=new Uint8Array(32*32*4)
 for(let i=0;i<1024;i++){
  const r=Math.hypot((i%32-15.5)/15.5,(Math.floor(i/32)-15.5)/15.5)
  pixels.set([255,255,255,Math.round(255*(1-smoothstep(r,.18,.97)))],i*4)
 }
 const map=new T.DataTexture(pixels,32,32)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true
 const material=new T.MeshBasicNodeMaterial({map,transparent:true,depthWrite:false,opacity:.79})
 const sheet=new T.PlaneGeometry(1,1)
 const flakes=new T.InstancedMesh(sheet,material,N)
 flakes.name='Drifting snow and sunlit street dust'
 flakes.renderOrder=5
 flakes.instanceMatrix.setUsage(T.DynamicDrawUsage)
 flakes.frustumCulled=false
 flakes.count=0
 flakes.setColorAt(0,new T.Color(1,1,1))
 scene.add(flakes)
 const origin=new T.Vector3(),p=new T.Vector3(),eye=new T.Vector3(),motion=new T.Vector3()
 const side=new T.Vector3(),up=new T.Vector3(),axis=new T.Vector3(),shift=new T.Vector3()
 const matrix=new T.Matrix4(),color=new T.Color()
 const wrap=(x:number,d:number)=>x-d*Math.floor(x/d+.5)
 let kind:DistrictTheme='city'
 function set(value:DistrictTheme='city'){
  kind=value
  flakes.count=0
  material.color.set(kind==='snow'?0xf4fcff:kind==='dirt'?0xf2b574:0xffe9ba)
  material.opacity=kind==='snow'?.85:.49
 }
 function apply(s:Snapshot,fx:Settings,showroom:boolean){
  const snow=kind==='snow',soil=kind==='dirt'
  const t=s.hud.tick/HZ,v=s.car.v
  const air=smoothstep(s.car.speed,11,38)
  const fill=fx.dust*(snow?.9:soil?.37:.11*air)
  if(showroom||!fill){flakes.count=0;return}
  eye.copy(camera.position)
  camera.getWorldDirection(axis)
  origin.copy(eye).addScaledVector(axis,16)
  flakes.position.copy(eye)
  const exposure=.012*fx.rush*Math.min(1,fx.shake*2)
  let active=0
  for(const q of cells){
   if(q.density>fill)continue
   const sway=Math.sin(.82*t+q.phase)
   p.set(wrap(q.x+t*q.wind+.54*sway-origin.x,54),wrap(q.y+(snow?-q.fall*t:.56*t)-origin.y,25),
    wrap(q.z+t*.78-origin.z,64)).add(origin).sub(eye)
   const dist=p.dot(axis)
   if(dist<=1.2||dist>45||p.lengthSq()>2250)continue
   const k=clamp(Math.min((dist-1.2)*.5,(45-dist)*.11),0,1)
   const size=q.size*k*(snow?1:.65)
   // The optical flow is the tangential component of relative velocity.
   // No screen-fixed speed strokes or camera noise.
   motion.set(q.wind-v.x,(snow?-q.fall:.56)-v.y,.78-v.z)
   shift.copy(p).normalize()
   motion.addScaledVector(shift,-motion.dot(shift))
   const length=size+Math.min(.43,motion.length()*exposure)
   side.crossVectors(motion,axis)
   if(side.lengthSq()<1e-6)side.set(1,0,0)
   side.normalize()
   up.crossVectors(side,axis).normalize().multiplyScalar(length)
   side.multiplyScalar(size)
   matrix.makeBasis(side,up,shift.copy(axis).negate()).setPosition(p)
   flakes.setMatrixAt(active,matrix)
   flakes.setColorAt(active++,color.setScalar((.65+.35*q.wind)*k))
  }
  flakes.count=active
  flakes.instanceMatrix.needsUpdate=true
  flakes.instanceColor!.needsUpdate=true
 }
 return {set,apply,info:()=>({theme:kind,population:flakes.count})}
}
