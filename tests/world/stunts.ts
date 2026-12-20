import {neutral,HZ,type Car} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {createPhysics} from '../../src/sim'
import {createTrack} from '../../src/world'
import {Fare} from '../../src/modes/fare'
import {forward} from '../../src/modes/style'
import {serviceTicks} from '../../src/modes/service'

function clip(d:number){return Math.max(-1,Math.min(1,d))}
export function stuntPilot(roll=188,kick=30,speed=26,pitch=30){
  let flight=0,landed=false
  return (c:Car,i:number)=>{
    const a=neutral(), z=-c.p.z
    if(i>60+serviceTicks){
      a.throttle=Math.max(0,clip((speed-c.speed)*.65))
      if(kick&&z>=kick&&c.tools.kick&&!landed)a.kick=true
      const f=forward(c.q)
      const target=landed&&z>106?-5:-7.25
      const next=Math.max(7,.55*c.speed)
      a.steer=clip(Math.atan((target-c.p.x)/next)*2.5-Math.atan2(f.x,-f.z)*2.5+c.omega.y*.14)
      if(c.airborne&&z>54){
        a.steer=0
        if(!landed){
          a.roll=flight<=roll?1:0
          a.trim=flight===1
          if(flight<pitch)a.pitch=-1
          flight++
        }
      }
      if(!c.airborne&&flight)landed=true
      if(landed&&c.tools.clamp&&z<108)a.clamp=true
      if((landed||z>110)&&c.speed*c.speed/20>124-z){a.throttle=0;a.brake=1}
      if(z>113&&c.speed<1){a.throttle=0;a.handbrake=true;a.brake=0}
    }
    return decode(encode(a))
  }
}

export async function launch(roll=188,kick=30,speed=26,pitch=30,verbose=false){
  const t=createTrack('fare')
  const sim=await createPhysics(t), rules=new Fare(t)
  const drive=stuntPilot(roll,kick,speed,pitch)
  let flight=0,landing=0,rollAngle=0,minUp=1,maxImpact=0
  let c=sim.read(),h=rules.initial()
  const takeoff:Partial<Car>={}
  for(let i=0;i<1700+serviceTicks;i++){
    const a=drive(c,i)
    const pre=rules.before(c,a,sim.traffic?.())
    c=sim.step('hold' in pre&&pre.hold?{...neutral(),handbrake:true}:a,rules.traffic(i+1))
    const result=rules.advance(c,a)
    h=result.hud
    if(result.refill)sim.refill()
    if(c.airborne&&c.p.z< -54&&!landing){
      if(!flight)Object.assign(takeoff,{p:c.p,v:c.v,q:c.q})
      flight++
      const q=c.q,f=forward(q)
      minUp=Math.min(minUp,1-2*(q.x*q.x+q.z*q.z))
      rollAngle+=((c.omega.x*f.x+c.omega.y*f.y+c.omega.z*f.z)*180)/(Math.PI*HZ)
    }
    if(!landing&&!c.airborne&&flight)landing=i
    if(landing&&i<=landing+20)maxImpact=Math.max(maxImpact,...c.impacts.map(j=>j.speed))
    if(verbose&&(i%25===0||c.impacts.length||landing&&i-landing<12))console.log(i,c.p.x.toFixed(2),c.p.y.toFixed(2),c.p.z.toFixed(1),c.speed.toFixed(1),flight,rollAngle.toFixed(0),forward(c.q).y.toFixed(2),c.wheels.filter(w=>w.contact).length,h.message,c.impacts.map(k=>[k.id,k.speed]))
    if(h.status!=='driving'||h.score)break
  }
  sim.dispose()
  return {roll,kick,speed,pitch,flight,rollAngle:Math.round(rollAngle),minUp:Number(minUp.toFixed(3)),maxImpact,
    takeoff,landing,ledger:rules.ledger,damage:c.severity,score:h.score,elapsed:h.tick/HZ}
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('stunts.ts')){
  for(const kick of (process.env.KICKS??'30').split(',').map(Number))
  for(const speed of (process.env.SPEEDS??'26').split(',').map(Number))
  for(const pitch of (process.env.PITCHES??'30').split(',').map(Number)){
    console.log(JSON.stringify(await launch(Number(process.env.ROLL??188),kick,speed,pitch,!process.env.QUIET)))
  }
}
