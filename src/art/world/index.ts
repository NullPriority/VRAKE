import * as T from 'three/webgpu'
import type {Environment} from '../../assets'
import type {Track,V} from '../../contracts'
import {bays,stops,shelters,point,v,type Streets,location} from '../../world/streets'
import {Batch,breakable,generator,passenger,label,navy,red,lemon,amber,teal,ivory,concrete,iron,white,paving} from './kit'
import {createTraffic,resetTraffic,spinTraffic} from '../../traffic'
import {harbor,shop,tree,crane} from './harbor'
import {street,terrace,gates,gantry,overlook} from './roads'

const HALF=Math.PI/2
function service(b:Batch,root:T.Group,p:V,i:number) {
  const pickup=i<4
  const heading=pickup?i*HALF:[-HALF,0,HALF][i-4]
  const paint=pickup?amber:0x2beaba
  const {at,piece:x}=b.local(p,heading)
  for(let j=0;j<32;j++){
    const h=j*Math.PI/16
    b.piece(point(p,h,0,8.95,.012),1.64,.025,.26,paint,h)
    if(j%4===0)b.piece(point(p,h,0,8.25,.012),.23,.025,1,paint,h)
  }
  for(const side of [-1,1]){
    x(side*3.32,.012,0,.22,.024,8,paint)
    for(let j=-3;j<=3;j++)x(side*4.17,.012,j,.3,.026,1.05,paint,side*.8)
  }
  if(pickup){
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
  }else{
    x(0,4.93,2,5.7,1.02,.22,navy)
    label(root,'Drop off',at(0,4.93,1.88),heading,5.45,.91,'#007770')
    for(const s of [-1,1])x(s*2.49,3.97,2,.65,.79,.65,paint,0,Math.PI,0,'cone')
  }
}
function market(b:Batch,root:T.Group,t:Streets,r:()=>number) {
  for(const solid of t.solids){
    if(!solid.id.startsWith('block/'))continue
    const {p,size}=solid
    // High collision box encloses all four facades. Keep its rendered base
    // below the shop windows and cover the courtyard from the approach streets.
    b.piece(point(p,0,0,0,-4.35),size.x,3.46,size.z,concrete)
    for(const side of [-1,1]){
      shop(b,point(p,0,side*18.15,0,-2.9),side*HALF,r,10.6)
      for(let j=-2;j<=2;j++){
        const base=point(p,0,j*9.61,side*11.3,-2.72-side*1.81)
        if(j===0&&side===1)tree(b,point(base,0,0,-6.2,4.7),r,1.8)
        shop(b,base,side>0?0:Math.PI,r,9.47)
      }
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
  for(const side of [-1,1]){
    const z=side>0?-165:23,y=side>0?4:12
    b.piece(v(82,y+.27,z),210,.64,.5,concrete)
    b.piece(v(82,y+1.1,z),210,.19,.23,teal)
    for(let j=-22;j<=186;j+=3)b.piece(v(j,y+.73,z),.12,.94,.2,iron)
    for(let j=-16;j<=180;j+=12){
      if(side<0)shop(b,v(j,y,z+7),0,r,11.7)
      else if(j%36===8)tree(b,v(j,y,z-1.2),r,1.3)
    }
  }
  for(let j=0;j<4;j++){
    const p=v(-30,12-j*2,-j*42)
    shop(b,p,HALF,r,13)
    tree(b,point(p,0,4.3,8),r,1.3)
    crane(b,v(j*53,1,-194),j*.26-.8)
  }
  for(const x of [0,164])for(const z of [-41,-101]){
    const y=z===-41?10:6
    tree(b,v(x+(x===0?-1:1)*23.45,y,z),r,1.38)
  }
  // The open cross street is also the receiving corridor for a deliberate roll.
  // No structural member or sign hangs inside the airborne envelope.
  gantry(b,root,v(0,4,-164.5),0,47,'Pump House Nine')
  ;[...bays,...stops].forEach((p,i)=>service(b,root,p,i))
}

export function createEnvironment(track:Track):Environment{
  const t=track as Streets, fare=t.mode==='fare'
  const root=new T.Group()
  root.name=fare?'Lowerworks':'Tidebreak descent'
  const material=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.86,metalness:.025})
  material.name='Tidebreak · enamel and plaster'
  const asphalt=material.clone(),aggregate=paving()
  asphalt.name='Tidebreak · mineral aggregate'
  asphalt.map=aggregate
  const r=generator(450289)
  const horizon=new Batch()
  harbor(horizon,fare?v(82,0,-71):v(145,0,-460),r)
  // Stepped skyline outside the collision corridor.
  for(let i=0;i<350;i++){
    const x=fare?r()*360-100:r()*680-177,z=fare?r()*200-65:r()*1060-880
    if(fare?x> -40&&x<217&&z<40:location(t,v(x,0,z)).residual<45*45)continue
    const ht=Math.max(1,(fare?15:70)+z*.08)+r()*22
    const w=9+r()*12
    horizon.piece(v(x,ht/2,z),w,ht,w, [0xd79b75,0xe5c292,0x92adab,0xe5c3a4][i%4])
    horizon.piece(v(x,ht,z),w+.4,1.3,w+.4,i%2?red:teal)
    for(let j=1;j<4;j++)horizon.piece(v(x,ht-j*3,z),w+.1,1,w+.1,iron)
  }
  root.add(horizon.mesh('Harbor and headlands',material,false))
  let surfaces=new Batch(),facades=new Batch()
  let cell=0
  for(const l of t.links){
    street(surfaces,l,t,r)
    if(!fare)terrace(facades,l,r)
    if(l.id==='leg1.0')overlook(facades,generator(4089))
    if(!fare&&l.id.endsWith('.10')){
      root.add(surfaces.mesh('Road '+cell,asphalt),facades.mesh('Terraces '+cell,material))
      surfaces=new Batch();facades=new Batch();cell++
    }
  }
  if(fare)market(facades,root,t,r)
  else gates(t,facades,root)
  root.add(surfaces.mesh('Road '+cell,asphalt),facades.mesh('Landmarks',material))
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
  const people=fare?bays.map((p,i)=>{
    const b=new Batch()
    passenger(b,i)
    const mesh=b.mesh('waiting/'+i,material)
    mesh.position.copy(point(shelters[i].p,i*HALF,.58,.46,.3))
    mesh.rotation.y=-i*HALF-.59
    root.add(mesh)
    return mesh
  }):[]
  const marker=new Batch()
  for(const side of [-1,1])marker.piece(v(side*.49,.45,0),.38,1.48,.43,lemon,0,0,-side*.8)
  const goal=marker.mesh('Service marker',material,false)
  goal.visible=false;root.add(goal)
  return {root,
    apply({traffic,car,hud}){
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
        for(let i=0;i<people.length;i++)people[i].visible=hud.targets.some(g=>g.type==='pickup'&&g.p.x===bays[i].x&&g.p.z===bays[i].z)
        const dest=hud.targets[0]
        goal.visible=!!dest&&hud.dwell===0&&Math.hypot(dest.p.x-car.p.x,dest.p.z-car.p.z)>3
        if(dest){
          goal.position.copy(dest.p);goal.position.y+=2.6+Math.sin(hud.tick*.042)*.21
          goal.rotation.y=Math.atan2(car.p.x-dest.p.x,car.p.z-dest.p.z)
        }
      }
    },
    dispose(){
      root.removeFromParent()
      const disposed=new Set<T.BufferGeometry|T.Material>()
      root.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        if(!disposed.has(o.geometry)){o.geometry.dispose();disposed.add(o.geometry)}
        if(o.material!==material&&o.material!==asphalt&&!disposed.has(o.material)){
          o.material.map?.dispose();o.material.dispose();disposed.add(o.material)
        }
      })
      material.dispose();asphalt.dispose();aggregate.dispose()
    }
  }
}
