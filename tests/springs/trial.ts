import type {Tune} from '../../src/garage/build'
import {neutral,type Track,HZ} from '../../src/contracts'
import {createPhysics} from '../../src/sim'
import {flat} from './baseline'
import {rotate,vec} from '../../src/sim/math'
const n=(v:number)=>+v.toFixed(5)
export async function drive(tune:Tune,mode:Track['mode']='fare'){
 const track=Object.assign(flat(mode),{tune})
 const s=await createPhysics(track)
 let height=0,lean=0,speed=0,spin=0,scuff=0,contacts=0,minHeight=9,minLoad=1e5
 try{
 for(let t=0;t<5*HZ;t++){
  const c=s.step({...neutral(),throttle:t>=132&&t<423?1:0,steer:t>=410&&t<521?.52:0},[])
  if(t===128){
   height=c.p.y
   for(const wheel of c.wheels){
    const wheelY=rotate(c.q,wheel.center).y+height
    scuff=Math.max(scuff,Math.abs(wheelY-(.375+.02*tune.tires)))
    if(wheel.contact)contacts++
   }
  }
  for(const wheel of c.wheels)minLoad=Math.min(minLoad,wheel.load)
  if(t===310){speed=c.speed;spin=c.wheels[0].spin}
  if(t>410){
   const up=rotate(c.q,vec(0,1))
   lean=Math.max(lean,Math.acos(Math.min(1,up.y))*180/Math.PI)
   minHeight=Math.min(minHeight,c.p.y)
  }
  if(c.wreck||c.hull||c.roof)throw Error('Unexpected chassis contact '+JSON.stringify(tune)+' at '+t)
 }
 return {mode,...tune,ride:n(height),speed:n(speed),lean:n(lean),spin:n(spin),scuff:n(scuff),contacts,minHeight:n(minHeight),minLoad:n(minLoad)}
 }finally{s.dispose()}
}
export async function matrix(){
 const out=[]
 for(const height of [-1,0,1])for(const tires of [-1,0,1])for(const roll of [-1,0,1])out.push(await drive({height,tires,roll}))
 for(const mode of ['yard','descent'] as const)for(const step of [-1,0,1])out.push(await drive({height:step,tires:step,roll:step},mode))
 return out
}
