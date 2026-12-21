import {createYard} from '../src/yard'
import {createPhysics} from '../src/sim'
import {neutral} from '../src/contracts'
import {decode,encode} from '../src/codec'

import {slide} from './power21'
export async function measure(dir=1){
 const out=[]
 for(const [gas,hand,duration,catchGas] of [[.45,0,82,.45],[.72,0,82,.45],[1,0,82,.45],[1,0,82,1],[1,20,82,.45],[1,0,96,.45],[1,0,110,.45],[1,22,108,.45],[.8,0,100,.45]]){
  const r=await slide(gas,hand,dir,'rwd',.88,duration,'fare',catchGas,106)
  const {peak,chain,heading,exit,boost}=r
  out.push({gas,hand,duration,catchGas,peak,chain,heading,exit,boost,final:Math.abs(r.final??0)})
 }
 return out
}
/** Flat test pad with no traffic, wall rebounds, navigation or nitro. */
export async function hairpin(dir:number,gas=.45,hold=22){
 const track=createYard()
 track.mode='fare';track.endless=track.plateau=true;track.drivetrain='rwd'
 track.solids=track.solids.filter(s=>s.id==='testbed')
 track.solids[0].size.x=200
 const sim=await createPhysics(track)
 try{
  let c=sim.read(),turn=0,peak=0,lowest=100,chain=0,boost=false
  for(let i=0;i<500&&c.speed<16;i++)c=sim.step({...neutral(),throttle:1},[])
  const start=c.p
  for(let i=0;i<570;i++){
   const slip=dir*(c.drift?.slip??0),yaw=-dir*c.omega.y
   const exit=turn>169
   const steer=dir*(exit?Math.max(-1,Math.min(1,-slip*.024-yaw*.18)):1)
   const throttle=exit?.45:i<60?1:gas
   c=sim.step(decode(encode({...neutral(),steer,throttle,handbrake:i<hold})),[])
   turn-=dir*c.omega.y*180/Math.PI/120
   peak=Math.max(peak,Math.abs(slip));lowest=Math.min(lowest,c.speed)
   chain=Math.max(chain,c.drift?.chain??0);boost ||= !!c.drift?.boost
   if(exit&&Math.abs(slip)<3&&Math.abs(yaw)<.2)break
  }
  const {x,y,z,w}=c.q
  const heading=180-Math.abs(Math.atan2(2*(x*z+y*w),2*(x*x+y*y)-1))*180/Math.PI
  return {heading,dir,gas,hold,turn,peak,lowest,chain,boost,speed:c.speed,final:c.drift?.slip,x:c.p.x-start.x}
 }finally{sim.dispose()}
}

if(process.argv[1]?.endsWith('grip23.ts')){
 console.table((await measure()).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))))
 for(const dir of [-1,1])console.log(await hairpin(dir))
}
