import * as T from 'three/webgpu'
import {attribute,mix,uv,vec3} from 'three/tsl'
import {HZ,type Snapshot,type V,type Car,type Impact} from '../contracts'
import {turbulence} from './coast'
import type {Settings} from '../dev/graphics/settings'
const {clamp,smoothstep}=T.MathUtils
const vec=()=>new T.Vector3()
function sprite(kind:'smoke'|'rubber'|'contact'){
 const dim=128,n=turbulence(dim,kind==='rubber'?8:4,.64)
 const rgba=new Uint8Array(dim*dim*4)
 for(let i=0;i<n.length;i++){
  const u=(i%dim)/dim,v=Math.floor(i/dim)/dim
  const r=Math.hypot(u*2-1,v*2-1),grain=n[i]-.5
  let a=0
  if(kind==='smoke'){
   const radius=r*(1+.64*grain)
   a=(1-smoothstep(radius,.06,.93))*(.72+1.55*grain)
  }else if(kind==='rubber'){
   const ribs=Math.min(...[.22,.42,.59,.8].map(x=>Math.abs(u-x)))
   a=(1-smoothstep(Math.abs(2*u-1),.81,1))*(.47+.47*smoothstep(ribs,.006,.04)+grain*.28)
  }else a=1-smoothstep(r,.11,.98)
  const lighting=kind==='smoke'?clamp(.91-.24*v+grain*.6,.15,1):1
  rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=255*lighting;rgba[i*4+3]=255*clamp(a,0,1)
 }
 const tex=new T.DataTexture(rgba,dim,dim)
 tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}
function exhaust(scene:T.Scene){
 const group=new T.Group()
 group.name='Exit boost'
 const geometry=new T.ConeGeometry(.085,1,12,3,true)
 geometry.translate(0,.5,0);geometry.rotateX(Math.PI/2)
 const hot=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
 hot.colorNode=mix(vec3(.7,2.4,5.2),vec3(4.8,1.4,.125),uv().y.smoothstep(.02,.56))
 hot.opacityNode=uv().y.oneMinus().pow(.74).mul(.79)
 const cores=[new T.Mesh(geometry,hot),new T.Mesh(geometry,hot)]
 group.add(...cores);group.visible=false
 scene.add(group)
 return (frame:Snapshot|null,warm=false)=>{
  const boost=frame?.car.flowBoost?.strength??frame?.car.drift?.boost??0
  group.visible=warm||!!frame&&boost>.035
  if(warm){group.position.set(0,-2200,0);for(const m of cores)m.frustumCulled=false;return}
  if(!frame||!group.visible)return
  group.position.copy(frame.car.p);group.quaternion.copy(frame.car.q)
  for(const [i,m] of cores.entries()){
   m.position.set(i?.619:-.619,.238,2.22-(frame.car.damage[2+i]??0)*.34)
   const flicker=.74+.17*Math.sin(frame.hud.tick*4+i*1.43)+.09*Math.cos(frame.hud.tick*.71)
   m.scale.set(1,.62,(.065+.47*boost)*flicker)
  }
 }
}

