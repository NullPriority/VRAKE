import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {neutral,HZ,type Solid} from '../../src/contracts'
import {createPhysics} from '../../src/sim'
import {createYard} from '../../src/yard'
import {trafficCatalog} from '../../src/traffic/catalog'
import {Run} from '../../src/run'

// The driver accelerates from rest and brakes only after actual contact.
// Traffic is commanded to stay parked throughout, including after impact.
// There are no calls to body setters, synthetic impulses or gravity overrides.
async function crash(scene:'street'|'chain'|'drop'){
 const track=createYard()
 const upper=track.solids[0]
 const wagon=(id:string,x:number,z:number):Solid=>({
  id,kind:'traffic',family:'wagon',p:{x,y:.85,z},q:{x:0,y:0,z:0,w:1},size:trafficCatalog.wagon.size
 })
 const drop=scene==='drop'
 const traffic=[wagon('front',drop?1.1:1,drop?-42:-45),wagon('bystander',12,-36)]
 if(scene==='chain')traffic.push(wagon('second',1,-51))
 track.solids=[upper,...traffic]
 if(drop){
  upper.p.z=-10;upper.size.z=76
  track.solids.push({...upper,id:'lower',p:{x:0,y:-4.5,z:-90},size:{x:100,y:1,z:84}})
 }
 const sim=await createPhysics(track)
 try{
  let hit=0,peak=0,tilt=0,down=0,slow=0
  for(let tick=1;tick<=9*HZ;tick++){
   const car=sim.step({...neutral(),throttle:hit?0:1,brake:hit&&tick-hit<1.5*HZ?1:0},traffic)
   assert(!car.wreck)
   if(!hit&&car.impacts.some(i=>i.id==='front'&&i.direct))hit=tick
   if(!hit)continue
   const {p,q,velocity:v}=sim.traffic!()[0]
   peak=Math.max(peak,p.y)
   tilt=Math.max(tilt,2*(q.x*q.x+q.z*q.z))
   down=Math.min(down,v!.y)
   slow=Math.hypot(v!.x,v!.y,v!.z)<.05?slow+1:0
   if(tick-hit===5*HZ)break
  }
  assert(hit>0&&slow>HZ)
  const [front,bystander,second]=sim.traffic!()
  assert(Math.abs(bystander.p.y-.85)<.001)
  if(drop){
   assert(tilt>.8&&down< -5)
   // The wagon comes to rest on its side on the lower road.
   assert(Math.abs(front.p.y+4-front.size.x*.5)<.012)
  }else{
   assert(peak<.93)
   assert(Math.abs(front.p.y-front.size.y*.5)<.012)
   assert(front.p.z< -48)
  }
  if(scene==='chain'){
   assert(second.p.z< -53)
   assert(Math.abs(second.p.y-second.size.y*.5)<.012)
  }
  return {hit,peak,tilt,down,slow,front,second,state:sim.snapshot!()}
 }finally{sim.dispose()}
}

for(const scene of ['street','drop','chain'] as const){
 test('Traffic stays where the impact sends it and replays exactly · '+scene,async()=>{
  const initial=await crash(scene)
  assert.deepEqual(await crash(scene),initial)
 })
}

test('A moving pickup slides down the actual Descent grade and stays on the pavement',async()=>{
 const run=await Run.start('descent')
 try{
  let hit=0,from=0,to=0,stoppedTicks=0
  for(let i=0;i<1100;i++){
   const c=run.frame.car
   const steer=hit?0:Math.max(-.3,Math.min(.3,(3.15-c.p.x)*.09-.08*c.v.x))
   const {car,hud,traffic}=run.step({...neutral(),throttle:hit?0:1,brake:hit?1:0,steer})
   const pickup=traffic[0]
   if(!hit&&car.impacts.some(i=>i.id==='traffic0'&&i.direct)){
    hit=hud.tick
    from=pickup.p.y
    assert(pickup.velocity!.z< -12)
   }
   if(!hit)continue
   to=pickup.p.y
   const v=pickup.velocity!
   stoppedTicks=Math.hypot(v.x,v.y,v.z)<.05?stoppedTicks+1:0
  }
  assert(hit>0&&from-to>4)
  assert(stoppedTicks>HZ/2)
 }finally{run.dispose()}
})
