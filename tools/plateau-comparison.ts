/** A matched route trial. Only advisory waypoints and the driver's speed
 * planning change. Both passes go through the ordinary 120 Hz input codec. */
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {HZ,type Actions} from '../src/contracts'
import {encode,decode} from '../src/codec'
import {Run} from '../src/run'
import {Tape,unpack,ruleId} from '../src/tape'
import {stage} from '../src/world/endless'
import {roads} from '../src/plateau/streets'
import type {Endless} from '../src/modes/endless'
import {endlessPilot} from '../tests/endless/pilot'

const dir=process.argv[2]??'scratch/r16tapes/comparison'
const seed=42,options={seed,plateau:true,theme:'city',drivetrain:'awd',driver:2} as const
const district=stage(0,0,'city',seed)
const yellow=district.routes.find(r=>r.risk==='stunt')!
const blue=district.routes.find(r=>r.risk==='safe')!
const gap=roads(district).find(r=>r.type==='cut'&&r.kind==='jump')!
const smooth=(f:number)=>{const t=Math.min(1,Math.max(0,f));return t*t*(3-2*t)}
const first=gap.guide[0].z,last=gap.guide.at(-1)!.z
const crest=blue.via.find(p=>p.z===last)!
const shift=gap.guide.at(-1)!.x-crest.x
const inside=[...blue.via.filter(p=>p.z>first).map(p=>({...p,x:p.x+shift*smooth((first+53-p.z)/53)})),
 ...gap.guide,...blue.via.filter(p=>p.z<last).map(p=>({...p,x:p.x+shift*(1-smooth((last-p.z)/50))}))]
const outside=blue.via.map(p=>p.z>last+9||p.z<last-51?p:{...p,x:crest.x+shift*.5*(last+10-p.z)/61})
const runs={
 'yellow-cautious':{route:yellow,via:yellow.via,corner:6,brake:5},
 'yellow-quick':{route:yellow,via:yellow.via,corner:9.55,brake:7.65},
 'blue-outside':{route:blue,via:outside,corner:9.5,brake:7.7},
 'blue-gap':{route:blue,via:inside,corner:9.5,brake:7.7},
 'blue-hesitation':{route:blue,via:inside,corner:9.5,brake:7.7},
}
type Trial=keyof typeof runs
const round=(v:number)=>Math.round(v*1000)/1000
async function drive(name:Trial,inputs?:Actions[]){
 const {route,via,corner,brake}=runs[name]
 const pace={max:33,corner,brake,look:.68,alley:21,stop:7,center:0}
 const pilot=endlessPilot([route.risk],false,pace)
 const game=await Run.start('fare',0,true,options),tape=new Tape('fare',0,true,options)
 const directions=[{...route,via}]
 const trace=[]
 let peak=0,damage=0,metres=0,airTicks=0,launchMps=0,tip=0
 try{
  while(game.frame.hud.status==='driving'&&!game.frame.hud.deliveries&&game.frame.hud.tick<11500){
   const prev=game.frame,p=prev.car.p
   const a=inputs?inputs[prev.hud.tick]:pilot({...prev,hud:{...prev.hud,routes:directions}})
   assert(a&&!a.kick&&!a.recover)
   if(!inputs&&name==='blue-hesitation'&&-p.z>216&&-p.z<378){
    // Lift before the lip, hold 11 m/s on the approach, resume at the
    // receiver. There is no artificial wait or server-imposed speed cap.
    const delta=11-prev.car.speed
    a.throttle=Math.min(a.throttle,Math.max(0,delta))
    a.brake=Math.max(a.brake,Math.min(1,Math.max(0,-delta)))
   }
   const action=decode(encode(a))
   const f=game.step(action),{car:c,hud:h}=f
   tape.append([action],f)
   if(h.passenger)tip=h.bonus??0
   if(c.airborne)airTicks++
   if(c.airborne&&!prev.car.airborne&&Math.abs(c.p.z-gap.launch!.z)<5)launchMps=c.speed
   peak=Math.max(peak,c.speed);damage=Math.max(damage,c.severity)
   metres+=Math.hypot(c.p.x-p.x,c.p.z-p.z)
   if(h.tick%HZ===0||c.airborne!==prev.car.airborne||c.landing?.tick===h.tick||h.deliveries){
    trace.push({tick:h.tick,x:round(c.p.x),y:round(c.p.y),z:round(c.p.z),mph:round(c.speed/.44704),
      gas:round(action.throttle),brake:round(action.brake),steer:round(action.steer),air:c.airborne})
   }
  }
  const ledger=(game.rules as Endless).ledger
  const pickup=ledger.find(e=>e.event==='pickup')!.tick+1
  const h=game.frame.hud
  assert.equal(h.deliveries,1)
  assert.equal(ledger.find(e=>e.event==='route')?.source,route.risk)
  assert(!ledger.some(e=>e.event==='switch'||e.event==='road recovery'))
  assert(ledger.some(e=>e.event==='precision stop'))
  assert.equal(damage,0)
  if(name==='blue-gap')assert(ledger.some(e=>e.event==='Gullwing Gap'))
  const row={name,route:route.name,deliveryTick:h.tick,driveSeconds:round((h.tick-pickup)/HZ),
   score:h.score,tip,damage,incidents:h.mistakes,peakMph:round(peak/.44704),launchMph:round(launchMps/.44704),
   nearMisses:ledger.filter(e=>e.event==='Near miss').length,metres:round(metres),airTicks}
  return {row,pace,tape:tape.finish(game.frame,false)!,ledger,trace}
 }finally{game.dispose()}
}
mkdirSync(dir,{recursive:true})
const names=(Object.keys(runs) as Trial[]).filter(k=>!process.env.LINE||k===process.env.LINE)
const rows=[]
for(const name of names){
 const result=await drive(name)
 const {row,tape,pace,ledger,trace}=result
 console.log(row)
 const again=await drive(name,unpack(tape))
 assert.deepEqual(again,result)
 writeFileSync(dir+'/'+name+'.vrake',JSON.stringify(tape))
 writeFileSync(dir+'/'+name+'.json',JSON.stringify({ruleId,options,row,pace,ledger,trace},null,2))
 rows.push(row)
}
if(names.length===5){
 const [slow,quick,detour,clean,late]=rows
 const seconds={yellow:round((slow.deliveryTick-quick.deliveryTick)/HZ),
  blueTakingGap:round((detour.deliveryTick-clean.deliveryTick)/HZ),
  blueTakingGapCautiously:round((detour.deliveryTick-late.deliveryTick)/HZ),
  blueSamePath:round((late.deliveryTick-clean.deliveryTick)/HZ)}
 console.table(rows)
 console.log(seconds)
 writeFileSync(dir+'/summary.json',JSON.stringify({ruleId,options,goal:district.drop,rows,seconds},null,2))
}
