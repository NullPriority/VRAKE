import {decode,encode} from '../../src/codec'
import type {Actions,Snapshot,RouteOption} from '../../src/contracts'
import {stage,spacing} from '../../src/world/endless'
import {mix} from '../../src/world/streets'
import {endlessPilot} from './pilot'

/** Give the test navigator a detour. The live run receives controls
 * alone and has to detect and award any change of destination itself. */
export function diversionPilot(from:'safe'|'fast'='safe'):(frame:Snapshot)=>Actions{
 const to=from==='safe'?'fast':'stunt'
 // Both paths share downtown, so keep the pilot's traffic avoidance
 // active throughout. The navigation copy never reaches the reducer.
 const pilot=endlessPilot(['fast'],false)
 let prior=-1,start=0,end=0,route:RouteOption
 return frame=>{
  const {hud,car}=frame
  if(!hud.routes||hud.rider===undefined)return pilot(frame)
  const index=hud.stage??0
  if(index!==prior){
   prior=index
   const leg=stage(index,hud.stageX,hud.theme)
   const crossing=leg.crossings.find(c=>c.branch===(from==='safe'?from:to))!
   start=crossing.start;end=crossing.end
   const before=leg.routes.find(r=>r.risk===from)!
   const after=leg.routes.find(r=>r.risk===to)!
   const approach=before.via.filter(p=>leg.pickup.z-p.z<=start+6)
   const exit=after.via.filter(p=>leg.pickup.z-p.z>=end-6)
   const diagonal=Array.from({length:15},(_,i)=>mix(approach.at(-1)!,exit[0],(i+1)/16))
   route={...after,risk:'fast',via:[...approach,...diagonal,...exit]}
  }
  const input=pilot({...frame,hud:{...hud,routes:[route]}})
  const s=-car.p.z-spacing*index
  if(s>start-80&&s<end+6&&!hud.service){
   const limit=from==='safe'?Math.sqrt(81+9*Math.max(0,start-24-s)):
    Math.sqrt(121+12*Math.max(0,start-8-s))
   input.throttle=Math.max(0,Math.min(1,limit-car.speed))
   input.brake=Math.max(0,Math.min(1,car.speed-limit))
  }
  return decode(encode(input))
 }
}

if(typeof process!=='undefined'&&process.argv[1]?.replaceAll('\\','/').endsWith('/endless/diversion.ts')){
 const {Run}=await import('../../src/run')
 const assert:typeof import('node:assert').strict=(await import('node:assert')).strict
 for(const from of ['safe','fast'] as const){
  const drive=diversionPilot(from),to=from==='safe'?'fast':'stunt'
  const run=await Run.start('fare',0,true,{seed:42,drivetrain:'awd',theme:'city',sandbox:false})
  try{
   let rider:string|undefined,turned=0,peakDamage=0
   const traffic=new Map<string,number>()
   let moved=false
   while(run.frame.hud.status==='driving'&&run.frame.hud.tick<7600&&!run.frame.hud.deliveries){
    const a=drive(run.frame)
    assert(!a.recover&&!a.trim&&!a.clamp)
    const {hud,car,traffic:actors}=run.step(a)
    peakDamage=Math.max(peakDamage,car.severity)
    for(const actor of actors){
     if(!traffic.has(actor.id))traffic.set(actor.id,actor.p.z)
     if(Math.abs(traffic.get(actor.id)!-actor.p.z)>5)moved=true
    }
    if(hud.locked&&!hud.deliveries){
     if(!rider){
      assert.equal(hud.choice,from)
      rider=hud.passenger
      assert(rider)
     }
     assert.equal(hud.passenger,rider)
     if(hud.choice===to&&!turned)turned=hud.tick
     assert.equal(hud.choice,turned?to:from)
    }
   }
   const {hud}=run.frame
   assert(moved&&turned&&hud.score>0)
   assert.equal(hud.deliveries,1)
   assert.equal(peakDamage,0)
   console.log({from,to,rider,turned,delivery:hud.tick,points:hud.score,peakDamage,traffic:traffic.size})
  }finally{run.dispose()}
 }
}
