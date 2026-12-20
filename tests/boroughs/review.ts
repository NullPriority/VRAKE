import * as T from 'three/webgpu'
import {setScene} from '../../src/render/scene'
import {createEndlessTrack} from '../../src/world'
import {stage,stageFall,spacing} from '../../src/world/endless'
import {createDownhill} from '../../src/art/world/endless'
import {dressBorough} from '../../src/urban/boroughs'
import {plan} from '../../src/urban/art/parcels'
import type {DistrictTheme} from '../../src/contracts'

const canvas=document.querySelector('canvas')!
const camera=new T.PerspectiveCamera(54,innerWidth/innerHeight,.08,1200)
const scene=new T.Scene()
const fx=await setScene(scene,camera,canvas,s=>console.error(s))
const params=new URLSearchParams(location.search)
const theme=(params.get('theme')??'city') as DistrictTheme
const index=Number(params.get('index')??0),leg=stage(index,0,theme)
const track=createEndlessTrack(index,{theme,seed:42,drivetrain:'awd'})
const env=createDownhill(track)
const district=env.root.children.find(o=>o.userData.stage===index) as T.Group
if(!district.children.some(n=>n.userData.use))dressBorough(leg,district)
scene.add(env.root)
fx.track(track)
const spots=plan(leg).places
const lens={service:0,boost:0,rush:0,yaw:0,drift:0,projection:new T.Vector2(.5,.55)}
const views=spots.map(p=>{
 const [x,y,z,target]=({clock:[58,57,62,35],dome:[32,44,43,16],market:[20,25,38,9],freight:[-31,50,51,19],villa:[34,32,34,11],wheel:[14,43,47,20],resort:[36,30,48,13]})[p.use]
 return [p.use,p.p,x,y,z,target] as const
})
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const close={clock:[13,42,24,43,0],dome:[14,26,31,16,0],market:[11,8,26,9,0],freight:[24,29,27,24,0],villa:[21,16,31,13,8],wheel:[10,9,26,8,0],resort:[12,10,30,7,2]}
Object.assign(window,{sites:spots.map(v=>v.use),shoot:async(key:number)=>{
 const i=key>=100?key-100:key
 if(i<0){
  if(i===-2&&theme==='snow'){
   camera.position.copy(leg.pickup).add(new T.Vector3(-6,12,-45))
   camera.lookAt(0,leg.pickup.y+11,leg.pickup.z-61)
  }else{
   camera.position.copy(leg.pickup).add(new T.Vector3(.1,4,-32))
   camera.lookAt(0,leg.pickup.y+(theme==='snow'?18:1),leg.pickup.z-110)
  }
 }else if(key>=100){
  const {use,p}=spots[i]
  const [x,y,z,l,u]=close[use]
  camera.position.set(p.x+x,p.y+y,p.z+z)
  camera.lookAt(p.x+u,p.y+l,p.z)
 }else{
  const [,p,x,y,z,look]=views[i]
  camera.position.set(p.x+x,p.y+y,p.z+z)
  camera.lookAt(p.x,p.y+look,p.z)
 }
 // The distant peak backdrop follows the normal chase camera at runtime.
 const skyline=env.root.getObjectByName('Tidebreak / eastern cordillera')?.parent
 if(skyline)skyline.position.set(camera.position.x,-24+camera.position.z*stageFall/spacing,camera.position.z)
 for(let j=0;j<5;j++){fx.draw(null,false,lens,.016);await tick()}
 return fx.info().backend
}})
