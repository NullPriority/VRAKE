import * as T from 'three/webgpu'
import {v} from '../../world/streets'
import {generator} from '../../art/world/kit'
import {District,basis,finish} from '../../scenery/mesh'
import {villa,grove} from '../../scenery/architecture'
import {workshop,Shop,palm,fir} from '../../urban/art/detail'
import {exchange,freight,wheel,observatory} from '../../urban/art/landmarks'
import {mansion,hotel,market,cable} from '../../urban/art/terraces'
import {terraces} from '../../urban/art/plinth'
import {panels} from '../../urban/art/painting'
import type {Parcel,Use} from '../../urban/art/parcels'
import type {Field} from './terrain'

function hilltop(field:Field,x:number,z:number,w:number){
 let max=field.at(x,z)
 for(const i of [-w,0,w])for(const j of [-w,0,w])max=Math.max(max,field.at(x+i,z+j))
 return max
}

/** A civic building announces the common drop-off, with smaller landmarks
 * identifying different districts. Their footprints occupy real unclaimed lots. */
export function gardens(field:Field,root:T.Group){
 const {leg}=field,origin=leg.pickup,snow=leg.theme==='snow'
 const walls=typeof document==='undefined'?new T.MeshStandardNodeMaterial({vertexColors:true}):finish()
 const paint=new T.MeshStandardNodeMaterial({map:panels(),vertexColors:true,side:T.DoubleSide,roughness:.76,metalness:.072})
 walls.userData.slot='walls';paint.userData.slot='garden'
 const rng=generator(leg.index*17713+Math.trunc(leg.drop.x*673)+723802)
 const landmark=(role:Use,x:number,z:number)=>{
  const radius=role==='freight'?24:role==='wheel'?15:role==='clock'?14:19
  for(let n=0;n<48;n++){
   const r=4*n,angle=n*2.4
   const X=x+r*Math.cos(angle),Z=z+r*Math.sin(angle)
   if(!field.free(X,Z,radius))continue
   const y=hilltop(field,X,Z,radius*.7)
   if(y-field.at(X,Z)>6)continue
   field.claim(X,Z,radius)
   const p=v(X,y-.7,Z),s=origin.z-Z
   const lot:Parcel={p,s,use:role,size:radius,side:X>origin.x?1:-1}
   const d=new District(),a=workshop(d,p)
   terraces(a,lot,snow)
   const scale=role==='wheel'?.78:1
   const b=new Shop(d,(x,y,z)=>a.at(scale*x,1.82+scale*y,scale*z))
   switch(role){
    case 'villa':mansion(b,s);break
    case 'resort':hotel(b);break
    case 'clock':exchange(b,snow);break
    case 'freight':freight(b);break
    case 'market':{
     market(b)
     // Hairpins bring the rear elevation into view on the second pass.
     const rear=b.side(0,0,-13.17,Math.PI)
     for(const k of [-1,0,1]){
      const x=k*8
      rear.box(x,5.3,0,7.68,6.7,.26,0x773a30)
      for(const level of [3.75,6.91]){
       rear.box(x,level,.22,6.59,2.13,.15,0x336580)
       rear.box(x,level+1.1,.44,7.04,.21,.73,0xffe6b5)
       for(let j=-1;j<=1;j++)rear.box(x+1.61*j,level,.36,.14,2.13,.2,0xaf6e46)
      }
      rear.box(x,9.9,.2,8.17,.49,.65,0x187371)
      rear.poster(x,11.33,.36,2.33,2.33,9)
      for(const side of [-1,1])rear.box(x+side*3.64,5,.43,.23,10,.75,0xffcc97)
     }
     break
    }
    case 'dome':observatory(b,snow);break
    case 'wheel':wheel(b);break
   }
   d.add(root,paint,'Civic terrace / '+role,true)
   root.children.at(-1)!.userData={station:s-radius,length:radius*2}
   return
  }
 }
 const civic:Use[]=snow?['resort','clock','dome']:['clock','wheel','market','dome']
 const jobs=[
  ()=>landmark(civic[leg.index%civic.length],leg.drop.x+43,leg.drop.z-26),
  ()=>landmark(snow?'dome':'villa',origin.x-56,origin.z-112),
  ()=>landmark(snow?'resort':'market',origin.x+56,origin.z-194),
  ()=>landmark(snow?'clock':'freight',origin.x+126,origin.z-446),
  ()=>landmark(civic[(leg.index+1)%civic.length],origin.x-147,origin.z-390)
 ]
 for(let band=0;band<9;band++)jobs.push(()=>{
  const houses=new District(),green=new District(),b=new District()
  const start=band*104
  // Groups of homes share the same urban grid and stepped retaining wall
  // palette. Trees screen distant cuts and frame exposed bends.
  for(let j=0;j<5;j++){
   const z=origin.z-start-11-j*20
   for(let i=-18;i<=18;i++){
    const x=origin.x+i*21+Math.sin(.02*z)*4
    if(rng()<.19||!field.free(x,z,6.8,6.1))continue
    const w=10+rng()*6,depth=5.85+rng()*5
    const turn=Math.floor(rng()*4)
    const rx=(turn%2?depth:w)/2+1.3,rz=(turn%2?w:depth)/2+1.3
    if(!field.free(x,z,rx,rz))continue
    const top=hilltop(field,x,z,Math.max(rx,rz))
    if(top-field.at(x,z)>4.3)continue
    const q=v(x,top-.28,z)
    const yaw=Math.PI+turn*Math.PI/2
    const h=1+Math.floor(rng()*(Math.abs(i)>11?6:3))
    const length=w+1.4
    houses.block(basis(q,yaw),0,-5.5,0,length,11,depth+.9,snow?0x999fac:0x986f59,10)
    villa(houses,q,yaw,rng,w,depth,h,0,-1,snow)
    field.claim(x,z,rx,rz)
   }
  }
  for(let i=0;i<540;i++){
   const x=origin.x+(rng()-.5)*745,z=origin.z-start-rng()*104
   const scale=.66+rng()*1.26
   if(!field.free(x,z,scale*1.85))continue
   field.claim(x,z,.35)
   const q=v(x,field.at(x,z)-.2,z)
   if(snow&&i%3===0)fir(workshop(b,q),0,0,6+rng()*8)
   else if(i%7===0&&!snow)palm(workshop(b,q),0,0,7+rng()*8)
   else grove(green,q,rng,scale,snow)
  }
  if(snow&&band%3===0){
   const span=workshop(b,v(origin.x,origin.y-start*.13+40,origin.z-start-50),0)
   cable(span,[-361,6,0],[354,-7,0],true)
   for(const k of [-1,1])span.box(k*355,-49,0,2,112,2,0x324551)
  }
  const group=new T.Group()
  group.userData={station:start-12,length:128}
  houses.add(group,walls,'Hill houses',true)
  green.add(group,walls,'Windbreak',true)
  b.add(group,paint,'Sky gardens',true)
  root.add(group)
 })
 return jobs
}
