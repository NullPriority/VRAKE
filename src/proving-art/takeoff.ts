import * as T from 'three/webgpu'
import type {Solid,V} from '../contracts'
import {Batch} from '../art/world/kit'
import {Pack} from '../trackside/mesh'
import {trestle,type Pier} from '../trackside/launch'
import {catchNet} from '../trackside/graphics'
import {tractionPlate} from './floor'
import type {Stencils} from './stencils'

const rust=0xb1380f,hot=0xff6315,ivory=0xffe8ae,night=0x142333,
 nickel=0xa5b1ae,iron=0x344755,teal=0x167987

/** The floor is made directly from the upper corners of each collider.
 * Stitch the supporting frame to those cuts, not an idealised curve.
 * 'f' is the distance forward (local -Z), in the deck's inclined frame. */
export function takeoff(root:T.Group,launch:Solid[],art:Stencils,block?:Solid,landing?:Solid){
 if(!launch.length)return
 const pack=new Pack(),b=pack.metal
 const contact=new Pack()
 const footprint=(x:number,y:number,z:number,w:number,d:number)=>{
  contact.rubber.patch(1,1,(u,v)=>({x:x+1.48*(u-.5)*w,y:y+.006,z:z+1.48*(v-.5)*d}),0xffffff,[1,1])
 }
 if(block&&landing)footprint(block.p.x,landing.p.y+landing.size.y/2,block.p.z,block.size.x,block.size.z)
 const lamps=new Batch()
 const previous=new Map<number,Pier>()
 const last=launch.length-1
 for(const [i,s] of launch.entries()){
  const top=s.size.y*.5,a=2*Math.atan2(s.q.x,s.q.w),w=s.size.x,d=s.size.z
  const {piece:p,at}=b.local(s.p,0,a)
  const edge=w/2
  pack.rubber.patch(1,1,(u,v)=>at((u-.5)*w,top,(v-.5)*d),0xffffff,[1,1])
  // The tread sits on an orthotropic box girder with paired stringers
  // and a deep crossmember at each expansion joint.
  p(0,top-.092,0,w-.16,.17,d,night)
  p(0,-top+.09,d/2-.132,w-.48,.197,.25,iron)
  for(const dir of [-1,1]){
   const side=dir*edge
   for(const x of [edge*.21,edge*.54,edge-.47]){
    p(dir*x,-.061,0,.11,.26,d,iron)
    p(dir*x,-top+.031,0,.241,.06,d,night)
   }
   // Two edge flanges frame a replaceable enamel fascia with a stepped
   // edge, reflector housings and steel joint caps.
   p(side-dir*.13,-.014,0,.21,.323,d-.021,hot)
   p(side-dir*.109,top-.045,0,.22,.084,d,nickel)
   p(side-dir*.116,-top+.043,0,.226,.089,d,rust)
   p(side-dir*.061,-.005,d/2-.094,.124,.37,.19,iron)
   for(const f of [-.31,.31]){
    const z=f*d
    p(side-dir*.033,-.007,z,.067,.196,.573,night)
    lamps.piece(at(side,.006,z),.021,.073,.42,ivory,0,a)
    // The upper lenses sit flush at the extreme outside of the tyre line.
    p(side-dir*.175,top+.004,z,.23,.016,.52,iron)
    lamps.piece(at(side-dir*.175,top+.013,z),.107,.011,.39,0xffb33b,0,a)
   }
   art.face('stripe',(u,v)=>at(side,v*.211,d*u*.31))
  }
  const makePier=(x:number,f:number):Pier=>{
   const head=at(x,-top+.009,f)
   return {head,base:{...head,y:0}}
  }
  const foot=edge-.5,cut=d/2-.245
  for(const side of [-1,0,1]){
   const x=foot*side
   const start=previous.get(side)??makePier(x,-d/2)
   const end=makePier(x,cut)
   previous.set(side,end)
   trestle(b,start,end,hot)
   if(end.head.y>.18)footprint(x,0,end.head.z,.68,.72)
   if(!side||start.head.y<.2)continue
   // Rope lacing pulls away from the girder joints at mid-span.
   const atNet=(u:number,v:number)=>{
    const y=T.MathUtils.lerp(start.head.y,end.head.y,u)
    const sag=4*u*(1-u)*Math.min(.19,y*.089)
    return {x:x-side*(.188+sag*4*v*(1-v)),y:.091+(y-.136)*v-sag*v,z:T.MathUtils.lerp(start.head.z,end.head.z,u)}
   }
   pack.wire.patch(8,3,atNet,0xffffff,[d*2.45,(end.head.y+start.head.y)*1.21])
   for(let j=0;j<5;j++)b.beam(atNet(j/5,1),atNet((j+1)/5,1),.044,hot)
   b.beam(atNet(0,0),atNet(1,0),.051,teal)
   // Stay plates pick up the outer edges, leaving the road clear above.
   for(const y of [.224,end.head.y-.177]){
    b.piece({x:x+side*.127,y,z:end.head.z},.083,.34,.48,iron)
    for(const dir of [-1,1]){
     b.piece({x:x+side*.178,y,z:end.head.z+dir*.144},.082,.048,.082,nickel,0,0,Math.PI/2,'barrel')
    }
   }
  }
  if(i===last){
   const {head}=previous.get(1)!
   const topY=head.y,z=head.z
   const loc=(x:number,y:number):V=>({x:x+s.p.x,y,z})
   p(0,-.021,d/2-.047,w-.086,.35,.093,rust)
   for(const dir of [-1,1]){
    for(let j=0;j<2;j++){
     const y=topY*(.1+.41*j)
     b.beam(loc(0,y),loc(dir*foot,y+topY*.4),.211,nickel)
     b.beam(loc(dir*foot,y),loc(0,y+topY*.4),.16,iron)
     b.beam(loc(0,y),loc(dir*foot,y),.23,iron)
    }
    b.beam(loc(dir*foot,topY-.1),loc(dir*foot*.69,topY-.78),.24,hot)
   }
   const h=Math.min(1.62,topY*.22)
   b.piece(loc(0,topY*.61),w-.44,h+.17,.395,night)
   art.wall('#VRAKE   /   TIDEBREAK',s.p.x,topY*.61,z-.205,w-.86,h,Math.PI)
   pack.wire.patch(8,3,(u,v)=>({x:s.p.x+(u-.5)*2*foot,y:.15+v*(topY-.21),z:z+.168+.11*Math.sin(Math.PI*u)}),0xffffff,[w*2.4,topY*2.4])
  }
 }
 const steel=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.411,metalness:.46})
 root.add(b.mesh('Launch / galvanized chassis',steel))
 const glow=new T.MeshBasicNodeMaterial({vertexColors:true,color:new T.Color(3,2.1,1.25)})
 root.add(lamps.mesh('Launch / embedded lights',glow,false))
 pack.rubber.append(root,tractionPlate(),'Launch / anti-slip deck')
 const wire=new T.MeshBasicNodeMaterial({map:catchNet(),side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.86,forceSinglePass:true})
 pack.wire.append(root,wire,'Launch / safety mesh',false)
 const c=document.createElement('canvas')
 c.width=c.height=128
 const ctx=c.getContext('2d')!
 ctx.filter='blur(7px)';ctx.fillRect(19,19,90,90)
 const ambient=new T.MeshBasicNodeMaterial({map:new T.CanvasTexture(c),color:0x10171e,transparent:true,opacity:.69,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 contact.rubber.append(root,ambient,'Launch / foundation contact',false)
}
