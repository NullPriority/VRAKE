import {Run} from '../../src/run'
import {neutral,type Actions} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {Tape,unpack} from '../../src/tape'
import {forward} from '../../src/modes/style'
import {direction,v} from '../../src/world/streets'
import {stage} from '../../src/world/endless'
import {mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {endlessPilot} from '../endless/pilot'

type Point=[s:number,x:number,velocity:number]
const path:Point[]=[
 [0,0,18],[30,4,21],[62,11,20],[90,17,16],[108,22,18],[144,48,22],[160,62,19],
 [172,68,18],[188,77,21],[214,93,22],[230,103,24],[255,113,26],[276,122,24],
 [298,138,28],[314,152,27],[328,166,23],[351,179,14],[367,171,15],[395,153,20],[415,152,20],
 [438,162,21],[463,165,24],[490,163,21],[510,155,16],[537,137,17],[552,126,15],[575,130,12]
]
function at(s:number){
 const i=path.findIndex(([d])=>d>=s)
 if(i<=0)return path[i<0?path.length-1:0]
 const [start,x,v0]=path[i-1],[end,x1,v1]=path[i],u=(s-start)/(end-start)
 return [s,x+u*(x1-x),v0+u*(v1-v0)] as Point
}
const clip=(n:number)=>Math.max(-1,Math.min(1,n))
const round=(x:number)=>Math.round(x*100)/100

async function drive(replay?:Actions[]){
 assert(stage(0).features!.some(f=>f.id==='spillway'))
 const options={drivetrain:'awd' as const,seed:42,theme:'city' as const}
 const run=await Run.start('fare',0,true,options),tape=new Tape('fare',0,true,options)
 const trace=[],air=[],walls=new Set<string>()
 const finish=endlessPilot(['stunt'],false)
 let inAir=0,due=0,demand=0,turn=0
 tape.append([],run.frame)
 try{
  while(run.frame.hud.tick<8800&&run.frame.hud.status==='driving'){
   const {car:c,hud:h}=run.frame,s=-c.p.z
   if(h.stage===1)break
   const a=neutral()
   if(!h.service){
    const target=at(s+Math.max(8,c.speed*.59))
    const e=direction(c.p,v(target[1],0,-target[0]))-direction(v(0,0,0),forward(c.q))
    const angle=Math.atan2(Math.sin(e),Math.cos(e))
    turn+=clip(15*(angle*3.1+c.omega.y*.17-turn))/15
    const want=Math.abs(angle)>.7?10:at(s)[2]
    demand+=clip((clip((want-c.speed)*.65)-demand)*15)/15
    a.steer=clip(turn)
    a.throttle=Math.max(0,demand)
    a.brake=Math.max(0,-demand)
    if(c.airborne){
     a.steer=0;a.pitch=clip(((c.airAim?.pitch??0)+1.5)*.022)
     a.roll=clip((c.airAim?.bank??0)*.018)
    }
   }
   const control=replay?replay[h.tick]:s>=552?finish(run.frame):decode(encode(a))
   const f=run.step(control)
   tape.append([control],f)
   const pos=()=>({tick:h.tick,station:round(s),x:round(c.p.x),y:round(c.p.y),speed:round(c.speed)})
   if(c.airborne)inAir++
   else if(inAir){if(inAir>=12)air.push({...pos(),airTicks:inAir});inAir=0}
   for(const i of c.impacts)if(i.direct&&i.speed>4)walls.add(i.id)
   if(s>=due){trace.push(pos());due+=15}
  }
  const record=tape.finish(run.frame,false)!
  return {record,report:{rules:record.rules,options,ticks:record.ticks,score:record.score,deliveries:run.frame.hud.deliveries,station:-run.frame.car.p.z,damage:run.frame.car.severity,air,hits:[...walls],trace}}
 }finally{run.dispose()}
}
const {report,record}=await drive()
console.log(JSON.stringify(report,null,1))
assert.equal(report.deliveries,1)
assert(report.air.some(j=>j.airTicks>120&&j.station>330&&j.station<360&&j.x>165))
assert(report.air.some(j=>j.airTicks>90&&j.station>480))
assert(!report.hits.some(id=>id.startsWith('spillway/')))
const check=await drive(unpack(record))
assert.deepEqual(check.report,report)
const dir='docs/work/evidence/berms15'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/spillway.json',JSON.stringify(report,null,2))
writeFileSync(dir+'/spillway.vrake',JSON.stringify(record))
