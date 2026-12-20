import * as T from 'three/webgpu'
import type {V} from '../contracts'
import {generator} from '../art/world/kit'
import {basis,District,finish,type Local,type RNG} from './mesh'

/** One palette and silhouette family per passenger district. The front plane
 * always faces local -Z. Footprints are inclusive of attached trim. */
export const quarters=[
 {name:'Kiln Market',accent:0xbb3824,dark:0x632c24,wall:0xe6a258,sun:0xffbf3a,
  board:'#ae321c',trades:['HOT NOODLES','ORANGE GROVE','POTTERY']},
 {name:'Pump House Nine',accent:0xe67117,dark:0x23404a,wall:0xb45c39,sun:0xffac17,
  board:'#26424f',trades:['WORKSHOP','VALVE CO.','WATERWORKS']},
 {name:'Tideglass Terminal',accent:0x1ba2b5,dark:0x10394e,wall:0xe9e4d3,sun:0x94e6d6,
  board:'#076b83',trades:['FERRY TICKETS','SAIL LOFT','SEA MARKET']},
 {name:'Canal Cinema',accent:0xa63461,dark:0x382845,wall:0xe9bc9c,sun:0xffca73,
  board:'#722042',trades:['NIGHT SCREEN','PROJECTION','POPCORN']}
] as const
export type QuarterId=0|1|2|3
export const cream=0xfff0cd,coal=0x182e36,timber=0x6c4533,mint=0x3b978c
const tau=Math.PI*2
let signCanvas:HTMLCanvasElement|undefined
const prepared=new WeakMap<T.Group,{walls:T.Material;signs:T.Material}>()
function lettering(){
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=512
 const ctx=canvas.getContext('2d')!
 for(const [i,q] of quarters.entries())for(let j=0;j<4;j++){
  ctx.save();ctx.translate(j*512,i*128)
  ctx.fillStyle=q.board;ctx.fillRect(0,0,512,128)
  ctx.strokeStyle='#ffdc99';ctx.lineWidth=3
  ctx.strokeRect(25,11,462,106)
  ctx.textAlign='center';ctx.textBaseline='middle'
  const words=(j===0?q.name:q.trades[j-1]).toUpperCase()
  const style=i===3?'Georgia':'Arial'
  ctx.font='900 74px '+style
  ctx.fillStyle='#131f30';ctx.fillText(words,257,71,436)
  ctx.fillStyle='#ffedcc';ctx.fillText(words,256,68,436)
  ctx.restore()
 }
 return canvas
}
export class Quarter {
 readonly lines=new District()
 readonly walls=new District()
 add(root:T.Group,material?:T.Material){
  let materials=prepared.get(root)
  if(!materials){
   const browser=typeof document!=='undefined'
   const map=browser?new T.CanvasTexture(signCanvas??=lettering()):null
   if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=8}
   const signs=new T.MeshBasicNodeMaterial({map,side:T.DoubleSide,vertexColors:true})
   const walls=material??(browser?finish():new T.MeshStandardMaterial({vertexColors:true}))
   materials={walls,signs};prepared.set(root,materials)
  }
  this.walls.add(root,materials.walls,'Lowerworks · districts',true)
  this.lines.add(root,materials.signs,'Lowerworks · shop signs')
 }
}