/** Effects consume fixed tick contacts. They own no colliders and never alter simulation state. */
export function traces(scene:T.Scene,camera:T.Camera){
 const MAX=1536,P=244,C=264
 const batch=<G extends T.BufferGeometry,M extends T.Material>(name:string,g:G,m:M,n:number)=>{
  const obj=new T.InstancedMesh(g,m,n)
  obj.name=name;obj.count=0;obj.frustumCulled=false
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(obj);return obj
 }
 const decal={transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-2,side:T.DoubleSide}
 const ink=new T.MeshBasicNodeMaterial({...decal,color:0x10131c,opacity:.64,map:sprite('rubber')})
 const marks=batch('Contact tread',new T.PlaneGeometry(1,1),ink,MAX)
 const shadow=batch('Footprint occlusion',new T.PlaneGeometry(1,1),new T.MeshBasicNodeMaterial({...decal,color:0x03050c,map:sprite('contact'),opacity:.85}),4)
 const clouds=new T.MeshBasicNodeMaterial({map:sprite('smoke'),transparent:true,depthWrite:false})
 const plane=new T.PlaneGeometry(1,1)
 const alpha=new T.InstancedBufferAttribute(new Float32Array(P),1).setUsage(T.DynamicDrawUsage)
 plane.setAttribute('veil',alpha)
 clouds.opacityNode=attribute('veil','float')
 const smoke=batch('Wheel plumes',plane,clouds,P)
 const chips=batch('Ejected aggregate',new T.IcosahedronGeometry(1,0),new T.MeshStandardNodeMaterial({color:0xbfa889,roughness:.98}),C)
 // Register instance colors before prewarming or the initial pipeline assumes white particles.
 smoke.setColorAt(0,new T.Color(1,1,1));chips.setColorAt(0,new T.Color(1,1,1))
 smoke.renderOrder=4;shadow.renderOrder=2;marks.renderOrder=1
 const exhaustFX=exhaust(scene)
 let next=0,puff=0,stones=0,last=-1,total=0,shed=0,boost=0,lastImpact=-100
 const history=Array.from({length:4},()=>({p:vec(),tick:-100,fumed:-100,ejected:-100}))
 const pool=Array.from({length:P},()=>({p:vec(),v:vec(),start:-1,radius:0,color:new T.Color(),angle:0,opacity:0,life:0}))
 const gravel=Array.from({length:C},()=>({p:vec(),v:vec(),start:-1,size:0,color:new T.Color()}))
 const delta=vec(),position=vec(),sx=vec(),normal=vec(),matrix=new T.Matrix4(),scale=vec(),up=vec(),rot=new T.Quaternion()
 const facing=new T.Quaternion(),turn=new T.Quaternion(),axis=new T.Vector3(0,0,1),right=vec(),forward=vec()
 const warm=new T.Color(0xd09a63),sand=new T.Color(0xe1bc90),white=new T.Color(0xd1d5da),charcoal=new T.Color(0x302a21)
 const slate=new T.Color(0x4e5054),cement=new T.Color(0xc1b6a2)
 const emit=(p:V,tick:number,v:V,amount:number,side:number,soil:boolean,density:number)=>{
  const i=puff++%P,cloud=pool[i],j=Math.sin(i*1.37)
  cloud.p.copy(p);cloud.start=tick
  cloud.radius=amount*(.98+.18*j)
  cloud.life=soil?1.41:1.13
  cloud.opacity=density
  cloud.angle=i*2.399
  cloud.color.copy(soil?warm:white)
  if(soil)cloud.color.lerp(sand,.5+.47*j)
  cloud.v.copy(v).multiplyScalar(.125+.045*j).addScaledVector(right,side*(.94+.48*j))
  cloud.v.y=.75+.25*Math.sin(i*3.2)+amount*.24
  return cloud
 }
 const scatter=(p:V,tick:number,v:V,side:number,strength:number)=>{
  for(let j=0;j<3;j++){
   const i=stones++%C,rock=gravel[i]
   rock.p.copy(p)
   rock.start=tick
   rock.size=.008+.016*(.5+.5*Math.cos(1.14*i))
   rock.v.copy(v).multiplyScalar(.15+.21*Math.sin(i*9.24)).addScaledVector(right,side*(1.5+1.96*Math.sin(i*3.54)))
   rock.v.y=(1.36+.64*Math.sin(i*32))*strength
   rock.color.copy(charcoal).lerp(sand,.48+.4*Math.cos(i*4.2))
  }
 }
 // One low, outward fan per hard contact. Use the solver's point and time so
 // an airborne rotation cannot create a dust cloud or carry one with the car.
 function strike(car:Car,tick:number,dust:number){
  if(dust<=0||tick-lastImpact<9)return
  let hit:(Impact&{part?:string;tick?:number})|undefined
  for(const h of car.impacts)if(h.direct&&h.speed>(hit?.speed??6.5))hit=h
  if(!hit)return
  const p=hit.point,rubber=hit.part?.startsWith('wheel')
  const force=.48+.52*smoothstep(hit.speed,6.5,22)
  lastImpact=hit.tick??tick
  const direction=Math.atan2(p.z-car.p.z,p.x-car.p.x)
  for(let j=0;j<5;j++){
   const angle=direction+1.31*(j-2)
   const x=Math.cos(angle),z=Math.sin(angle)
   const cloud=emit(p,lastImpact,car.v,(1.02+.16*j)*force,0,false,.28*force*dust)
   cloud.v.x+=x*force*3.6;cloud.v.z+=z*force*3.6
   cloud.v.y*=.68;cloud.life=.86+.12*x
   if(!rubber)cloud.color.lerp(cement,.66)
   if(rubber)continue
   const chip=gravel[stones++%C]
   chip.p.copy(p);chip.start=lastImpact
   chip.v.set(x*5,.9+1.8*Math.abs(z),z*5).multiplyScalar(force)
   chip.v.x+=car.v.x*.19;chip.v.z+=car.v.z*.19
   chip.color.copy(slate).lerp(cement,.33+.3*x)
   chip.size=.019+.015*Math.abs(x)
  }
 }
 function reset(){
  for(const l of history)l.tick=l.fumed=l.ejected=-100
  for(const cloud of pool)cloud.start=-1
  for(const stone of gravel)stone.start=-1
  last=-1;lastImpact=-100
  marks.count=shadow.count=smoke.count=chips.count=next=puff=stones=total=shed=boost=0
  exhaustFX(null)
 }
 function apply(frame:Snapshot,s:Settings){
  const {car,hud}=frame,tick=hud.tick
  if(tick<last)reset()
  if(last===tick)return
  last=tick
  boost=car.flowBoost?.strength??car.drift?.boost??0;exhaustFX(frame)
  rot.copy(car.q);up.set(0,1,0).applyQuaternion(rot);right.set(1,0,0).applyQuaternion(rot)
  forward.set(0,0,-1).applyQuaternion(rot)
  shadow.count=0
  for(const [i,wheel] of car.wheels.entries()){
   const t=history[i],p=wheel.contactPoint,v=wheel.slipSpeed??0,side=i%2?1:-1
   if(!p||!wheel.contact||wheel.failed||wheel.load<170){t.tick=-100;continue}
   const load=clamp(wheel.load/3200,.17,1.46)
   const snow=wheel.surface==='snow'
   const soil=wheel.surface==='gravel'||wheel.surface==='dirt'||snow
   const agitation=smoothstep(v,.68,8.7)
   const speed=smoothstep(car.speed,3,26)
   const pressure=soil?Math.max(speed*.94,agitation):agitation
   // A soft patch at the measured contact keeps a loaded tire seated, even in a shaded lane.
   matrix.makeBasis(right,forward,up).scale(scale.set(.76,.85+load*.19,1)).setPosition(position.copy(p).addScaledVector(up,.024))
   shadow.setMatrixAt(shadow.count++,matrix)
   if(load<.15||v<(wheel.locked?1.5:2.25)&&!(soil&&car.speed>5)||car.speed<2){t.tick=-100;continue}
   const d=delta.subVectors(p,t.p).length()
   if(tick-t.tick<=12&&d<.048)continue
   if(tick-t.tick<=12&&d<2.5){
    delta.normalize()
    sx.crossVectors(delta,up).normalize()
    normal.crossVectors(sx,delta).normalize()
    position.addVectors(t.p,p).multiplyScalar(.5).addScaledVector(normal,.017)
    matrix.makeBasis(sx,delta,normal).scale(scale.set(.187+.057*pressure,d+.002,1)).setPosition(position)
    const index=next++%MAX
    marks.setMatrixAt(index,matrix)
    marks.instanceMatrix.addUpdateRange(index*16,16)
    marks.count=Math.min(next,MAX);marks.instanceMatrix.needsUpdate=true;total++
   }
   t.tick=tick;t.p.copy(p)
   const weight=(i>=2?1:.55)*Math.sqrt(load)
   if(s.dust>0&&pressure>.08&&tick-t.fumed>=Math.round(7-pressure*4)){
    t.fumed=tick
    const spray=emit(p,tick,car.v,(.62+1.02*pressure)*weight,side,soil,Math.min(.55,(.11+pressure*.34)*weight*s.dust))
    if(snow)spray.color.set(0xd6edff)
   }
   if(soil&&!snow&&s.dust>0&&speed>.1&&tick-t.ejected>3){
    t.ejected=tick;scatter(p,tick,car.v,side,.8+.9*pressure)
   }
  }
  shadow.instanceMatrix.needsUpdate=true
  if(car.impacts.length)strike(car,tick,s.dust)
  for(const w of car.detached??[]){
   if(shed&(1<<w.index))continue
   shed|=1<<w.index
   if(tick-w.tick>8)continue
   for(let i=0;i<5;i++)emit(w.p,w.tick,w.v,1.21,w.index%2?1:-1,false,.34*s.dust)
  }
  let visible=0
  for(const c of pool){
   if(c.start<0)continue
   const elapsed=(tick-c.start)/HZ,age=elapsed/c.life
   if(age>1){c.start=-1;continue}
   if(age<0||s.dust===0)continue
   const radius=c.radius*(.43+age*2.78)
   position.copy(c.p).addScaledVector(c.v,elapsed/(1+elapsed*.69))
   position.y+=.12
   facing.copy(camera.quaternion).multiply(turn.setFromAxisAngle(axis,c.angle+.52*elapsed))
   matrix.compose(position,facing,scale.set(radius*1.24,radius,1))
   smoke.setColorAt(visible,c.color)
   alpha.setX(visible,c.opacity*(1-smoothstep(age,.17,1)))
   smoke.setMatrixAt(visible++,matrix)
  }
  smoke.count=visible
  if(visible){smoke.instanceMatrix.needsUpdate=smoke.instanceColor!.needsUpdate=alpha.needsUpdate=true}
  let flying=0
  for(const rock of gravel){
   if(rock.start<0)continue
   const age=(tick-rock.start)/HZ
   const dy=age*(rock.v.y-4.905*age)
   if(dy<0||age>.78){rock.start=-1;continue}
   position.copy(rock.p).addScaledVector(rock.v,age)
   position.y=rock.p.y+rock.size+dy
   turn.setFromAxisAngle(right,age*18)
   matrix.compose(position,turn,scale.set(rock.size,rock.size*.69,rock.size*1.47))
   chips.setColorAt(flying,rock.color);chips.setMatrixAt(flying++,matrix)
  }
  chips.count=flying
  if(flying){chips.instanceMatrix.needsUpdate=chips.instanceColor!.needsUpdate=true}
 }
 function prewarm(){
  // Compile the first material variants before their first visible tire contact.
  exhaustFX(null,true)
  matrix.makeTranslation(0,-2200,0)
  for(const obj of [marks,shadow,smoke,chips]){
   obj.count=1;obj.setMatrixAt(0,matrix);obj.instanceMatrix.needsUpdate=true
  }
 }
 return {apply,reset,warm:prewarm,info:()=>({segments:marks.count,total,smoke:smoke.count,puffs:puff,stones,gravel:chips.count,boost,detachedMask:shed})}
}
