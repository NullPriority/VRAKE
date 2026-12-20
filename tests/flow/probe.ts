import {neutral,HZ} from '../../src/contracts'
import {createPhysics,type Simulation} from '../../src/sim'
import {createTrack,createEndlessTrack} from '../../src/world'
import {distance} from '../../src/world/streets'
import {setupFlow,flowTargets} from '../../src/flow'

// Park the test car and sample the active district. Use -1 for Descent.
const surface=process.env.THEME
const theme=surface==='dirt'||surface==='snow'?surface:'city'
const seed=Number(process.env.SEED||42)
for(const index of (process.argv.slice(2).length?process.argv.slice(2):['-1','0','2','4','6']).map(Number)){
 const track=index<0?createTrack('descent'):createEndlessTrack(index,{seed,drivetrain:'awd',theme})
 track.seed=seed
 setupFlow(track)
 const sim=await createPhysics(track) as Simulation
 const hand={...neutral(),handbrake:true,brake:1}
 const firstHit=new Map<string,number>()
 const seconds=index<0?170:72
 let maxY=0,maxXZ=0,maxSpeed=0
 try{
  for(let tick=1;tick<=HZ*seconds;tick++){
   const plan=flowTargets(track,tick,undefined,index)
   const car=sim.step(hand,plan)
   if(car.wreck)throw Error('Unexpected wreck')
   if(tick%4===0){
    const active=sim.traffic()
    for(const [id,a] of sim.actors){
     const k=active.find(s=>s.id===id)!
     const speed=a.body.linvel()
     maxSpeed=Math.max(maxSpeed,Math.hypot(speed.x,speed.y,speed.z))
     maxXZ=Math.max(maxXZ,distance(k.p,a.target.p))
     maxY=Math.max(maxY,Math.abs(k.p.y-a.target.p.y))
     sim.world.contactPairsWith(a.body.collider(0),c=>{
      const hit=sim.solids.get(c.handle)
      if(hit&&hit.kind!=='road'&&!firstHit.has(id+'+'+hit.id)){
       sim.world.contactPair(a.body.collider(0),c,m=>{
        if(m.numSolverContacts()>0)firstHit.set(id+'+'+hit.id,tick/HZ)
       })
      }
     })
    }
   }
  }
  const parked=Math.max(...sim.traffic().map(s=>Math.hypot(s.velocity!.x,s.velocity!.z)))
  console.log(JSON.stringify({seed,index,theme,parked,seconds,hz:HZ/4,count:sim.actors.size,maxSpeed,maxXZ,maxY,
   firstHit:[...firstHit],broken:[...sim.broken]}))
  if(parked>.1||firstHit.size||sim.broken.size||maxXZ>.6||maxY>.4)process.exitCode=1
 }finally{sim.dispose()}
}
