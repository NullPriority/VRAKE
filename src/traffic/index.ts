import * as T from 'three/webgpu'
import {paint,tau} from '../art/vehicles/forge'
import type {Solid} from '../contracts'
import {Coach, fleet} from './coachwork'
import {axleSkin,fascias} from './details'

/** Collider sizes are the source of truth. The physical pose is applied by the world. */
export function createTraffic(s:Solid):T.Group{
 const k=['traffic0','traffic1','traffic2'].indexOf(s.id)
 if(k===-1||s.kind!=='traffic')throw new Error('Unknown Tidebreak vehicle '+s.id)
 const recipe=fleet[k]
 const body=new Coach(k,recipe,s.size.x,s.size.y,s.size.z)
 body.body()
 body.cabin()
 fascias(body)
 body.rollEnds()
 const root=new T.Group()
 root.name=s.id
 root.userData.model=recipe.model
 const ground=-s.size.y/2-.06
 const shell=body.build(paint('traffic'))
 shell.position.y=ground
 root.add(shell)
 const front=axleSkin(body).build(paint('traffic'))
 const rear=front.clone()
 for(const [i,m] of [front,rear].entries()){
  m.position.set(0,ground+recipe.radius,(2*i-1)*recipe.axle)
  m.name=i?'rear axle':'front axle'
  root.add(m)
 }
 root.userData.tireRadius=recipe.radius
 return root
}

/** Signed travel in metres. This is display-only, independent of simulation state. */
export function spinTraffic(group:T.Group,distance:number){
 const a=(group.children[1].rotation.x-distance/group.userData.tireRadius)%tau
 group.children[1].rotation.x=group.children[2].rotation.x=a
}

export function resetTraffic(group:T.Group){
 group.children[1].rotation.x=group.children[2].rotation.x=0
}
