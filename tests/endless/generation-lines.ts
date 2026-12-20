/** Standalone starts just before the meadow, comparing three approaches
 * with the same endless physics profile, steering, tire setup and stop. */
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {stage} from '../../src/world/endless'
import {orient} from '../../src/world/streets'
import {HZ,type HUD} from '../../src/contracts'
import {createPhysics,profile} from '../../src/sim'
import {endlessPilot} from './pilot'

const round=(n:number)=>+n.toFixed(3)
async function trial(index:number,shortcut:boolean,boost=false){
  const t=stage(index),r=t.routes.find(r=>r.risk==='stunt')!
  const start=t.pieces.find(m=>m.branch==='stunt'&&m.station===294)!
  const entry=t.pieces.find(m=>m.branch==='stunt'&&m.station===330&&!m.shortcut)!
  const p={...start.a,y:start.a.y+.08}
  const sim=await createPhysics({mode:'fare',endless:true,drivetrain:'awd',seed:42,solids:t.solids,spawn:{p,q:orient(start.h,-.18)}})
  try{
    const pilot=endlessPilot(['stunt'],false)
    const via=r.via.filter(p=>p.z<=start.a.z).map(p=>
      shortcut&&t.pickup.z-p.z>=330&&t.pickup.z-p.z<=402?{...p,x:entry.a.x}:p)
    const hud:HUD={targets:[{p:r.destination,type:'drop',label:r.title}],rider:index,stage:index,
      status:'driving',routes:[{...r,via}],tick:0,limit:20*HZ,message:'',dwell:0,score:0,pending:0,
      progress:0,fareTicks:20*HZ,recovery:0}
    let car=sim.read(),grassTicks=0,kickAt=0
    while(hud.tick<hud.limit&&t.pickup.z-car.p.z<432){
      const input=pilot({car,hud,mode:'fare',traffic:[]})
      if(boost&&!kickAt&&t.pickup.z-car.p.z>=345&&car.tools.kick){
        input.kick=true
        kickAt=round(t.pickup.z-car.p.z)
      }
      car=sim.step(input,[])
      hud.tick++
      if(car.wheels.some(w=>w.surface==='grass'))grassTicks++
      assert(!car.wreck&&!car.impacts.some(e=>e.id.includes('/edge/')))
    }
    assert(hud.tick<hud.limit)
    assert(shortcut?grassTicks>HZ:grassTicks===0)
    if(boost)assert(kickAt>=345)
    return {seconds:round(hud.tick/HZ),grassTicks,kickAt,exitMps:round(car.speed),damage:round(car.severity)}
  }finally{sim.dispose()}
}

const rows=[]
for(const index of [0,1,2,3,6]){
  const paved=await trial(index,false),cut=await trial(index,true),boosted=await trial(index,true,true)
  const saved=round(paved.seconds-boosted.seconds)
  assert(paved.seconds>boosted.seconds&&cut.seconds>paved.seconds)
  assert(cut.grassTicks>boosted.grassTicks)
  rows.push({index,paved,cut,boosted,saved})
  console.log(rows.at(-1))
}
const dir='docs/work/evidence/course-r11'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/shortcut.json',JSON.stringify({profile:profile.id,mode:'endless',hz:HZ,rows},null,2)+'\n')
