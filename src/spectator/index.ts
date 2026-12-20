import * as T from 'three/webgpu'
import type {RunLine} from '../score/types'
import type {Nav} from '../input'
import {HZ} from '../contracts'
import {airWorld} from './world'
import {overlay} from './overlay'
import {taxi} from './vehicle'
import {clamp,ink,Playback,rates,sample} from './playback'

type Setup={scene:T.Scene;camera:T.PerspectiveCamera;app:HTMLElement;lines:RunLine[];exit:()=>void}

export class Spectator{
 private readonly root=new T.Group()
 private readonly player:Playback
 private readonly world:ReturnType<typeof airWorld>
 private readonly ui:ReturnType<typeof overlay>
 private readonly fleet:ReturnType<typeof taxi>[]
 private readonly target=new T.Vector3()
 private readonly saved:T.PerspectiveCamera
 private radius=0
 private snap=true
 private last=-1
 private closed=false
 constructor(private setup:Setup){
  const {scene,camera,lines,app,exit}=setup
  this.player=new Playback(lines)
  this.saved=camera.clone()
  camera.clearViewOffset()
  this.root.name='Spectator · recorded runs'
  this.world=airWorld(this.root,this.player.lines)
  this.fleet=this.player.lines.map((l,i)=>{
   const car=taxi(ink[i],l)
   this.root.add(car.mesh,car.line,car.ribbon)
   return car
  })
  this.ui=overlay(app,this.player,exit,tick=>this.seek(tick))
  scene.add(this.root)
  this.update(0)
 }
 private seek(tick:number){
  this.player.seek(tick)
  this.snap=true
 }
 navigate(n:Nav){
  if(this.closed)return
  const p=this.player
  if(n==='back'){this.setup.exit();return}
  if(n==='up'||n==='down'){
   const count=p.lines.length+1
   p.focus=(p.focus+1+count+(n==='up'?-1:1))%count-1
  }else if(n==='left'||n==='right')this.seek(p.tick+(n==='left'?-5:5)*HZ)
  else if(n==='ok')p.play()
  else if(n==='restart'||n==='menu')p.rate=(p.rate+1)%rates.length
 }
 update(dt:number){
  if(this.closed)return
  const player=this.player,{camera}=this.setup
  player.advance(dt)
  const {poses,anchor,center,spread}=player.frame()
  const main=poses[anchor]
  this.world.show(anchor,main)
  const ratio=camera.aspect
  // Leave space for tags and adjust for the narrower portrait frustum.
  const radius=clamp(43+spread*1.85,43,385)/clamp(ratio,.50,1)
  const snap=this.snap||this.target.distanceTo(center)>180||player.tick<this.last
  const blend=snap?1:1-Math.exp(-dt*5.4)
  this.target.lerp(center,blend)
  this.radius+=(radius-this.radius)*(snap?1:1-Math.exp(-dt*3.7))
  camera.fov=51
  camera.position.copy(this.target).addScaledVector(new T.Vector3(.12,.95,.48),this.radius)
  camera.lookAt(this.target)
  camera.updateProjectionMatrix()
  // Leave the flight centre clear of the driver list and scrub bar.
  camera.projectionMatrix.elements[8]-=ratio>1.1?.115:0
  camera.projectionMatrix.elements[9]-=.055
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld()
  this.last=player.tick
  this.snap=false
  for(const [i,car] of this.fleet.entries()){
   const pose=poses[i]
   const visible=!pose.done||i===player.focus||player.tick===player.duration
   car.mesh.visible=car.line.visible=car.ribbon.visible=visible
   if(!visible)continue
   car.mesh.position.copy(pose.p)
   car.mesh.quaternion.copy(pose.q)
   // Keep secondary recordings visible over the representative map
   // when their previous delivery led to a different district origin.
   car.alternate(pose.index,!this.world.matches(pose,i))
   const scale=clamp(this.radius/56,1,2.7)
   car.mesh.scale.setScalar(scale)
   for(let j=0;j<car.positions.count;j++){
    const p=j===0?pose.p:sample(player.lines[i],Math.max(0,player.tick-6*j)).p
    car.positions.setXYZ(j,p.x,p.y+.22,p.z)
   }
   car.positions.needsUpdate=true
  }
  this.ui.update(camera,poses)
 }
 info(){
  const p=this.player
  return {tick:p.tick,duration:p.duration,count:p.lines.length,focus:p.focus,paused:p.paused,speed:rates[p.rate]}
 }
 dispose(){
  if(this.closed)return
  this.closed=true
  this.root.removeFromParent()
  this.fleet.forEach(c=>c.dispose())
  this.world.dispose()
  this.ui.dispose()
  const {camera}=this.setup,ratio=camera.aspect
  camera.copy(this.saved,false)
  camera.aspect=ratio
  camera.updateProjectionMatrix()
 }
}
