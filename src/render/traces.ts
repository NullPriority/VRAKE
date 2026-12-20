import * as T from 'three/webgpu'
import {HZ,type Snapshot,type V} from '../contracts'

/** Cosmetic trails consume tagged, loaded tire contact snapshots. No extrapolation over gaps. */
export function traces(scene:T.Scene,camera:T.Camera){
 const MAX=720
 const ink=new T.MeshBasicNodeMaterial({color:0x10141c,transparent:true,opacity:.59,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-2,side:T.DoubleSide})
 const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),ink,MAX)
 marks.count=0;marks.frustumCulled=false;marks.name='Loaded tire tracks'
 scene.add(marks)
 const sprite=document.createElement('canvas')
 sprite.width=sprite.height=96
 const ctx=sprite.getContext('2d')!
 const g=ctx.createRadialGradient(48,48,0,48,48,47)
 g.addColorStop(0,'#ffffffe1');g.addColorStop(.43,'#ffffff85');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
 const clouds=new T.MeshBasicNodeMaterial({map:new T.CanvasTexture(sprite),transparent:true,color:0xd3d4cd,opacity:.32,depthWrite:false})
 const P=96
 const smoke=new T.InstancedMesh(new T.PlaneGeometry(1,1),clouds,P)
 smoke.frustumCulled=false;smoke.count=0;smoke.name='Slip and impact dust'
 scene.add(smoke)
 let next=0,puff=0,last=-1,total=0,shed=0
 const trails=Array.from({length:4},()=>({p:new T.Vector3(),tick:-100,fumed:-100}))
 const pool=Array.from({length:P},()=>({p:new T.Vector3(),v:new T.Vector3(),start:-1,radius:0}))
 const delta=new T.Vector3(),position=new T.Vector3(),sx=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix4(),scale=new T.Vector3(),up=new T.Vector3(),rot=new T.Quaternion()
 function emit(p:V,tick:number,v:V,amount:number){
  const i=puff++%P,cloud=pool[i]
  cloud.p.copy(p);cloud.start=tick;cloud.radius=amount*(.85+.23*Math.cos(i*1.17))
  cloud.v.set(.46*Math.sin(i*43)+v.x*.07,.75+.19*Math.sin(i*2.2),v.z*.07+.7*Math.cos(i*3.7))
 }
 function reset(){
  for(const l of trails)l.tick=l.fumed=-100
  for(const cloud of pool)cloud.start=-1
  last=-1;marks.count=smoke.count=next=puff=total=shed=0
 }
 function apply({car,hud}:Snapshot){
  const tick=hud.tick
  if(tick<last)reset()
  if(last===tick)return
  last=tick
  rot.copy(car.q);up.set(0,1,0).applyQuaternion(rot)
  for(const [i,wheel] of car.wheels.entries()){
   const t=trails[i],p=wheel.contactPoint,v=wheel.slipSpeed??0
   if(!p||!wheel.contact||wheel.failed||wheel.load<350||v<(wheel.locked?1.8:2.4)||car.speed<2){t.tick=-100;continue}
   const d=delta.subVectors(p,t.p).length()
   if(tick-t.tick<=12&&d<.038)continue
   if(tick-t.tick<=12&&d<2.5){
    delta.normalize()
    sx.crossVectors(delta,up).normalize()
    normal.crossVectors(sx,delta).normalize()
    position.addVectors(t.p,p).multiplyScalar(.5).addScaledVector(normal,.014)
    matrix.makeBasis(sx,delta,normal).scale(scale.set(.18+.043*Math.min(v/8,1),d+.003,1)).setPosition(position)
    marks.setMatrixAt(next++%MAX,matrix)
    marks.count=Math.min(next,MAX);marks.instanceMatrix.needsUpdate=true;total++
   }
   t.tick=tick;t.p.copy(p)
   if(tick-t.fumed>=5&&v>3.3){
    t.fumed=tick;emit(p,tick,car.v,Math.min(1.6,v/8))
   }
  }
  // Only a new physical membership epoch can spawn a wheel-loss puff.
  for(const w of car.detached??[]){
   if(shed&(1<<w.index))continue
   shed|=1<<w.index
   if(tick-w.tick>8)continue
   for(let i=0;i<4;i++)emit(w.p,w.tick,w.v,1.12)
  }
  let visible=0
  for(const cloud of pool){
   if(cloud.start<0)continue
   const age=(tick-cloud.start)/HZ
   if(age>.92){cloud.start=-1;continue}
   if(age<0)continue
   const radius=cloud.radius*(.39+age*2.9)*Math.min(1,(.92-age)*3)
   position.copy(cloud.p).addScaledVector(cloud.v,age)
   position.y+=.12
   matrix.compose(position,camera.quaternion,scale.set(radius,radius*.87,1))
   smoke.setMatrixAt(visible++,matrix)
  }
  smoke.count=visible
  if(visible)smoke.instanceMatrix.needsUpdate=true
 }
 return {apply,reset,info:()=>({segments:marks.count,total,smoke:smoke.count,puffs:puff,detachedMask:shed})}
}
