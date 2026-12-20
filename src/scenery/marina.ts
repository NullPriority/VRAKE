import * as T from 'three/webgpu'
import {positionWorld,texture,time,vec2} from 'three/tsl'
import {v} from '../world/streets'
import {generator,Batch} from '../art/world/kit'
import type {V} from '../contracts'
import {District,basis,choose,type RNG} from './mesh'

const navy=0x18344c,iron=0x254453,cream=0xf9eed6,red=0xc14525,orange=0xed8529,white=0xfff7ea

/** Two drifting water scales from one repeating painted current map.
 * The time input affects color only. */
export function seaPlane(root:T.Group){
 const n=256,bytes=new Uint8Array(n*n*4)
 const r=generator(2305843)
 const water=new Float32Array(n*n)
 for(const count of [4,8,16,32,64,128]){
  const tile=Float32Array.from({length:count*count},r)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x/n*count,w=y/n*count
   const a=Math.floor(u),b=Math.floor(w)
   const row=(j:number)=>tile[j*count+a]*(1-u+a)+tile[j*count+(a+1)%count]*(u-a)
   water[y*n+x]+=((1-w+b)*row(b)+(w-b)*row((b+1)%count))/6
  }
 }
 for(let i=0;i<n*n;i++){
  const q=water[i],diff=water[(i+n)%(n*n)]-q
  const glint=Math.max(0,diff-.039)*2200
  bytes[4*i]=Math.min(255,8+q*31+glint)
  bytes[4*i+1]=Math.min(255,46+q*142+glint)
  bytes[4*i+2]=Math.min(255,89+q*119+glint)
  bytes[4*i+3]=255
 }
 const map=new T.DataTexture(bytes,n,n)
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
 map.anisotropy=4;map.needsUpdate=true
 const m=new T.MeshStandardNodeMaterial({roughness:.29,metalness:.21,map})
 const uv=positionWorld.xz
 const ripples=texture(map,uv.mul(vec2(.013,.052)).add(vec2(time.mul(.0045),time.mul(.014)))).rgb
 const tidal=texture(map,uv.mul(vec2(.0015,.009)).sub(vec2(0,time.mul(.0018)))).rgb
 m.colorNode=ripples.mul(.54).add(tidal.mul(.59))
 const mesh=new T.Mesh(new T.PlaneGeometry(3500,3500),m)
 mesh.position.set(315,.005,-210)
 mesh.rotation.x=-Math.PI*.5
 mesh.name='Tidebreak / incoming tide'
 root.add(mesh)
}

function vessel(d:District,p:V,h:number,r:RNG,scale=1){
 const frame=basis(p,h)
 const at=(x:number,y:number,z:number)=>frame(x*scale,y*scale,z*scale)
 const body=choose(r,[0x32637a,0x23576d,0x3c5057,0x623f35])
 for(const side of [-1,1]){
  const rim=(y:number,z:number)=>at(side*(z<17?5.7:.1),y,z)
  for(const [a,b] of [[-23,13],[13,25]]){
   d.quad(rim(-.4,a),rim(1.04,a),rim(1.04,b),rim(-.4,b),red)
   d.quad(rim(1.04,a),rim(4.18,a),rim(4.18,b),rim(1.04,b),body,11,.6)
   d.quad(rim(4.18,a),rim(4.41,a),rim(4.41,b),rim(4.18,b),cream)
   d.quad(rim(4.41,a),at(0,4.41,a),at(0,4.41,b),rim(4.41,b),navy)
  }
  d.tri(at(side*6,.13,14),at(side*9,.13,-17),at(side*5.64,.13,-21),0xa8dadd)
 }
 d.block(at,0,2,-22.8,11.39,4.63,.5,body)
 d.block(at,0,6.52,-13,8.7,4.21,9,cream)
 d.block(at,0,9.76,-12,10.3,2.55,6.72,white)
 d.block(at,0,10.21,-12,10.54,1.33,6.92,navy)
 d.block(at,0,11.33,-12,11.01,.63,7.25,white)
 d.block(at,0,13.94,-12,.31,5.61,.31,cream)
 d.block(at,0,14.38,-12,3.25,.25,.25,iron)
 d.block(at,0,8.9,-19,2.24,8.85,1.99,red)
 d.block(at,0,13,-19,2.44,1.77,2.14,iron)
 for(let k=-1;k<=1;k++)for(let j=0;j<4;j++){
  const s=1+Math.floor(r()*2)
  d.block(at,k*3.36,4.37+1.3*s,j*5.77-4,3.21,2.59*s,5.55,choose(r,[red,orange,0x308d99,0xa4b6be,0x487182]),11)
 }
}

