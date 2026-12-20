import {Run} from '../src/run'
import {Tape} from '../src/tape'
import {neutral} from '../src/contracts'
import {mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const dir=process.argv[2]||'scratch/wheel'
mkdirSync(dir,{recursive:true})
const run=await Run.start('yard',12),tape=new Tape('yard',12)
tape.append([],run.frame)
const rows=[]
let lost=0
for(let i=0;i<1120;i++){
 const a=neutral()
 if(i<385)a.throttle=1
 else if(i>=480&&i<835)a.brake=1
 else if(i>=835){a.steer=-.71;a.throttle=1}
 const f=run.step(a)
 tape.append([a],f)
 if(f.car.detached?.length&&!lost)lost=f.hud.tick
 if(i%20===0||i>=374&&i<403)rows.push(f)
 if(f.hud.status!=='driving')break
}
const result=tape.finish(run.frame,false)!
const car=run.frame.car, wheel=car.detached?.[0]
assert(wheel&&car.wheels[wheel.index].failed&&!car.wheels[wheel.index].contact)
assert(!car.wreck)
const separation=Math.hypot(wheel.p.x-car.p.x,wheel.p.y-car.p.y,wheel.p.z-car.p.z)
assert(separation>4)
writeFileSync(dir+'/wheel.vrake',JSON.stringify(result))
writeFileSync(dir+'/wheel.json',JSON.stringify({lost,rows,separation,car},null,2))
console.log({lost,separation,ticks:result.ticks,car:car.p,wheel:wheel.p})
run.dispose()
