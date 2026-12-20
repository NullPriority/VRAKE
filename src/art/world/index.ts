import * as T from 'three/webgpu'
import type {Environment} from '../../assets'
import type {Track,V} from '../../contracts'
import {bays,shelters,waiting as curbs,point,v,type Streets} from '../../world/streets'
import {Batch,breakable,label,navy,red,amber,teal,ivory,concrete,iron,white} from './kit'
import {fareGardens} from '../../scenery/flora'
import {createTraffic,resetTraffic,spinTraffic} from '../../traffic'
import {scenery,crane} from './harbor'
import {court} from './court'
import {barrier} from './roads'
import {StreetChunks} from './modules/loading'
import {createWayfinding} from '../../trackside/wayfinding'
import {rally} from './rally'

const HALF=Math.PI/2
function service(b:Batch,root:T.Group,p:V,i:number) {
  const heading=i*HALF
  const paint=amber
  const {piece:x}=b.local(p,heading)
  const ring=new Batch()
  const stripe=ring.local(p,heading).piece
  const curb=b.local(curbs[i],heading).piece
  curb(0,-.10,0,1.3,.2,1.75,concrete)
  curb(.56,.01,0,.115,.025,1.7,amber)
  curb(-.58,.65,0,.11,.11,1.7,teal)
  for(const side of [-1,1]){
   stripe(side*2.2,.026,0,.15,.027,7.2,paint)
   stripe(0,.026,side*3.6,4.4,.027,.15,paint)
   for(const z of [-3.3,3.3])stripe(side*1.85,.037,z,.56,.04,.5,ivory)
   for(let j=0;j<6;j++)stripe(side*2.53,.022,-3+j*1.2,.6,.034,.21,paint,side*.6)
   for(const x of [-.58,.48]){
    curb(x,.34,side*.81,.12,.68,.12,iron)
    curb(x,.67,side*.81,.14,.08,.14,amber)
   }
   curb(0,.65,side*.81,1.23,.09,.08,teal)
  }
  const band=ring.mesh('Taxi approach '+i,new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.72}),false)
  root.add(band)
  for(const side of [-1,1]){
    x(side*3.32,.012,0,.22,.024,8,paint)
    for(let j=-3;j<=3;j++)x(side*4.17,.012,j,.3,.026,1.05,paint,side*.8)
  }
  {
    const {piece:m,at:anchor}=b.local(shelters[i].p,heading)
    m(0,.14,0,3.45,.28,6.75,concrete)
    for(let j=-4;j<=4;j++){
      m(1.64,.18,j*.74,.22,.24,.74,j%2?red:ivory)
      m(1.15,.3,j*.74,.52,.06,.68,amber)
    }
    m(0,3.29,0,3.5,.23,6.93,iron)
    m(0,3.46,0,3.1,.17,6.43,teal)
    m(0,2.79,-3.4,3.51,.82,.21,iron)
    m(1.68,2.79,0,.19,.82,6.79,iron)
    label(root,'Pickup',anchor(0,2.79,-3.511),heading,3.3,.71,'#db5322')
    label(root,'Pickup',anchor(1.79,2.79,0),heading-HALF,4,.72,'#db5322')
    for(const side of [-1,1]) {
      m(-1.49,1.7,side*2.96,.21,3.09,.21,iron)
      m(1.45,1.7,side*2.96,.16,3.09,.16,teal)
      m(0,1.13,side*3.2,3.26,.13,.13,teal)
      m(0,3.03,side*1.73,2.41,.11,.34,white)
      m(.82,2.25,side*2.46,.49,.73,.49,amber,0,0,0,'lamp')
    }
    for(let j=-1;j<=1;j++){
      m(1.56,.75,j*2.5,.125,1.11,.125,teal)
      m(-.82,.74,j*1.6,.8,.15,1.5,0x9d613a)
      m(-.82,.5,j*1.6,.42,.42,.78,navy)
    }
    m(1.56,1.28,0,.13,.13,6.52,teal)
    m(1.56,.68,0,.11,.11,6.52,teal)
    m(-1.52,1.71,0,.13,2.76,5.85,navy)
    for(let j=-2;j<=2;j++)m(-1.43,1.8,j*1.09,.1,1.57,.91,j%2?amber:teal)
  }
  return band
}
function market(b:Batch,root:T.Group,t:Streets) {
  for(const solid of t.solids){
    if(solid.family==='rail')barrier(b,solid)
    if(!solid.id.startsWith('block/'))continue
    const {p,size}=solid
    // High collision box encloses all four facades. Keep its rendered base
    // below the shop windows and cover the courtyard from the approach streets.
    b.piece(point(p,0,0,0,-4.35),size.x,3.46,size.z,concrete)
    for(const side of [-1,1]){
      const {piece:x}=b.local(p,side>0?0:Math.PI)
      const base=-3-side*2
      for(const sign of [-1,1]){
        const offset=23.97*sign
        x(offset,base+3.61,17,.21,7.21,.21,iron)
        x(offset,base+6.89,18.76,.17,.21,3.72,iron)
        x(offset,base+6.71,20.11,.64,.24,1.02,navy)
        x(offset,base+6.57,20.11,.55,.11,.91,white)
        x(offset,base+4.57,17.87,.07,3.15,1.49,teal)
        for(let j=-1;j<=1;j++)x(offset,base+4.55+j*.48,17.87,.11,.17,.94,ivory,0,.52)
      }
    }
  }
  for(let j=1;j<=2;j++)crane(b,v(j*53,1,-194),j*.26-.8)
  return bays.map((p,i)=>service(b,root,p,i))
}

