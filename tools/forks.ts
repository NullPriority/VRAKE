/** Three input-only demos from the same original curb. Regenerate after
 * a solver or route change and verify a second world for each recording. */
import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Run} from '../src/run'
import type {Snapshot,Actions} from '../src/contracts'
import {encode,decode} from '../src/codec'
import {Tape,unpack} from '../src/tape'
import {endlessPilot,sidewaysPilot} from '../tests/endless/pilot'
import type {Endless} from '../src/modes/endless'

const out=process.argv[2]||'scratch/forks'
mkdirSync(out,{recursive:true})
function grassLine(){
 const pilot=endlessPilot(['stunt'],false)
 let fired=false
 return (frame:Snapshot)=>{
  const {hud,car}=frame,s=-car.p.z
  const routes=hud.routes?.map(r=>{
   if(r.risk!=='stunt')return r
   const x=r.via.find(p=>p.z===-330)!.x
   return {...r,via:r.via.map(p=>p.z<=-330&&p.z>=-402?{...p,x}:p)}
  })
  const a=pilot({...frame,hud:{...hud,routes}})
  if(s>269&&s<278){a.brake=.75;a.throttle=0}
  if(s>315&&s<388){a.throttle=1;a.brake=0;a.handbrake=false}
  a.kick=!fired&&s>=345&&!car.airborne
  if(a.kick)fired=true
  return a
 }
}
function stationApproach(){
 const drive=endlessPilot(['fast'])
 return (frame:Snapshot)=>{
  const a=drive(frame),{car:c}=frame,s=-c.p.z
  // Leave a gap behind the last downhill driver pulling into the curb.
  if(s>510&&s<642){
   const demand=(14-c.speed)*.7
   a.throttle=Math.max(0,Math.min(1,demand))
   a.brake=Math.max(0,Math.min(1,-demand))
   a.kick=false
  }
  return a
 }
}
const make={blue:sidewaysPilot,red:stationApproach,yellow:grassLine}
async function take(id:keyof typeof make,actions?:Actions[]){
 const run=await Run.start('fare',0,true)
 const tape=new Tape('fare',0,true),pilot=make[id]()
 let maxMph=0,maxX=0,peak=0,damage=0,service=0,last=''
 const samples=[],digests=[]
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<11000){
   const input=actions?actions[run.frame.hud.tick]:decode(encode(pilot(run.frame)))
   assert(input&&!input.trim&&!input.clamp&&!input.recover)
   const f=run.step(input),{hud:h,car:c}=f
   tape.append([input],f)
   const t=h.tick
   maxMph=Math.max(maxMph,c.speed/.44704)
   maxX=Math.max(maxX,Math.abs(c.p.x))
   damage=Math.max(damage,c.severity)
   peak=Math.max(peak,h.mistakes??0)
   const current=[h.choice,h.locked,h.service?.phase,h.credit?.tick,c.flowBoost?.kind,c.airborne,c.wheels.some(w=>w.surface==='grass')].join('/')
   if(t%120===0||last!==current){
    samples.push({tick:t,choice:h.choice,locked:h.locked,mph:c.speed/.44704,x:c.p.x,y:c.p.y,z:c.p.z,service:h.service?.phase,score:h.score,credit:h.credit?.tick===t?h.credit:undefined,flow:c.flowBoost?.kind,air:c.airborne,grass:c.wheels.some(w=>w.surface==='grass')})
    last=current
   }
   if(t%1200===0)digests.push(createHash('sha256').update(run.sim.snapshot!()).digest('hex'))
   if(h.deliveries&&!service)service=t
   if(h.stage===1&&h.service?.phase==='boarding')break
  }
  const recording=tape.finish(run.frame,false)!
  const end=run.frame.hud,ledger=(run.rules as Endless).ledger
  const report={id,maxMph,maxX,peak,damage,service,ledger,digests,samples,end}
  assert(end.stage===1&&end.deliveries===1&&end.service?.phase==='boarding','Incomplete '+id)
  return {report,recording}
 }finally{run.dispose()}
}
for(const id of Object.keys(make) as (keyof typeof make)[]){
 if(process.argv[3]&&id!==process.argv[3])continue
 const {report,recording}=await take(id)
 console.log(id,recording.ticks,recording.score,report.damage,report.ledger.map(x=>x.event).join(', '))
 const replay=await take(id,unpack(recording))
 assert.deepEqual(replay,{report,recording})
 writeFileSync(out+'/'+id+'.vrake',JSON.stringify(recording))
 writeFileSync(out+'/'+id+'.json',JSON.stringify(report,null,2))
 if(!process.env.SCRATCH_ONLY)writeFileSync('src/recordings/special-'+id+'.json',JSON.stringify({...recording,poses:[]})+'\n')
}
