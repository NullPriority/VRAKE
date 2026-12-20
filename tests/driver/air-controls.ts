/** Compare airborne control timing with the same approach and pitch. All
 * cases start in a fresh world, with identical inputs through takeoff. */
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pilot} from '../world/drive'
import {HZ} from '../../src/contracts'
import {encode,decode} from '../../src/codec'
import {Run} from '../../src/run'
import {forward} from '../../src/modes/style'
import {location,type Streets} from '../../src/world/streets'
import {profile} from '../../src/sim'

const round=(x:number)=>+x.toFixed(3)
async function attempt(hold:number,trim:boolean){
  const run=await Run.start('descent'),t=run.track as Streets
  let start=0,deg=0,minUp=1
  try{
    while(run.frame.hud.status==='driving'&&run.frame.hud.tick<60*HZ){
      const {hud,car}=run.frame
      const a=pilot(t,car,hud.tick)
      if(start){
        a.roll=hud.tick-start<hold?1:0
        a.trim=trim&&hud.tick===start
      }
      const after=run.step(decode(encode(a)))
      const f=after.car,{q,omega:w}=f
      if(!start&&f.airborne&&location(t,f.p).s>756)start=after.hud.tick
      if(!start)continue
      const up=1-2*(q.x*q.x+q.z*q.z)
      if(!f.airborne){
        return {holdTicks:hold,trim,departureTick:start,landingTick:after.hud.tick,rollDegrees:round(deg),
          minUp:round(minUp),landingUp:round(up),support:f.wheels.filter(x=>x.contact).length,landingMph:round(f.speed/.44704)}
      }
      const d=forward(q)
      deg+=(d.x*w.x+d.y*w.y+d.z*w.z)*180/(Math.PI*HZ)
      minUp=Math.min(minUp,up)
    }
    throw Error('Missing ramp flight')
  }finally{run.dispose()}
}
const attempts:Awaited<ReturnType<typeof attempt>>[]=[]
for(const [ticks,trim] of [[0,false],[165,true],[189,false],[189,true]] as const)attempts.push(await attempt(ticks,trim))
assert(attempts.every(r=>r.departureTick===attempts[0].departureTick))
assert(Math.abs(attempts[0].rollDegrees)<5)
assert(attempts[1].rollDegrees<350&&attempts[2].rollDegrees<350)
assert(attempts[3].rollDegrees>=360&&attempts[3].rollDegrees<363&&attempts[3].landingUp>.95)
const dir='docs/work/evidence/driver'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/r07-air.json',JSON.stringify({hz:HZ,profile:profile.id,attempts},null,2)+'\n')
console.table(attempts)
