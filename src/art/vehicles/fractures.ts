import type {Mesh,Object3D} from 'three/webgpu'
import {canopy,eaveX} from './cabin/shell'
import {lerp,tau,type Add,type P,type Part,type UV} from './forge'

/** Authored safety-glass break patterns. All bands use the exact surface
 * of the original glass, displaced outwards by a few millimetres. */
function web(part:Part,at:(x:number,y:number)=>P,origin:UV,radius:number,seed:number){
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 const count=17
 const spokes=Array.from({length:count},(_,i)=>(i+.67*random())*tau/count)
 const line=([x,y]:UV,[a,b]:UV,width:number)=>{
  const d=Math.hypot(a-x,b-y)
  if(d<.001)return
  const px=width*(b-y)/d,py=width*(x-a)/d
  const midX=(x+a)*.5+px*(random()-.5)*7,midY=(y+b)*.5+py*(random()-.5)*7
  part.grid(random()<.72?'crystal':'steel',2,1,(u,v)=>{
   const t=(v-.5)*(1-.51*u)
   return at((u===.5?midX:lerp(x,a,u))+px*t,(u===.5?midY:lerp(y,b,u))+py*t)
  })
 }
 let prev=spokes.map(()=>origin)
 const bands=[.058,.153,.283,.46,.682,.89,1.24,1.66,2.23]
 for(const [j,extent] of bands.entries()){
  const ring=spokes.map((a):UV=>{
   const r=radius*extent*(.86+.26*random())
   return [origin[0]+r*Math.cos(a),origin[1]+r*Math.sin(a)]
  })
  for(let i=0;i<count;i++){
   const stop=ring[i],neighbor=ring[(i+1)%count]
   const w=.00155+.002*random()+.0023/(1+j)
   if(j<5||i%3)line(prev[i],stop,w)
   if(j<2||random()<.75-.092*j)line(stop,neighbor,.81*w)
   if(j>1&&random()<.31)line(stop,[stop[0]+.077*(.5-random()),stop[1]+.084*(.5-random())],.64*w)
   if(j<2&&i%2===0){
    part.face('crystal',[at(...prev[i]),at(...stop),at(...neighbor)])
   }
  }
  prev=ring
 }
}

function shield(part:Part,front:boolean){
 const at=(x:number,y:number):P=>{
  const t=Math.max(.096,Math.min(.893,y/.79))
  const p=canopy(front?t:3-t,Math.max(-.789,Math.min(.789,x/.66)))
  p[1]+=.002
  p[2]+=front?-.003:.003
  return p
 }
 web(part,at,front?[-.269,.409]:[.201,.506],.258,front?86:153)
 web(part,at,front?[.337,.222]:[-.37,.336],.136,front?316:117)
}

export function fractures(add:Add){
 const nodes:{id:string;damage:(state:number[])=>number}[]=[]
 function addCrack(id:string,damage:(state:number[])=>number){
  nodes.push({id,damage})
  return add(id,[0,0,0],'trim')
 }
 shield(addCrack('fractures_windshield',s=>Math.max(s[13],s[12]*.79)),true)
 shield(addCrack('fractures_rear_window',s=>Math.max(s[7]*.69,s[12]*.78)),false)
 for(let i=0;i<4;i++){
  const front=i<2,k=i%2?1:-1
  const id='fractures_door_'+(front?'front_':'rear_')+(k<0?'left':'right')
  const pane=addCrack(id,s=>Math.max(s[8+i]-.14,s[12]*.67-.15))
  web(pane,(z,y)=>{
   const a=Math.max(front?-.58:.285,Math.min(front?.096:.745,z))
   const b=Math.max(1.028,Math.min(1.29,1.48+.625*a,y))
   return [k*(eaveX(a,b)-.008),b,a]
  },[front?-.22:.559,1.159+.027*k],.152,311+i)
 }
 return (parts:Record<string,Object3D>)=>{
  const panes=nodes.map(({id,damage})=>({pane:parts[id] as Mesh,damage}))
  return (state:number[])=>{
   for(const {pane,damage} of panes){
    const scale=damage(state)
    pane.visible=scale>.08
    const segments=pane.geometry.index!.count/3
    pane.geometry.setDrawRange(0,3*Math.floor(segments*Math.max(0,Math.min(1,scale*1.22))))
   }
  }
 }
}