function sail(d:District,p:V,h:number){
 const a=basis(p,h)
 d.block(a,0,.47,0,2.7,.99,8.8,cream)
 d.block(a,0,.74,0,2.84,.19,8.91,navy)
 d.block(a,0,6.83,.33,.12,12.1,.12,iron)
 d.tri(a(-.13,2,-3.91),a(0,12.68,.09),a(.21,2,.07),cream)
 d.tri(a(.52,1.69,.72),a(0,12,.44),a(-.74,1.79,4.72),white)
 d.tri(a(0,12.43,.33),a(0,13.06,.33),a(0,12.82,-1.37),red)
}

function beacon(d:District,p:V){
 const a=basis(p,.29)
 d.cylinder(a,0,-1,0,12,9,3,0xb3a998,16)
 for(let j=0;j<5;j++)d.cylinder(a,0,2+j*3.8,0,4.1-.4*j,3.7-.4*j,3.8,j%2?red:cream,16)
 d.cylinder(a,0,21,0,3.2,3.2,.6,navy,16)
 d.cylinder(a,0,21.6,0,1.97,1.97,3.42,0xffcc70,12)
 for(let j=0;j<8;j++){
  const t=j*Math.PI/4
  d.block(a,2.1*Math.sin(t),23,2.1*Math.cos(t),.22,4,.22,navy)
 }
 d.cylinder(a,0,25,0,3,0,2.8,red,16)
 d.block(a,0,28,0,.18,3,.18,navy)
 d.block(a,4,4,3,6,4,5,cream,6)
 d.block(a,4,6,3,6.71,.7,5.8,red)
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

export function marina(d:District,b:Batch,fare:boolean,r:RNG){
 const piers=fare?[[83,-226,.27],[272,-13,2.6]]:[[163,-29,.22],[-98,-276,1.3],[216,-479,2.5],[514,-241,3.35],[769,-406,.72],[610,-554,0]]
 for(const [x,z,h] of piers){
  const a=basis(v(x,0,z),h)
  d.block(a,0,.54,0,109,4.45,28,0x998575,10)
  d.block(a,0,2.71,0,109.8,.47,28.4,0xebdeca)
  for(let j=-6;j<=6;j++)d.block(a,8*j,1.43,14.13,1.43,3.6,.8,navy)
  for(let j=-4;j<=4;j++)for(let k=0;k<2;k++){
   d.block(a,j*9.05,4.47+k*3.11,-4.5,8.96,3,6.36,choose(r,[red,navy,orange,0x639f9e,0x8f4d39]),11)
  }
  dockCrane(b,a(-22,2.94,9),h+.23)
  dockCrane(b,a(26,2.94,9),h-.27)
  vessel(d,a(0,0,26),h+Math.PI*.5,r,1.42)
 }
 for(const [x,z] of fare?[[-90,-125],[242,-277]]:[[69,-141],[-13,-383],[345,-338],[475,-168],[742,-519]])beacon(d,v(x,0,z))
 const lanes=fare?[[76,-311],[256,-176]]:[[89,-67],[-65,-388],[310,-62],[399,-402],[553,-514],[776,-255]]
 for(const [x,z] of lanes){
  for(let i=0;i<7;i++)sail(d,v(x+25*Math.sin(i*2.4),0,z+11*(i-3)),r()*1.5)
 }
}
