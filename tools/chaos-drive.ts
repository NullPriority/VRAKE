import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {Run} from '../src/run'
import {Tape,unpack,type Recording} from '../src/tape'
import {encode,decode} from '../src/codec'
import {neutral,HZ,type Snapshot,type SetupOptions} from '../src/contracts'
import {forward} from '../src/modes/style'
import {streetProps} from '../src/chaos/layout'
import {endlessPilot} from '../tests/endless/pilot'

const clamp=(x:number)=>Math.max(-1,Math.min(1,x))
// A hand-driven line specified as [metres downhill, metres right].
// Aim just inside the Yellow sidewalk, then merge into the through lane.
const points=[[0,0],[15,3],[30,9],[42,12],[48,14],[54,17],[60,21],[66,24.4],[72,25.65],[78,27.4],[84,28],[90,28.5],[96,29.3],[102,30.7],[108,33.8],[114,38.25],[120,42.1],[126,46],[132,49],[144,51],[156,55],[168,62]]
function line(s:number){
 const i=points.findIndex(([z])=>z>s)
 if(i<1)return points.at(-1)![1]
 const [a,x]=points[i-1],[b,y]=points[i]
 return x+(y-x)*(s-a)/(b-a)
}
function driver(){
 const pilot=endlessPilot(['stunt'],false)
 return (frame:Snapshot)=>{
  const {car:c,hud:h}=frame,s=-c.p.z
  const a=pilot(frame)
  if(!h.passenger||h.service||s>142)return a
  const look=7
  const v=forward(c.q)
  const error=Math.atan2(line(s+look)-c.p.x,look)-Math.atan2(v.x,-v.z)
  a.steer=clamp(error*3.4+c.omega.y*.21)
  const speed=s<40?21:s<105?16:23
  a.throttle=Math.max(0,clamp((speed-c.speed)*.84))
  a.brake=Math.max(0,clamp((c.speed-speed)*.56))
  return decode(encode(a))
 }
}
export async function chaosDrive(recording?:Recording){
 const options:SetupOptions=recording?.options??{drivetrain:'awd',seed:80,theme:'city'}
 const run=await Run.start('fare',0,true,options)
 const tape=new Tape('fare',0,true,options),control=recording?undefined:driver()
 const catalog=new Map(streetProps(0,0,'city',options.seed).map(p=>[p.id,p]))
 const inputs=recording&&unpack(recording)
 const impacts=[],walls=[]
 let merge=undefined as {tick:number;speed:number;x:number;z:number}|undefined
 try{
  for(let tick=1;tick<=(inputs?.length??6000);tick++){
   const prev=run.frame
   const a=inputs?inputs[tick-1]:decode(encode(control!(prev)))
   const next=run.step(a)
   tape.append([a],next)
   const {car:c,hud:h}=next
   for(const id of h.smashed?.slice(prev.hud.smashed?.length??0)??[]){
    impacts.push({id,kind:catalog.get(id)!.kind,tick,seconds:tick/HZ,before:prev.car.speed,after:c.speed,v0:prev.car.v,v1:c.v})
   }
   if(c.rebound?.tick===tick)walls.push({tick,seconds:tick/HZ,before:prev.car.speed,after:c.speed,v0:prev.car.v,v1:c.v})
   if(!merge&&-c.p.z>=165)merge={tick,speed:c.speed,x:c.p.x,z:c.p.z}
   if(h.status!=='driving'||(!inputs&&-c.p.z>183))break
  }
  const {car,hud}=run.frame
  const report={seed:options.seed,units:'m/s',hz:HZ,impacts,walls,merge,ticks:hud.tick,end:car.p,speed:car.speed,velocity:car.v,pending:hud.pending,score:hud.score,deliveries:hud.deliveries,status:hud.status}
  return {report,tape:tape.finish(run.frame,false)!}
 }finally{run.dispose()}
}

if(process.argv[1]?.replaceAll('\\','/').endsWith('/chaos-drive.ts')){
 const output=process.argv[2]??'scratch/chaos.vrake'
 const {report,tape}=await chaosDrive()
 const replay=await chaosDrive(JSON.parse(JSON.stringify(tape)))
 assert.deepEqual(replay.report,report)
 assert.deepEqual(replay.tape,tape)
 assert(report.impacts.length>=20&&!report.walls.length&&report.merge&&report.speed>20)
 const folder='docs/work/evidence/avenues15'
 mkdirSync(folder,{recursive:true})
 writeFileSync(folder+'/impacts.json',JSON.stringify(report,null,2)+'\n')
 console.table(report.impacts.map(({kind,tick,before,after})=>({kind,tick,before,after})))
 console.log(output,report.ticks,'ticks, replay matched, exit m/s',report.speed)
 mkdirSync(dirname(output),{recursive:true})
 writeFileSync(output,JSON.stringify(tape))
}