/** Reusable local construction frame, separate from every driveable piece. */
export class Lot{
 readonly a:Local
 readonly d:District
 readonly theme:typeof quarters[number]
 readonly r:RNG
 constructor(readonly q:Quarter,readonly p:V,readonly h:number,readonly id:QuarterId,seed:number){
  this.a=basis(p,h);this.d=q.walls;this.theme=quarters[id];this.r=generator(seed)
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,tile=15){
  this.d.block(this.a,x,y,z,w,h,d,tint,tile)
 }
 drum(x:number,y:number,z:number,lo:number,hi:number,h:number,tint:number,n=12){
  this.d.cylinder(this.a,x,y,z,lo,hi,h,tint,n)
 }
 sign(x:number,y:number,z:number,w:number,h:number,code=0){
  const a=this.a
  this.box(x,y,z,w+.22,h+.21,.14,this.theme.dark)
  this.q.lines.quad(a(x+w*.5,y-h*.5,z+.083),a(x+w*.5,y+h*.5,z+.083),
   a(x-w*.5,y+h*.5,z+.083),a(x-w*.5,y-h*.5,z+.083),0xffffff,this.id*4+code,1)
 }
 circle(x:number,y:number,z:number,r:number,col:number,n=16){
  const a=this.a,at=(i:number)=>a(x+r*Math.cos(tau*i/n),y+r*Math.sin(tau*i/n),z)
  for(let i=0;i<n;i++)this.d.tri(at(i),a(x,y,z),at(i+1),col)
 }
 beam(x:number,y:number,xx:number,yy:number,z:number,width:number,col:number){
  const a=this.a,k=.5*width/Math.hypot(yy-y,xx-x),u=(yy-y)*k,v=(x-xx)*k
  this.d.quad(a(x-u,y-v,z),a(xx-u,yy-v,z),a(xx+u,yy+v,z),a(x+u,y+v,z),col)
 }
 // Structural daylight at street level, with discrete jambs and awning hems.
 arcade(width:number,y:number,z:number,n:number,height=3.3){
  const t=this.theme,span=width/n
  for(let i=0;i<n;i++){
   const x=-width*.5+(i+.5)*span
   this.box(x,y+height*.5,z,span-.13,height,.22,t.dark)
   this.box(x,y+height*.47,z+.129,span-.36,height*.79,.066,i%4===1?0xac844c:0x305763)
   this.box(x,y+height*.5,z+.19,.083,height,.09,cream)
   this.box(x,y+height*.68,z+.21,span-.29,.071,.062,cream)
   this.box(x,y+.13,z+.24,span-.12,.22,.51,coal)
   this.box(x-span*.5,y+height*.5,z+.24,.16,height,.24,t.dark)
  }
  this.box(width*.5,y+height*.5,z+.24,.16,height,.24,t.dark)
  this.box(0,y+height+.09,z+.29,width+.47,.24,.83,t.dark)
 }
 flowers(x:number,y:number,z:number,w:number,count=4){
  this.box(x,y,z,w,.34,.46,timber)
  for(let j=0;j<count;j++){
   const u=x+((j+.5)/count-.5)*w
   this.d.fronds(this.a(u,y+.23,z+.06),1.3,1.05,this.h,0xffebba,12,2)
   this.d.fronds(this.a(u,y+.04,z+.23),.75,.78+this.r()*.55,this.h,0xffedc9,13,2)
  }
 }
}

/** Compact market, machine works, ferry business, cinema retail frontage.
 * Single unit envelope: 15 × 9.5 m. Center stands on the local grade. */
