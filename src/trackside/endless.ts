import {terminal} from './terminal'
import * as T from 'three/webgpu'
import type {Car,HUD,Track} from '../contracts'
import {height} from '../plateau/streets'
import {stage,streetPoint,type EndlessPiece,type EndlessStage} from '../world/endless'
import {distance} from '../world/streets'
import {dispatchBay as pickupZone} from '../modes/curb'
import {faceSign} from './drop'
import {badge, inks} from './farePaint'
import {createWayfinding} from './wayfinding'
import {bake,trail,streetCues} from './trails'

/** Heights are needed only while baking a new trail. The two-metre bins
 * keep the cost independent of the number of stages already driven. */
export function grade(leg:EndlessStage){
 if(leg.plateau)return (x:number,z:number)=>height(leg,x,z)
 const rows=new Map<number,EndlessPiece[]>()
 for(const m of leg.pieces){
  for(let i=Math.floor(m.station/2);i<=Math.floor(m.endStation/2);i++){
   if(!rows.has(i))rows.set(i,[])
   rows.get(i)!.push(m)
  }
 }
 return (x:number,z:number)=>{
  const s=leg.pickup.z-z
  let high=-Infinity
  for(const m of rows.get(Math.floor(s/2))??[]){
   if(s<m.station||s>m.endStation)continue
   const t=(s-m.station)/(m.endStation-m.station)
   const width=m.widthA+(m.widthB-m.widthA)*t
   const dx=x-m.a.x-(m.b.x-m.a.x)*t
   if(Math.abs(dx)>width*.5+.01)continue
   high=Math.max(high,streetPoint(m,t,dx).y)
  }
  return high===-Infinity?leg.pickup.y-s*102/720:high
 }
}

function pickup(){
 const group=new T.Group(),sign=badge()
 group.name='Pickup · curb box'
 sign.set('pickup','Pick up')
 const base=new T.MeshBasicNodeMaterial({color:inks.pickup,transparent:true,opacity:.155,depthWrite:false,side:T.DoubleSide})
 const {halfWidth:w,halfLength:l}=pickupZone
 const field=new T.Mesh(new T.PlaneGeometry(2*w,2*l),base)
 field.rotation.x=-Math.PI/2
 field.position.y=.009
 group.add(field)
 const line=new T.MeshBasicNodeMaterial({color:inks.pickup,side:T.DoubleSide})
 const fill=new T.BufferGeometry(),pts:number[]=[]
 function stroke(x:number,z:number,w:number,d:number){
  for(const [u,v] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]])pts.push(x+w*u,.018,z+d*v)
 }
 for(const k of [-1,1]){
  for(const e of [-1,1]){
   stroke(k*w,e*l,-k*.175,-e*1.29)
   stroke(k*w,e*l,-k*1.41,-e*.175)
  }
  for(let j=-5;j<=5;j++)stroke(k*w,j*.95-.27,-k*.114,.54)
 }
 fill.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 group.add(new T.Mesh(fill,line))
 return {group,sign}
}
export function createEndlessWayfinding(track:Track){
 let last=-1,lastX=NaN,current=grade(stage((track as Track&{startStage?:number}).startStage??0,track.spawn.p.x,track.theme,track.plateau?track.seed:undefined))
 let ground=current
 const guide=createWayfinding(track,(x,z)=>ground(x,z))
 const root=guide.root
 const street=streetCues(track)
 const transfer=trail((x,z)=>ground(x,z),true,street)
 const cut=trail((x,z)=>ground(x,z),true,street)
 root.add(transfer.mesh,cut.mesh)
 let marks:ReturnType<typeof bake>=[],alley:ReturnType<typeof bake>=[],linked=false
 root.name='Downhill dispatch · corridor guidance'
 const {group,sign}=pickup()
 const station=new T.Group()
 const display=terminal(station,true)
 root.add(group,sign.mesh,station)
 // Both the boarding and driving materials should be ready at launch.
 root.traverse(o=>{o.userData.prime=true})
 function apply(car:Car,hud:HUD){
  const index=hud.stage??0,origin=hud.stageX??0
  if(index!==last||lastX!==origin){
   const leg=stage(index,origin,track.theme,track.plateau?track.seed:undefined),here=grade(leg)
   const previous=index===last+1?current:here
   current=here
   ground=(x,z)=>z>leg.pickup.z+24?previous(x,z):here(x,z)
   if(leg.plateau)guide.prepare(index,origin,leg.routes)
   last=index;lastX=origin;linked=false
  }
  const link=hud.connector
  transfer.mesh.visible=!!link&&link.length>1
  cut.mesh.visible=!!hud.shortcut&&transfer.mesh.visible
  if(link&&transfer.mesh.visible){
   if(!linked){
    marks=bake(link)
    transfer.write(marks,'safe',true)
    if(hud.shortcut){
     alley=bake(hud.shortcut).filter(m=>m.s>25&&m.s<174)
     cut.write(alley,'stunt')
     cut.mesh.name='Alley to next pickup'
    }
    transfer.mesh.name='Connector · next pickup'
    linked=true
   }
   let best=Infinity,s=0
   for(const m of marks){
    const d=distance(car.p,m.p)
    if(d<best){best=d;s=m.s}
   }
   if(street&&s>101)transfer.mesh.visible=cut.mesh.visible=false
   transfer.pulse(hud.tick,s-2.7,hud.cut&&s<155?.4:1)
   if(cut.mesh.visible){
    const along=link[0].z-car.p.z
    cut.pulse(hud.tick,Math.max(0,along-2.7),hud.cut?1:.58)
   }
  }
  guide.apply(car,hud)
  const marker=hud.targets.find(g=>g.type==='pickup')
  station.visible=group.visible=!!marker
  if(!marker){sign.mesh.visible=false;return}
  group.position.copy(marker.p)
  const d=distance(car.p,marker.p)
  const boarding=hud.service?.phase==='boarding'
  faceSign(sign.mesh,marker.p,car,Math.min(12,4.1+.07*d)+.11*Math.sin(hud.tick/30),Math.min(9.8,3.81+.085*d),boarding?0:T.MathUtils.smoothstep(d,2.2,6.4)*(1-T.MathUtils.smoothstep(d,90,115)))
  display(sign.mesh,marker.p,ground,d,hud.tick,boarding)
 }
 return {root,apply}
}