export function createEnvironment(track:Track):Environment{
  const t=track as Streets, fare=t.mode==='fare'
  const root=new T.Group()
  root.name=fare?'Lowerworks':'Tidebreak descent'
  const material=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.86,metalness:.025})
  material.name='Tidebreak · enamel and plaster'
  scenery(t,root,material)
  const animate=fare?undefined:rally(t,root)
  const guide=fare?createWayfinding(t):null
  if(fare&&!t.modules?.length)throw new Error('Lowerworks requires a baked street assembly')
  const city=fare&&t.modules?new StreetChunks(t.modules):null
  const rings:T.Mesh[]=[]
  if(fare&&guide&&city){
   city.update(track.spawn.p)
   const facades=new Batch()
   rings.push(...market(facades,root,t))
   court(root,facades)
   fareGardens(track,root)
   root.add(city.root,facades.mesh('Market',material),guide.root)
  }
  const actors=new Map(t.solids.filter(s=>s.kind==='traffic').map(s=>{
    const group=createTraffic(s)
    root.add(group)
    return [s.id,group] as const
  }))
  let lastTick=-1
  const heading=new T.Vector3(),travel=new T.Vector3()
  function moveTraffic(plan:Track['solids'],tick:number){
    for(const s of plan)if(s.kind==='traffic'){
      const m=actors.get(s.id)!
      if(tick<lastTick||lastTick<0)resetTraffic(m)
      else if(tick>lastTick){
        heading.set(0,0,-1).applyQuaternion(s.q)
        spinTraffic(m,travel.copy(s.p).sub(m.position).dot(heading))
      }
      m.position.copy(s.p);m.quaternion.copy(s.q)
    }
    lastTick=tick
  }
  moveTraffic(t.solids,0)
  const props=t.solids.filter(s=>s.kind==='prop').map(s=>{
    const b=new Batch()
    breakable(b,s.family==='crate')
    const mesh=b.mesh(s.id,material)
    mesh.position.copy(s.p);mesh.quaternion.copy(s.q)
    root.add(mesh)
    return {mesh,brokenAt:-1,s}
  })
  return {root,
    apply(frame){
      animate?.(frame)
      const {traffic,car,hud}=frame
      moveTraffic(traffic,hud.tick)
      for(const p of props){
        if(car.broken.includes(p.s.id)){
          if(p.brokenAt<0)p.brokenAt=hud.tick
          // Spent remains visibly crushed and has no collision after its first break.
          const u=Math.min(1,(hud.tick-p.brokenAt)/42)
          p.mesh.rotation.x=-u*.24
          p.mesh.scale.set(1+.45*u,1-.9*u,1+.35*u)
          p.mesh.position.y=p.s.p.y+Math.sin(u*Math.PI)*.62-u*p.s.size.y*.41
        }else if(p.brokenAt>=0){
          p.brokenAt=-1;p.mesh.position.copy(p.s.p);p.mesh.quaternion.copy(p.s.q);p.mesh.scale.setScalar(1)
        }
      }
      if(fare){
        for(let i=0;i<rings.length;i++){
          const waiting=hud.targets.some(g=>g.type==='pickup'&&g.p.x===bays[i].x&&g.p.z===bays[i].z)
          rings[i].visible=waiting
        }
        guide?.apply(car,hud)
        city?.update(car.p)
      }
    },
    dispose(){
      city?.dispose()
      root.removeFromParent()
      const disposed=new Set<T.BufferGeometry|T.Material|T.Texture>()
      root.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        if(!disposed.has(o.geometry)){o.geometry.dispose();disposed.add(o.geometry)}
        for(const m of Array.isArray(o.material)?o.material:[o.material]){
          if(m===material||disposed.has(m))continue
          for(const map of [m.map,m.normalMap,m.roughnessMap,m.bumpMap,m.alphaMap,m.emissiveMap]){
            if(map&&!disposed.has(map)){map.dispose();disposed.add(map)}
          }
          m.dispose();disposed.add(m)
        }
      })
      material.dispose()
    }
  }
}
