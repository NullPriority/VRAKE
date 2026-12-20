import * as T from 'three/webgpu'
import {attribute,mix,uniform,vec3} from 'three/tsl'
import {paint,tau} from '../art/vehicles/forge'
import type {Solid} from '../contracts'
import {Coach} from './coachwork'
import {axleSkin,fascias} from './details'
import {cabin} from './cabin'
import {trafficCatalog,trafficFamilies,type TrafficFamily} from './catalog'

export {trafficCatalog,trafficFamilies,type TrafficFamily} from './catalog'

const alternatives:Record<TrafficFamily,number[]>={
 pickup:[0x25475d,0x296764],shuttle:[0x228e90,0xd03930],hatch:[0xc93243,0x809ad2],
 coupe:[0xd22041,0x66d9af],wagon:[0x275649,0x622144]
}

function resolve(s:Solid){
 if(s.kind!=='traffic')throw new Error('Expected traffic vehicle '+s.id)
 if(s.family&&Object.hasOwn(trafficCatalog,s.family))return s.family as TrafficFamily
 // Older recordings do not carry a family. Choose a matching footprint
 // even when the ID belongs to a streamed district.
 return trafficFamilies.find(key=>{
  const {x,y,z}=trafficCatalog[key].size
  return x===s.size.x&&y===s.size.y&&z===s.size.z
 })??'hatch'
}

function model(family:TrafficFamily){
 const b=new Coach(family)
 b.body()
 cabin(b)
 fascias(b)
 b.rollEnds()
 const axle=axleSkin(b).build(paint('traffic'))
 const glass=paint('traffic')
 glass.transparent=true
 glass.depthWrite=false
 glass.forceSinglePass=true
 glass.opacity=.47
 glass.color.setRGB(.56,1.49,1.76)
 const panes=b.panes.build(glass)
 panes.castShadow=false
 const colors=[b.recipe.color,...alternatives[family]]
 const liveries=colors.map(hex=>{
  const m=paint('traffic')
  m.colorNode=mix(vec3(1),uniform(new T.Color(hex)),attribute('enamel','float'))
  return m
 })
 const body=b.build(liveries[0])
 const paintColor=new T.Color(b.recipe.color)
 const paintMask=new Uint8Array(b.colors.length/3)
 const color=body.geometry.getAttribute('color')
 for(let i=0;i<paintMask.length;i++){
  if(b.colors[i*3]!==paintColor.r||b.colors[i*3+1]!==paintColor.g||b.colors[i*3+2]!==paintColor.b)continue
  paintMask[i]=1
  const occlusion=.59+.45*T.MathUtils.smoothstep(b.positions[3*i+1],.17,b.shoulder)
  color.setXYZ(i,occlusion,occlusion,occlusion)
 }
 body.geometry.setAttribute('enamel',new T.Uint8BufferAttribute(paintMask,1))
 return {family,body,panes,axle,liveries,colors,refs:0,radius:b.recipe.radius,offset:b.recipe.axle}
}

type Model=ReturnType<typeof model>
const models=new Map<TrafficFamily,Model>()
const owners=new WeakMap<T.Group,Model>()

/** Collider sizes are the source of truth. The physical pose is applied by the world. */
export function createTraffic(s:Solid):T.Group{
 const family=resolve(s)
 const entry=models.get(family)??model(family)
 const {body,axle,panes,radius,offset}=entry
 const root=new T.Group()
 models.set(family,entry)
 owners.set(root,entry)
 entry.refs++
 root.name=s.id
 const {size,model:name}=trafficCatalog[family]
 root.scale.set(s.size.x/size.x,s.size.y/size.y,s.size.z/size.z)
 const ground=-size.y/2-.06/root.scale.y
 let hash=0
 for(let i=0;i<s.id.length;i++)hash=(Math.imul(hash,31)+s.id.charCodeAt(i))>>>0
 const variant=s.id==='traffic'+trafficFamilies.indexOf(family)?0:hash%entry.colors.length
 root.userData={family,model:name,tireRadius:radius*root.scale.z,color:entry.colors[variant]}
 const shell=body.clone(),windows=panes.clone()
 shell.material=entry.liveries[variant]
 shell.position.y=windows.position.y=ground
 root.add(shell)
 for(const side of [-1,1]){
  const wheel=axle.clone()
  wheel.position.set(0,ground+radius,side*offset)
  wheel.name=side<0?'front axle':'rear axle'
  root.add(wheel)
 }
 root.add(windows)
 return root
}

/** A streamed actor can leave while other actors still draw the same buffers. */
export function disposeTraffic(group:T.Group){
 const entry=owners.get(group)
 if(!entry)return
 owners.delete(group)
 group.removeFromParent()
 group.clear()
 if(--entry.refs)return
 models.delete(entry.family)
 for(const mesh of [entry.body,entry.panes,entry.axle])mesh.geometry.dispose()
 for(const m of [...entry.liveries,entry.panes.material,entry.axle.material])m.dispose()
}

/** Signed travel in metres. This is display-only, independent of simulation state. */
export function spinTraffic(group:T.Group,distance:number){
 const a=(group.children[1].rotation.x-distance/group.userData.tireRadius)%tau
 group.children[1].rotation.x=group.children[2].rotation.x=a
}

export function resetTraffic(group:T.Group){
 group.children[1].rotation.x=group.children[2].rotation.x=0
}
