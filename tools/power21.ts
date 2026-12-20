import {createPhysics} from '../src/sim'
import {createYard} from '../src/yard'
import {neutral,type Actions} from '../src/contracts'
import {encode,decode} from '../src/codec'
import {writeFileSync} from 'node:fs'
export async function slide(pedal:number,hand=0,dir=1,drive:'awd'|'rwd'='rwd',steer=.88,duration=90,mode:'fare'|'descent'='fare',catchPedal=.32,easeTicks=52){
 const track=createYard();track.mode=mode;track.endless=mode==='fare';track.plateau=track.endless;track.drivetrain=drive
 track.solids=track.solids.filter(s=>s.id==='testbed')
 track.solids[0].size.x=350
 const sim=await createPhysics(track)
 try{
  let c=sim.read(),heading=0,peak=0,chain=0,entry=0,exit=0,boost=false
  const samples:number[][]=[]
  const step=(a:Partial<Actions>)=>{c=sim.step(decode(encode({...neutral(),...a})),[]);heading-=c.omega.y*180/Math.PI/120}
  for(let t=0;c.speed<17&&t<540;t++)step({throttle:1})
  entry=c.speed
  for(let t=0;t<duration+200;t++){
   const slip=dir*(c.drift?.slip??0),yaw=-dir*c.omega.y
   if(t<duration)step({steer:dir*steer,handbrake:t<hand,throttle:pedal})
   else step({steer:dir*Math.max(-1,Math.min(1,-slip*.024-yaw*.18)),throttle:t<duration+easeTicks?catchPedal:.76})
   if(t===duration-1)exit=c.speed
   if(t%10===9)samples.push([t+1,slip,yaw,dir*heading,c.speed,c.wheels[2].lateralSlip??0].map(x=>+x.toFixed(3)))
   peak=Math.max(peak,Math.abs(slip));chain=Math.max(chain,c.drift?.chain??0);boost ||= !!c.drift?.boost
  }
  return {drive,mode,pedal,hand,dir,steer,duration,entry,exit,peak,chain,heading:dir*heading,final:c.drift?.slip,boost,samples}
 }finally{sim.dispose()}
}
if(process.argv[1]?.endsWith('power21.ts')){
 const out=[]
 for(const level of [.15,.4,.6,.78,1]){
  for(const hand of [0,22]){
   const r=await slide(level,hand)
   out.push(r)
   console.log(level,hand,r.samples.filter(a=>a[0]%30===0).slice(0,5).map(x=>x[1]).join('/'),Math.round(r.peak),r.chain,r.heading.toFixed(0),r.exit.toFixed(1),r.boost)
  }
 }
 writeFileSync(process.argv[2],JSON.stringify(out,null,1))
}
