/** Follow the ordinary route until the exit of Corkscrew. Try one
 * driver-controlled power slide. The measured interval uses no brakes. */
import {Run} from '../src/run'
import {Tape,unpack,type Recording} from '../src/tape'
import {neutral,type Actions} from '../src/contracts'
import {decode,encode} from '../src/codec'
import {endlessPilot} from '../tests/endless/pilot'
import type {Endless} from '../src/modes/endless'
import {writeFileSync,mkdirSync} from 'node:fs'
const out=process.env.OUT??'scratch/r21/corner'
mkdirSync(out,{recursive:true})
const options={drivetrain:'rwd',seed:42,plateau:true,theme:'city',driver:8} as const
async function drive(start:number,duration:number,amount:number,gas:number,inputs?:Actions[]){
 const run=await Run.start('fare',0,true,options),tape=new Tape('fare',0,true,options)
 const pilot=endlessPilot(['stunt'],false)
 let peak=0,chain=0,boost=0,perfect=false,wear=0,entry=0,end=0
 const log=[]
 try{
  tape.append([],run.frame)
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<10000){
   const f=run.frame,t=f.hud.tick,age=t-start,c=f.car
   const a=pilot(f)
   if(age===0)entry=c.speed
   if(age>=0&&age<duration)Object.assign(a,{steer:amount,throttle:1,brake:0})
   else if(age>=duration&&age<duration+105){
    const slip=c.drift?.slip??0
    a.throttle=gas;a.brake=0
    a.steer=Math.max(-.86,Math.min(.4,.29-slip*.029+c.omega.y*.14))
   }
   if(age>=duration+105&&age<=duration+155){
    a.throttle=Math.max(.58,a.throttle);a.brake=0
   }
   const input=inputs?inputs[t]:decode(encode(a))
   if(!input)break
   const s=run.step(input)
   tape.append([input],s)
   if(age>=0&&age<=360){
    const d=s.car.drift!
    peak=Math.max(peak,Math.abs(d.slip));chain=Math.max(chain,d.chain)
    if(d.boost&&!boost){boost=t+1;perfect=!!d.perfect}
    if(age%10===0)log.push([t,s.car.speed,d.slip,input.steer,input.throttle,input.brake,input.handbrake,s.car.severity])
    if(age===duration+105)end=s.car.speed
    wear=Math.max(wear,s.car.severity)
   }
   if((t>start+360&&(!boost||wear>.01)&&!inputs)||s.hud.deliveries)break
  }
  const h=run.frame.hud
  const r={start,duration,amount,gas,entry,end,peak,chain,boost,perfect,wear,damage:run.frame.car.severity,ticks:h.tick,delivered:h.deliveries,score:h.score}
  console.log(JSON.stringify(r))
  const rec=tape.finish(run.frame,false)!
  if(!inputs){
   const key=out+'/'+[start,duration,amount,gas].join('_')
   writeFileSync(key+'.json',JSON.stringify({r,log,ledger:(run.rules as Endless).ledger},null,1))
   if(h.deliveries)writeFileSync(key+'.vrake',JSON.stringify({...rec,poses:[]}))
  }
  return rec
 }finally{run.dispose()}
}
for(const s of process.argv.slice(2)){
 const [start,duration,amount,gas]=s.split('_').map(Number)
 const r=await drive(start,duration,amount,gas)
 if(process.env.VERIFY&&r.score)await drive(start,duration,amount,gas,unpack(r))
}