export function storefront(l:Lot,trade=1,snow=false){
 const {a,d,theme:t,id,r}=l
 const height=6.88+Math.floor(r()*2)*2.74
 l.box(0,height*.5,-.83,14.15,height,7.2,t.wall,11)
 const glazing=([0,5,3,2] as const)[id]
 for(const side of [-1,1]){
  l.box(side*6.92,height*.5,2.84,.31,height,.39,t.dark)
  l.box(side*7.12,height*.5,0,.13,height,5.32,0xede2c9,glazing)
 }
 // The service street faces the backs of many stores. Wrap glazing and
 // cornices around all three return walls, with a recessed loading bay.
 for(const side of [-1,1]){
  const cx=side*7.13
  l.box(cx,height*.5,-3.5,.18,height,1.8,cream,glazing)
  l.box(cx,height*.5,-4.35,.24,height,.19,t.dark)
 }
 const rear=-4.45
 l.box(0,.28,-.83,14.61,.53,7.43,0x9f9885,10)
 l.box(0,.59,-.83,14.64,.13,7.52,snow?0xd8e9f8:cream)
 d.quad(a(7,0,rear),a(7,height,rear),a(-7,height,rear),a(-7,0,rear),0xf8eee3,glazing,.7,1,height<8?.33:0)
 l.box(0,3.34,-.82,14.61,.19,7.72,t.dark)
 l.box(-2.77,1.62,rear-.09,4.03,3.24,.18,t.dark)
 l.box(-2.77,1.46,rear-.21,3.71,2.87,.11,0x50636a)
 for(let j=1;j<=6;j++)l.box(-2.77,j*.4,rear-.28,3.72,.052,.072,0x2c3d43)
 l.box(-2.77,3.11,rear-.26,1.58,.134,.18,0xffcb7a)
 l.arcade(13.42,.06,2.88,id===2?6:4)
 for(let j=0;j<2;j++)d.quad(a(-6.83+j*6.83,3.42,2.81),a(-6.83+j*6.83,height,2.81),
  a(j*6.83,height,2.81),a(j*6.83,3.42,2.81),0xf9eee2,glazing,.75,.635,.03)
 l.box(0,height+.04,-.84,14.59,.32,7.61,t.dark)
 l.box(0,height+.29,-.86,14.8,.18,7.67,snow?0xe5f5ff:t.accent)
 if(id===0){
  for(const side of [-1,1]){
   const z=-.81+side*3.9
   d.quad(a(-7.45,height+.41,z),a(-5.4,height+2.34,-.81),a(5.4,height+2.34,-.81),a(7.45,height+.41,z),snow?0xeaf5ff:0xffe4c4,snow?15:8)
   d.tri(a(7.45*side,height+.41,-4.71),a(5.4*side,height+2.34,-.81),a(7.45*side,height+.41,3.09),snow?0xeaf5ff:t.wall,snow?15:8)
  }
  for(let j=0;j<15;j++){
   const x=j*.91-6.825
   l.box(x+.455,2.89,4.18,.905,.54,.061,j%2?t.accent:cream)
  }
  if(!snow)for(const s of [-1,1])l.flowers(s*5,3.81,3.21,3.17)
 }else if(id===1){
  for(let j=-1;j<=1;j++){
   l.box(4.51*j,height+.78,-1.1,3.16,1.19,3.3,0x455963)
   if(snow)l.box(4.51*j,height+1.42,-1.1,3.26,.17,3.43,0xf4faff)
   for(let k=-2;k<=2;k++)l.box(4.51*j,height+.77+k*.17,.57,2.66,.057,.16,coal)
  }
  for(const s of [-1,1]){
   l.drum(s*5.71,.16,3.38,.23,.23,height+1.02,t.accent)
   for(let j=0;j<3;j++)l.drum(s*5.71,1+j*2.63,3.38,.27,.27,.15,coal)
  }
 }else if(id===2){
  for(const side of [-1,1]){
   d.tri(a(side*6.91,height+.39,1.76),a(side*5.89,height+3.65,1.76),a(0,height+.39,1.76),cream)
   l.box(side*5.89,height+1.89,1.74,.13,3.7,.18,t.accent)
  }
 }else{
  for(let i=-2;i<=2;i++){
   const y=height+2.1-Math.abs(i)*.61
   l.box(1.34*i,y-.88,2.85,1.33,2.35,.45,t.dark)
   l.box(1.34*i,y-.66,3.13,.956,.092,.15,t.sun)
  }
  for(let i=-12;i<=12;i++)l.circle(i*.52,3.46,4.46,.089,t.sun,6)
 }
 l.box(0,3.26,3.61,13.94,.22,1.66,t.accent)
 if(snow)l.box(0,3.41,3.61,14.07,.13,1.75,0xeef7ff)
 l.sign(0,4.28,3.88,6.77,1.46,trade)
}
export function sampleBlock(root:T.Group,p:V,h:number,seed:number){
 const q=new Quarter()
 storefront(new Lot(q,p,h,(seed&3) as QuarterId,seed),1+Math.abs(Math.trunc(seed)%3))
 q.add(root)
}
