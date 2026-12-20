import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
import {Run} from '../../src/run'
import {Tape} from '../../src/tape'
import {neutral} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {forward} from '../../src/modes/style'
import {direction,v} from '../../src/world/streets'

const tests=[
 {name:'garden-spine',path:[[0,0],[30,-4],[65,-15],[90,-20],[112,-28],[140,-54],[151,-64],[166,-72],[192,-77],[221,-81]]},
 {name:'camber-drive',path:[[0,0],[30,4],[64,12],[90,17],[110,24],[144,55],[162,71],[176,78],[198,87],[228,95]]}
]
const clamp=(x:number)=>Math.min(1,Math.max(-1,x))
const report=[]
for(const {name,path} of tests){
 const options={drivetrain:'awd' as const,seed:42,theme:'city' as const}
 const run=await Run.start('fare',0,true,options)
 const tape=new Tape('fare',0,true,options)
 tape.append([],run.frame)
 let x=0,start=0,air=0
 const trace=[]
 try{
  while(run.frame.hud.tick<3500){
   const {car:c,hud:h}=run.frame,s=-c.p.z
   if(s>=205)break
   const a=neutral()
   if(!h.service){
    const to=s+Math.max(7,c.speed*.48)
    const i=Math.max(1,path.findIndex(([d])=>d>to))
    const [p,b]=path[i-1],[n,y]=path[i]
    const target=v(b+(to-p)*(y-b)/(n-p),0,-to)
    const error=direction(c.p,target)-direction(v(0,0,0),forward(c.q))
    x+=clamp(14*(error*3.35+c.omega.y*.17-x))/14
    a.steer=c.airborne?0:clamp(x)
    const requested=s<112?18:s<181?28:18
    a.throttle=Math.max(0,clamp(requested-c.speed))
    a.brake=Math.max(0,clamp(c.speed-requested))
   }
   const input=decode(encode(a))
   tape.append([input],run.step(input))
   if(s>133&&s<200){
    if(c.airborne&&!start)start=h.tick
    if(start&&c.airborne)air=Math.max(air,h.tick-start+1)
    if(!c.airborne)start=0
    if(h.tick%30===0)trace.push([h.tick,s,c.p.x,c.speed,c.airborne])
   }
  }
  report.push({name,air,damage:run.frame.car.severity,trace})
  writeFileSync('docs/work/evidence/berms15/'+name+'.vrake',JSON.stringify(tape.finish(run.frame,false)))
 }finally{run.dispose()}
}
console.log(report.map(({name,air,damage})=>({name,air,damage})))
writeFileSync('docs/work/evidence/berms15/curb-drive.json',JSON.stringify(report,null,2))
assert(report.every(r=>r.air>=12))
