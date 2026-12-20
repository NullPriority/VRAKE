import * as T from 'three/webgpu'
import {pass} from 'three/tsl'
import {createSedan} from '../../src/art/vehicles'
import {lightBox,contactPatch} from '../../src/lighting'
import {type DoorSide,swing} from '../../src/passengers/door'

const engine=new T.WebGPURenderer({antialias:true})
await engine.init()
engine.setSize(innerWidth,innerHeight)
engine.toneMapping=T.ACESFilmicToneMapping
engine.toneMappingExposure=1.14
document.body.appendChild(engine.domElement)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,innerWidth/innerHeight,.035,45)
const pipeline=new T.RenderPipeline(engine)
pipeline.outputNode=pass(scene,camera).getTextureNode()
scene.background=new T.Color(0x324552)
scene.environment=lightBox(engine,true)
scene.environmentIntensity=.61
scene.add(new T.HemisphereLight(0xfffce9,0xc8dafa,1.3))
const lamp=new T.DirectionalLight(0xffeed9,2.45)
scene.add(lamp)
const ground=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshStandardNodeMaterial({color:0x37515d}))
ground.rotation.x=-Math.PI/2
scene.add(ground,contactPatch())
const sedan=createSedan()
scene.add(sedan.root)
sedan.taxi(true)
let side:DoorSide=1,view=0,fraction=0,frame=0
function draw(){
 const views=[[5,1.7,1.6,.21,.8,.1],[2.61,1.18,1.21,.753,.79,.536],[.1,8,.1,.1,0,.3],[3.9,1.68,-2.84,0,.78,0]]
 const [x,y,z,tx,ty,tz]=views[view]
 lamp.position.set(4*side,5,1)
 camera.position.set(x*side,y,z)
 camera.lookAt(tx*side,ty,tz)
 sedan.door?.(side,fraction)
 sedan.door?.(side===1?-1:1,0)
 document.querySelector('small')!.textContent=(side>0?'RIGHT':'LEFT')+' REAR　 /　'+Math.round(fraction*swing*180/Math.PI)+'°'
 pipeline.render()
 frame++
}
let motion=0
function animate(end:number){
 const id=++motion
 const t0=performance.now(),start=fraction
 function step(t:number){
  if(motion!==id)return
  const u=Math.min(1,(t-t0)/560)
  fraction=start+(end-start)*u*u*(3-2*u)
  draw()
  if(u<1)requestAnimationFrame(step)
 }
 requestAnimationFrame(step)
}
document.querySelector('#side')!.addEventListener('click',()=>{side=side===1?-1:1;draw()})
document.querySelector('#view')!.addEventListener('click',()=>{view=(view+1)%4;draw()})
document.querySelector('#open')!.addEventListener('click',()=>animate(1))
document.querySelector('#close')!.addEventListener('click',()=>animate(0))
draw()
Object.assign(window,{fixture:{
 facts:()=>({backend:engine.backend.constructor.name,revision:sedan.revision,side,view,fraction,frame}),
 show:(s:DoorSide,f:number,v:number)=>{motion++;side=s;fraction=f;view=v;draw()},
}})
