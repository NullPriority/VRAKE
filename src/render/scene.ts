import * as T from 'three/webgpu'
import {pass,uniform,vec2,vec4,mix,luminance,screenUV,positionWorldDirection,attribute,Fn,If,uv} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {lightBox} from '../lighting'
import {type Settings,daylight} from '../dev/graphics/settings'
import {sparks} from './sparks'
import {traces} from './traces'
import type {Snapshot,Track} from '../contracts'

function fields(source?:object){
 const result:Record<string,unknown>={}
 if(source)for(const [k,value] of Object.entries(Object.getOwnPropertyDescriptors(Object.getPrototypeOf(source)))){
  if(value.get)result[k]=Reflect.get(source,k)
 }
 return result
}
export async function setScene(scene:T.Scene,camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,report:(s:string)=>void){
 const renderer=new T.WebGPURenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.onDeviceLost=()=>report('Graphics device lost. Reload the game to reconnect.')
 renderer.onError=err=>{console.error(err);report('Graphics error. Press F2 and restore Tidebreak Daylight, or reload.')}
 await renderer.init()
 const gpu=renderer.backend as unknown as {isWebGPUBackend?:boolean;device?:GPUDevice}
 const webgpu=!!gpu.isWebGPUBackend
 const hardware={backend:webgpu?'WebGPU':'WebGL2 fallback',adapter:fields(gpu.device?.adapterInfo),limits:fields(gpu.device?.limits),three:T.REVISION}
 renderer.toneMapping=T.NeutralToneMapping
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const sun=new T.DirectionalLight(0xffe8c7,2.35)
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.normalBias=.032;sun.shadow.bias=-.0002
 Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.5,far:130})
 sun.shadow.camera.updateProjectionMatrix()
 const ambient=new T.HemisphereLight(0xbaddff,0xe99868,.82)
 const rim=new T.DirectionalLight(0xbae7ff,.46)
 rim.position.set(1,.74,-1)
 scene.add(ambient,rim,sun,sun.target)
 scene.environment=lightBox(renderer)
 const haze=new T.FogExp2(0xe0eefa,.0026)
 scene.fog=haze
 const horizon=uniform(new T.Color(0xfdebc9)),sky=uniform(new T.Color(0x369bd1))
 const up=positionWorldDirection.y.smoothstep(-.045,.35)
 scene.backgroundNode=mix(horizon,sky,up)
 const contrast=uniform(1),sat=uniform(1),falloff=uniform(.08),lamp=uniform(1)
 const pipe=new T.RenderPipeline(renderer)
 const scenePass=pass(scene,camera),beauty=scenePass.getTextureNode()
 const glow=bloom(beauty,.1,.2,1.3)
 const portrait=uniform(false),raster=uniform(new T.Vector2())
 const focus=Fn(()=>{
  const rgb=beauty.rgb.toVar()
  // The title camera uses a restrained, depth-weighted disk filter behind the car.
  // The chase view bypasses it completely to keep the road legible.
  If(portrait,()=>{
   const far=scenePass.getViewZNode().negate().smoothstep(11.3,18)
   const sum=beauty.rgb.toVar()
   for(let i=1;i<=16;i++){
    const angle=i*2.39996,r=Math.sqrt(i/16)
    const delta=vec2(Math.cos(angle)*r,Math.sin(angle)*r).mul(raster)
    sum.addAssign(beauty.sample(uv().add(delta)).rgb)
   }
   rgb.assign(mix(beauty.rgb,sum.div(17).mul(.9),far))
  })
  return rgb
 })()
 const base=focus.add(glow.rgb)
 const rgb=mix(luminance(base),base,sat).sub(.18).mul(contrast).add(.18)
 const edge=screenUV.sub(.5).length().smoothstep(.18,.73)
 pipe.outputNode=vec4(rgb.mul(edge.mul(falloff).oneMinus()).max(0),1)
 const mats=new Set<T.MeshStandardNodeMaterial>()
 const fx=webgpu?sparks(renderer,scene):null
 const tireFX=traces(scene,camera)
 const sunDir=new T.Vector3()
 let active={...daylight},resize=0,frame=0,warm='Loading',pending=false
 const res=()=>{
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,active.dpr)*active.scale)
  renderer.setSize(innerWidth,innerHeight)
  const radius=Math.min(innerWidth,innerHeight)*.005
  raster.value.set(radius/innerWidth,radius/innerHeight)
  glow.setResolutionScale(active.effects)
  const pixels=512*(2**active.shadows)
  sun.shadow.mapSize.set(pixels,pixels)
  pending=false
 }
 window.addEventListener('resize',res)
 function apply(s:Settings){
  renderer.toneMappingExposure=2**s.exposure
  sunDir.setFromSphericalCoords(62,(90-s.elevation)*Math.PI/180,s.azimuth*Math.PI/180)
  sun.color.set(0xbadfff).lerp(new T.Color(0xfff7e7),Math.min(1,s.warmth+1)).lerp(new T.Color(0xffaf69),Math.max(0,s.warmth))
  sun.intensity=2.62*s.key
  ambient.intensity=.64*s.fill
  rim.intensity=.48*s.fill
  scene.environmentIntensity=.68*s.fill
  horizon.value.set(0xb7e3fe).lerp(new T.Color(0xffbc82),s.sky)
  sky.value.set(0x188dcc).lerp(new T.Color(0x61689c),s.sky)
  haze.color.copy(horizon.value);haze.density=s.haze*.0026
  sat.value=s.saturation;contrast.value=s.contrast;falloff.value=s.vignette
  glow.strength.value=s.bloom;glow.radius.value=s.radius;glow.threshold.value=s.threshold;lamp.value=s.lamps
  for(const m of mats){
   if(m.userData.vrake==='paint'){m.roughness=s.roughness*.35/.32;m.metalness=.35*s.metal}
   if(m.userData.vrake==='paint'&&m instanceof T.MeshPhysicalNodeMaterial)m.clearcoat=s.coat
   if(m.userData.vrake==='glass')m.opacity=s.glass
  }
  if(active.scale!==s.scale||active.dpr!==s.dpr||active.effects!==s.effects||active.shadows!==s.shadows){
   pending=true;clearTimeout(resize);resize=window.setTimeout(res,145)
  }
  active={...s}
 }
 res();apply(daylight)
 return {
  apply,hardware,
  track(t:Track){
   mats.clear()
   scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material
    if(!(m instanceof T.MeshStandardNodeMaterial)||!m.userData.vrake||mats.has(m))return
    if(o.geometry.getAttribute('finish'))m.emissiveNode=attribute('finish','vec3').z.mul(attribute('color','vec3')).mul(lamp)
    mats.add(m)
   })
   apply(active)
   fx?.reset()
   tireFX.reset()
   warm='Preparing scene'
   // Prime the complete node graph behind the launch UI, before the Worker starts accepting input.
   canvas.style.visibility='hidden'
   sun.target.position.copy(t.spawn.p)
   sun.position.copy(sun.target.position).add(sunDir)
   camera.position.copy(t.spawn.p);camera.position.y+=3;camera.position.z+=6
   camera.lookAt(t.spawn.p.x,t.spawn.p.y,t.spawn.p.z-4)
   camera.updateProjectionMatrix()
   void renderer.compileAsync(scene,camera).then(()=>warm='Ready').catch(e=>{console.error(e);warm='Compile failed';report('Scene compilation failed. Reload to retry.')})
   pipe.render()
  },
  draw(f:Snapshot|null,title:boolean){
   portrait.value=title
   if(f){
    sun.target.position.copy(f.car.p)
    sun.position.copy(sun.target.position).add(sunDir)
    fx?.apply(f,active.particles)
    tireFX.apply(f)
   }
   pipe.render();frame++
   if(canvas.style.visibility==='hidden')canvas.style.visibility=''
  },
  status:()=>pending?'Preparing buffers':warm,
  info:()=>({...hardware,frame,settings:active,sparks:fx?.info(),traces:tireFX.info(),memory:{...renderer.info.memory},drawCalls:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles,warm,pending})
 }
}
