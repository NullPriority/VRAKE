// node --import tsx tests/momentum19/city.ts yellow19 42 2690 45
import {Tape} from '../../src/tape'
import {Run} from '../../src/run'
import {endlessPilot} from '../endless/pilot'
import {decode,encode} from '../../src/codec'
import {writeFileSync,mkdirSync} from 'node:fs'
import {forward} from '../../src/modes/style'
const params=process.argv.slice(2)
const tag=params[0]??'baseline'
const seed=Number(params[1]??42),start=Number(params[2]??0),hold=Number(params[3]??0)
const pilot=endlessPilot(['stunt'],false)
const options={theme:'city',driver:8,seed,drivetrain:'awd',plateau:true} as const
const run=await Run.start('fare',0,true,options),tape=new Tape('fare',0,true,options)
try{
 const log=[],events=[]
 let t=0
 while(run.frame.hud.status==='driving'&&run.frame.hud.tick<10500&&!run.frame.hud.deliveries){
  if(process.env.SHORT&&t>=3200)break
  const a=pilot(run.frame)
  if(run.frame.hud.passenger)t++
  if(hold&&t>=start&&t<start+hold){
   a.handbrake=true;a.throttle=.3;a.brake=0;a.steer=1
  }
  if(process.env.CASH&&t===2841)a.kick=true
  const input=decode(encode(a))
  const {car:c,hud:h}=run.step(input)
  tape.append([input],run.frame)
  const v=forward(c.q)
  const info={t,tick:h.tick,x:c.p.x,z:c.p.z,y:c.p.y,speed:c.speed,yaw:Math.atan2(v.x,-v.z)*180/Math.PI,steer:input.steer,gas:input.throttle,brake:input.brake,boost:input.kick,drift:c.drift,charge:c.boostCharge,damage:c.severity}
  if(t&&(t%20===0||t>=2650&&t<3080))log.push(info)
  if(c.drift?.boost===1||c.landing?.tick===h.tick||c.impacts.some(i=>i.speed>5))events.push({...info,landing:c.landing,impact:c.impacts.map(j=>j.id)})
 }
 const out={seed,tag,start,hold,log,events,deliveries:run.frame.hud.deliveries,tick:run.frame.hud.tick,damage:run.frame.car.severity}
 const folder='scratch/momentum19';mkdirSync(folder,{recursive:true})
 if(out.deliveries)writeFileSync(folder+'/'+tag+'.vrake',JSON.stringify(tape.finish(run.frame,false)))
 writeFileSync(folder+'/'+tag+'.json',JSON.stringify(out,null,1))
 console.log(tag,out.deliveries,out.tick,out.damage,events.length)
}finally{run.dispose()}
