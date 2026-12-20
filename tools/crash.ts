import {mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {Run} from '../src/run'
import {defaultSetup,Tape,unpack} from '../src/tape'
import {createYard} from '../src/yard'
import {createPhysics} from '../src/sim'
import {neutral,HZ,type Actions} from '../src/contracts'
import {rotate,invert,vec} from '../src/sim/math'
const dir=process.argv[2]||'docs/work/evidence/integration'
mkdirSync(dir,{recursive:true})
const save=(file:string,data:unknown)=>writeFileSync(dir+'/'+file,JSON.stringify(data,null,file.endsWith('.json')?2:undefined))
const setup={...defaultSetup,showcase:true}
const count=1890
const input=(i:number):Actions=>({...neutral(),throttle:1,kick:i===478,pitch:i>=780&&i<812?-1:0})
async function trial(obstruction:boolean,actions?:Actions[]){
 const track=createYard(true)
 if(!obstruction)track.solids=track.solids.filter(x=>x.id!=='catch')
 const run=new Run(track,await createPhysics(track),(await import('../src/yard')).yardRules())
 const tape=new Tape('yard',0,false,setup)
 tape.append([],run.frame)
 const rows=[],checkpoints=[]
 let turn=0,air=0,maxY=0,hit=0,minUp=1,noseMin=1,noseMax=-1,peakTurn=0,wheels=0,settled=0,contacts=0
 let first='',minZ=0,largestBounce=0,peakSpeed=0,peakY=0
 try{
  for(let i=0;i<count;i++){
   const a=actions?.[i]??input(i)
   const f=run.step(a), c=f.car
   tape.append([a],f)
   const t=i+1,u=rotate(c.q,vec(0,1,0)),d=rotate(c.q,vec(0,0,-1))
   const omega=rotate(invert(c.q),c.omega)
   const supported=c.wheels.filter(w=>w.contact).length
   if(!air&&c.airborne)air=t
   if(!hit&&air&&c.impacts.length){hit=t;first=c.impacts.map(e=>e.id+'/'+(e as any).part).join(',')}
   if(hit){
    turn+=omega.x*180/Math.PI/HZ
    minUp=Math.min(u.y,minUp);noseMax=Math.max(d.y,noseMax);noseMin=Math.min(d.y,noseMin)
    peakTurn=Math.max(peakTurn,Math.abs(turn))
    largestBounce=Math.max(largestBounce,c.v.y)
    peakY=Math.max(peakY,c.p.y+9)
    contacts=supported===4&&u.y>.92?contacts+1:0
    if(contacts===30&&!settled){settled=t-29;minZ=c.p.z}
    if(settled)wheels++
   }
   maxY=Math.max(maxY,c.p.y);peakSpeed=Math.max(peakSpeed,c.speed)
   if(t%6===0||c.impacts.length||t===air||t===hit)
    rows.push({t,p:c.p,v:c.v,omega,up:u.y,nose:d.y,turn,supported,impacts:c.impacts.map(e=>[e.id,(e as any).part,e.speed]),sections:c.sections})
   if(t%120===0||t===hit||t===count)checkpoints.push([t,createHash('sha256').update(run.sim.snapshot!()).digest('hex')])
   if(c.wreck)break
  }
  const end=run.frame.car
  const report={obstruction,air,hit,first,turn,minUp,noseMin,noseMax,peakTurn,maxY,peakSpeed,largestBounce,peakY,settled,wheels,driveMetres:minZ-end.p.z,endMph:end.speed*3600/1609.344,wreck:end.wreck,damage:end.damage,sections:end.sections}
  return {report,checkpoints,rows,tape:tape.finish(run.frame,false)!}
 }finally{run.dispose()}
}
const a=await trial(true),actions=unpack(a.tape),b=await trial(false,actions)
console.log(a.report,b.report)
save('crash.vrake',a.tape)
save('crash.json',{crash:a.report,control:b.report,checkpoints:a.checkpoints,rows:a.rows,controlRows:b.rows})
assert(!a.report.wreck&&a.report.minUp<-.92&&a.report.peakTurn>350)
assert(a.report.noseMin<-.9&&a.report.noseMax>.9&&a.report.first==='catch/wheel1')
assert(a.report.settled>a.report.hit&&a.report.driveMetres>30&&a.report.endMph>30)
assert(!b.report.wreck&&b.report.minUp>.82&&b.report.peakTurn<35)
const repeat=await trial(true,actions)
assert.deepEqual(repeat.checkpoints,a.checkpoints)
assert.deepEqual(repeat.report,a.report)
console.log('Matched',a.checkpoints.length,'WASM+mechanical-state checkpoints')
