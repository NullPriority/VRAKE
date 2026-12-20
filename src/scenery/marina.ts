import * as T from 'three/webgpu'
import {coastline} from './water/contact'
import {windMap,ocean} from './water/ocean'
import {cargo,lighthouse,quay,sloop} from './water/quays'
import {pilots} from './water/pilots'
import {shipping} from './water/plan'
import {v} from '../world/streets'
import {Batch} from '../art/world/kit'
import type {V} from '../contracts'
import {District,basis,type RNG} from './mesh'
import type {Streets} from '../world/streets'

const navy=0x18344c,iron=0x254453,cream=0xf9eed6,red=0xc14525,orange=0xed8529

function openWater(){
 const map=new T.DataTexture(new Uint8Array([0]),1,1,T.RedFormat)
 map.needsUpdate=true
 return {ox:0,oz:0,size:1800,map}
}
export function seaPlane(root:T.Group,t?:Streets,harbor?:District,land?:District,coating?:T.Material,extra:ReadonlyArray<T.BufferGeometry>=[]){
 const shelf=t&&harbor&&land?coastline(t,[harbor,land],extra):openWater()
 const wind=windMap()
 root.add(ocean(shelf,wind))
 if(t&&coating)pilots(root,coating,wind,shipping(t.mode==='fare').lanes)
}

export function stageWater(root:T.Group,p:V){
 const sea=ocean(openWater(),windMap(),true)
 sea.geometry.translate(p.x,p.y,p.z)
 root.add(sea)
}

export function dockCrane(b:Batch,p:V,h:number){
 const {piece:x,at}=b.local(p,h)
 x(0,.45,0,10,1,9,iron)
 for(const s of [-1,1]){
  for(const z of [-3.1,3.1])b.beam(at(4*s,.7,z),at(s*1.49,10,z*.41),.65,orange)
  b.beam(at(s*1.4,8,1),at(s*1.18,32,-2),.43,orange)
  b.beam(at(s*1.21,31.62,-2),at(s*1.41,27.75,22),.094,iron)
  b.beam(at(s*1.21,31.62,-2),at(s*1.46,14.14,-9),.106,iron)
  b.beam(at(s*1.45,12,-9),at(s*1.45,25.72,22),.29,orange)
  b.beam(at(s*1.45,14,-9),at(s*1.45,27.72,22),.29,orange)
  for(let j=0;j<14;j++){
   const z=-9+j*31/14
   const edge=(k:number)=>at(s*1.45,12+(z+9+31*k/14)*.442+((j+k)%2)*2,z+k*31/14)
   b.beam(edge(0),edge(1),.173,orange)
  }
  b.beam(at(s*1.2,25.42,21.5),at(s*1.2,8.71,21.5),.09,navy)
 }
 x(0,8.41,0,5,.63,5.4,navy)
 x(0,10.34,0,3.67,3.21,3.99,orange)
 x(0,17.95,2.67,4.11,3.7,4.32,cream)
 x(0,18.44,2.67,4.22,1.32,4.48,iron)
 x(0,13,-7.5,4.81,3.99,3.66,navy)
 x(0,26.67,22,3.46,2.03,.48,orange)
 x(0,8.67,21.5,3.84,.55,1.12,red)
}

export function marina(d:District,b:Batch,t:Streets,r:RNG){
 const {piers,beacons,slips}=shipping(t.mode==='fare')
 for(const [x,z,h] of piers){
  const a=basis(v(x,0,z),h)
  quay(d,a,r)
  dockCrane(b,a(-22,2.94,9),h+.23)
  dockCrane(b,a(26,2.94,9),h-.27)
  cargo(d,a(0,0,26),h+Math.PI*.5,r)
 }
 for(const [x,z] of beacons)lighthouse(d,v(x,0,z),r)
 for(const [x,z] of slips){
  for(let i=0;i<3;i++)sloop(d,v(x+9*Math.sin(i*2.4),0,z+9*(i-1)),r()*1.5,i)
 }
}
