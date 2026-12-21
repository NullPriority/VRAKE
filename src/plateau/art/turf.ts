import * as T from 'three/webgpu'
import {generator} from '../../art/world/kit'
import {Ribbon} from '../../art/world/ribbon'
import {v} from '../../world/streets'
import type {V} from '../../contracts'

const clamp=(x:number)=>Math.min(1,Math.max(0,x))
// Tufts are shared by a whole stretch of street. A patch boundary follows
// the banked sidewalk, with worn paths and a low fringe of shorter blades.
export class Turf{
 private clumps=new Map<number,number[]>()
 private random:()=>number
 constructor(seed:number){this.random=generator(seed)}
 bed(base:Ribbon,a:V,b:V,c:V,d:V,first:boolean,last:boolean){
  const rng=this.random
  const width=Math.hypot(a.x-b.x,a.z-b.z)
  if(width<.06)return
  const sample=(u:number,t:number)=>{
   const x=a.x+(c.x-a.x)*t,z=a.z+(c.z-a.z)*t
   const edge=clamp((first?(1-t)**4:0)+(last?t**4:0))
   const drift=Math.sin(x*1.62+z*.65)*.035+Math.sin(.55*x-z*1.23)*.045
   const w=.085+edge*.36
   const s=w+u*(1-2*w)+drift*.65
   const y=a.y+(c.y-a.y)*t
   const h=clamp(Math.min(u,1-u)*5)*(1-edge)
   return v(x+s*(b.x+(d.x-b.x)*t-x),y+s*(b.y+(d.y-b.y)*t-y)+.028*h,z+s*(b.z+(d.z-b.z)*t-z))
  }
  base.grid(5,5,(u,t)=>{
   const p=sample(u,t)
   const shade=Math.sin(p.x*.95+p.z*1.76)+Math.cos(1.3*p.x-p.z*.65)
   return [p,p.x,p.z,u===0||u===1?0x72733a:shade>.7?0x8d9e43:shade<-.8?0x416539:0x638339]
  })
  const count=Math.min(200,Math.ceil(width*Math.hypot(a.x-c.x,a.z-c.z)*15))
  for(let i=0;i<count;i++){
   const u=rng(),t=rng(),p=sample(u,t)
   const patch=clamp(.59+.29*Math.cos(p.x*2.56-p.z)+.21*Math.sin(p.z*4.9+p.x))
   if(rng()>.4+.6*patch)continue
   const height=(.43+.65*patch+.32*rng())*(.44+.56*clamp(Math.min(u,1-u)*6))
   const bin=Math.floor(p.z/58)
   let row=this.clumps.get(bin)
   if(!row){row=[];this.clumps.set(bin,row)}
   row.push(p.x,p.y-.018,p.z,rng()*Math.PI*2,height)
  }
 }
 add(root:T.Group,material:T.Material){
  if(!this.clumps.size)return
  const tuft=new Ribbon(),rng=generator(5067)
  for(let j=0;j<10;j++){
   const a=j*2.4,h=.105+.19*rng(),w=.013+.015*rng(),s=Math.sin(a),c=Math.cos(a)
   const start=.075*rng(),lean=.045+.11*rng()
   const point=(l:number,k:number,y:number)=>v(c*l-s*k,y,s*l+c*k)
   const l=point(start,-w,0),r=point(start,w,0)
   const x=point(start+lean*.26,-w*.6,h*.58),y=point(start+lean*.26,w*.6,h*.58)
   const tip=point(start+lean,0,h)
   const tint=j%4?0x86ad42:0xb3b851
   tuft.tri(l,r,x,0x2d5027,0x426427,tint)
   tuft.tri(r,y,x,0x426427,tint,tint)
   tuft.tri(x,y,tip,tint,tint,j%4?0xb0ce63:0xf5d583)
  }
  const g=tuft.mesh('Grass blades',material)!.geometry
  const dummy=new T.Object3D()
  for(const row of this.clumps.values()){
   const m=new T.InstancedMesh(g,material,row.length/5),lod=new T.LOD()
   lod.position.set(row[0],row[1],row[2])
   for(let i=0;i<row.length;i+=5){
    dummy.position.set(row[i],row[i+1],row[i+2]).sub(lod.position)
    dummy.rotation.y=row[i+3];dummy.scale.set(.92,row[i+4],.92)
    dummy.updateMatrix();m.setMatrixAt(i/5,dummy.matrix)
   }
   m.name='Verge • clover and oat grass';m.receiveShadow=true
   lod.addLevel(m,0);lod.addLevel(new T.Group(),94,.12)
   root.add(lod)
  }
 }
}
