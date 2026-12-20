import {neutral} from '../../src/contracts'
import {createYard} from '../../src/yard'
import {createPhysics} from '../../src/sim'
import {vec,invert,rotate} from '../../src/sim/math'

// A lip only the right tires can reach. The car gets its rotation
// from a real support moving up the bank, without an angular impulse.
export async function launch(rise:number,stick=0,ticks=36){
 const track=createYard()
 track.mode='fare';track.endless=true
 if(rise){
  const a=Math.atan(.28+rise/6)
  track.solids.push({kind:'road',id:'right shoulder',size:vec(1.45,.34,6/Math.cos(a)),
   p:vec(.96,2.4+.84+rise/2-.17*Math.cos(a),-99-.17*Math.sin(a)),q:{x:Math.sin(a/2),w:Math.cos(a/2),y:0,z:0}})
 }
 const s=await createPhysics(track)
 const rolls:number[]=[]
 let launchPitch=0
 try{
  for(let i=0;i<950;i++){
   const c=s.step({...neutral(),throttle:1,roll:rolls.length&&rolls.length<=ticks?stick:0},[])
   if(c.airborne){
    const omega=rotate(invert(c.q),c.omega)
    if(!rolls.length)launchPitch=omega.x
    rolls.push(omega.z)
   }else if(rolls.length>6)break
   if(rolls.length===85)break
  }
 }finally{s.dispose()}
 return {rise,stick,ticks,launchPitch,rollRate:rolls[0],quarter:rolls[30],half:rolls[60],end:rolls.at(-1),angle:rolls.reduce((a,b)=>a+b,0)*1.5/Math.PI}
}
