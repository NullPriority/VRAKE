import * as T from 'three/webgpu'
import {setScene} from '../../src/render/scene'
import {createEndlessTrack} from '../../src/world'
import {stage} from '../../src/world/endless'
import {createDownhill} from '../../src/art/world/endless'
import type {PlateauRoad} from '../../src/plateau/geometry'
import type {DistrictTheme} from '../../src/contracts'

const canvas=document.querySelector('canvas')!
const camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.08,1200)
const scene=new T.Scene()
const fx=await setScene(scene,camera,canvas,s=>console.error(s))
const params=new URLSearchParams(location.search)
const theme=(params.get('theme')??'city') as DistrictTheme
const seed=Number(params.get('seed')??42)
const index=Number(params.get('index')??0),leg=stage(index,0,theme,seed)
const track=createEndlessTrack(index,{theme,seed,drivetrain:'awd',plateau:true})
const env=createDownhill(track)
scene.add(env.root)
fx.track(track)
const lane=leg.routes[0].nextPickup
const lower=stage(index+1,lane.x,theme,seed)
if(params.has('next')){
 const next=createDownhill({...track,startStage:index+1,spawn:{...track.spawn,p:lane}} as typeof track)
 const append=next.root.children.find(c=>c.userData.stage===index+1)
 if(append)scene.add(append)
}
const lens={service:0,boost:0,rush:0,yaw:0,drift:0,projection:new T.Vector2(.5,.55)}
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const roads=leg.features as PlateauRoad[]
Object.assign(window,{views:roads.map(x=>[x.id,x.name,x.guide.length]),shoot:async(i:number,pct:number)=>{
 if(i<0){
  camera.position.set(75,465,-120)
  camera.lookAt(0,0,-396)
 }else{
  const road=i>=roads.length?(lower.features as PlateauRoad[])[0]:roads[i],index=Math.floor((road.sections.length-1)*pct)
  const pos=road.sections[index]
  const {p,right:k}=pos
  camera.position.set(p.x-k.z*4,p.y+3.6,p.z+k.x*4)
  const next=road.sections[Math.min(road.sections.length-1,index+5)].p
  camera.lookAt(next.x,next.y+1,next.z)
 }
 const peaks=env.root.getObjectByName('Tidebreak / eastern cordillera')?.parent
 if(peaks)peaks.position.set(camera.position.x,-24+camera.position.z*120/936,camera.position.z)
 for(let j=0;j<4;j++){fx.draw(null,false,lens,.016);await tick()}
 const {backend}=fx.info()
 let triangles=0,batches=0
 env.root.traverseVisible(o=>{if(o instanceof T.Mesh){triangles+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;batches++}})
 return {backend,triangles,batches}
}})
