import {createHash} from 'node:crypto'
import {createPhysics} from '../../src/sim'
import {neutral,type Track} from '../../src/contracts'
import {vec,identity} from '../../src/sim/math'
export const flat=(mode:Track['mode']='fare'):Track=>({mode,endless:mode==='fare',solids:[{id:'floor',kind:'road',p:vec(0,-.5,-120),q:identity,size:vec(320,1,400)}],spawn:{p:vec(0,.04,0),q:identity}})
export async function baseline(track:Track){
 const sim=await createPhysics(track)
 const h=createHash('sha256')
 try{
  for(let i=0;i<660;i++){
   const c=sim.step({...neutral(),throttle:i>=96&&i<485?1:0,brake:i>520?1:0,steer:i>360&&i<489?.33:0,handbrake:i>=415&&i<452},[])
   if(i%30===29)h.update(JSON.stringify(c))
  }
  return h.update(sim.snapshot!()).digest('hex')
 }finally{sim.dispose()}
}
