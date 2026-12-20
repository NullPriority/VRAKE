import {createPhysics} from './index'
import {createYard,yardRules} from '../yard'
import {neutral,type Snapshot,type Solid,type V} from '../contracts'
import {identity,sub,scale,vec} from './math'

/** A free 1450 kg test carriage at a known closing speed in the yard.
 * Only the initial condition is specified. No position or velocity writes
 * after release. The car starts at rest and neither actor is scripted. */
export const trials:Record<string,[V,V,V]>={
  'left nose':[vec(-.62,.56,-2.62),vec(0,0,16),vec(.48,.56,.74)],
  'right nose':[vec(.62,.56,-2.62),vec(0,0,16),vec(.48,.56,.74)],
  'right door':[vec(1.24,.62,-.32),vec(-16,0,0),vec(.74,.54,.46)],
  'left door':[vec(-1.24,.62,-.32),vec(16,0,0),vec(.74,.54,.46)],
  'left rear door':[vec(-1.24,.67,.55),vec(16,0,0),vec(.74,.55,.43)],
  'front to rear':[vec(-1.24,.65,-.24),vec(8,0,17),vec(.74,.5,.43)],
  'rear to front':[vec(-1.24,.65,-.24),vec(8,0,-17),vec(.74,.5,.43)],
  'left tail':[vec(-.56,.68,2.62),vec(0,0,-18),vec(.61,.75,.74)],
  'left roof':[vec(-.51,1.81,-.35),vec(0,-16,0),vec(.38,.74,.38)],
  'rear screen':[vec(-.21,1.16,1.51),vec(0,0,-16),vec(.42,.35,.74)],
  'left sill':[vec(-1.24,.32,-.25),vec(15,0,0),vec(.74,.16,.42)],
  'right quarter':[vec(1.26,.55,-1.65),vec(-16,0,0),vec(.74,.54,.48)],
}
export async function strike(which:string,frames?:Snapshot[]){
 if(!Object.hasOwn(trials,which))throw Error('Unknown strike')
 const [contact,v,size]=trials[which]
 const track=createYard()
 const slug:Solid={kind:'traffic',id:'carriage',p:sub(contact,scale(v,.5)),q:identity,velocity:v,size}
 track.solids.push(slug)
 const s=await createPhysics(track)
 try{
  const rules=yardRules()
  let first=0
  const contactLog=[]
  for(let i=1;i<=128;i++){
   const c=s.step(neutral(),[])
   if(frames)frames.push({mode:'yard',car:c,hud:rules.advance(c,neutral()).hud,traffic:s.traffic!()})
   if(c.impacts.some(hit=>hit.id==='carriage')){
    if(!first)first=i
    contactLog.push({tick:i,hits:c.impacts})
   }
  }
  return {which,first,contactLog,car:s.read(),hud:{tick:128}}
 }finally{s.dispose()}
}
