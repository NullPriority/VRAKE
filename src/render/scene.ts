import * as T from 'three/webgpu'
import {pass,uniform,vec2,vec3,vec4,mix,luminance,screenUV,attribute,Fn,If,uv} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {atmosphere} from './coast'
import type {Chase} from '../camera'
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
 sun.shadow.normalBias=.025;sun.shadow.bias=-.0001;sun.shadow.radius=2.15
 Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:2,far:182})
 sun.shadow.camera.updateProjectionMatrix()
 const ambient=new T.HemisphereLight(0xaccfff,0xffad74,.82)
 const rim=new T.DirectionalLight(0xbae7ff,.46)
 rim.position.set(1,.74,-1)
 scene.add(ambient,rim,sun,sun.target)
 const coast=atmosphere(renderer,scene)
 const contrast=uniform(1),sat=uniform(1),falloff=uniform(.08),lamp=uniform(1)
 const pipe=new T.RenderPipeline(renderer)
 const scenePass=pass(scene,camera),beauty=scenePass.getTextureNode()
 // GTAO reconstructs view-space normals from depth when given a null normal input in r187.
 const contact=webgpu?ao(scenePass.getTextureNode('depth'),null as unknown as T.Node,camera):null
 if(contact){
  contact.samples.value=12;contact.radius.value=.88;contact.thickness.value=.68
  contact.resolutionScale=.5
 }
 const contactGain=uniform(0),strength=uniform(0),gate=uniform(false)
 const vanishing=uniform(new T.Vector2(.5,.5)),sweep=uniform(0),streak=uniform(0)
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
  }).ElseIf(gate,()=>{
   // Peripheral streaks preserve the focal zone. Use actual velocity, yaw and exit boost.
   const direction=uv().sub(vanishing)
   const spread=direction.mul(vec2(1,.68)).length().smoothstep(.17,.57)
   const skew=vec2(sweep.mul(.007),0)
   const step=direction.mul(strength).add(skew).mul(spread)
   const samples=beauty.rgb.toVar()
   for(let i=1;i<=8;i++)samples.addAssign(beauty.sample(uv().sub(step.mul(i/8))).rgb)
   rgb.assign(mix(beauty.rgb,samples.div(9),spread.mul(.86)))
  })
  return rgb
 })()
 const base=(contact?focus.mul(mix(1,contact.getTextureNode().r,contactGain)):focus).add(glow.rgb)
 const lum=luminance(base)
 const balance=mix(vec3(.87,.97,1.10),vec3(1.045,1.01,.968),lum.smoothstep(.016,.59))
 const rgb=mix(lum,base,sat).sub(.18).mul(contrast).add(.18).max(0).mul(balance).add(vec3(.003,.006,.009))
 const edge=screenUV.sub(.5).length().smoothstep(.18,.73)
 pipe.outputNode=vec4(rgb.mul(edge.mul(falloff.add(streak)).oneMinus()).max(0),1)
 const mats=new Set<T.MeshStandardNodeMaterial>()
 const fx=webgpu?sparks(renderer,scene):null
 const tireFX=traces(scene,camera)
 const sunDir=new T.Vector3(),sunX=new T.Vector3(),sunY=new T.Vector3(),axisY=new T.Vector3(0,1,0),trackAhead=new T.Vector3()
 let active={...daylight},resize=0,frame=0,warm='Loading',pending=false
 const res=()=>{
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,active.dpr)*active.scale)
  renderer.setSize(innerWidth,innerHeight)
  const radius=Math.min(innerWidth,innerHeight)*.005
  raster.value.set(radius/innerWidth,radius/innerHeight)
  glow.setResolutionScale(active.effects)
  const pixels=[0,1536,3072,4096][active.shadows]
  if(contact)contact.resolutionScale=active.shadows===1?.35:active.shadows===3?.75:.5
  sun.shadow.mapSize.set(pixels,pixels)
  pending=false
 }
 window.addEventListener('resize',res)
 function apply(s:Settings){
  renderer.toneMappingExposure=2**s.exposure
  sunDir.setFromSphericalCoords(92,(90-s.elevation)*Math.PI/180,s.azimuth*Math.PI/180)
  sunX.crossVectors(axisY,sunDir).normalize()
  sunY.crossVectors(sunDir,sunX).normalize()
  sun.color.set(0xbadfff).lerp(new T.Color(0xfff7e7),Math.min(1,s.warmth+1)).lerp(new T.Color(0xffaf69),Math.max(0,s.warmth))
  sun.intensity=3.32*s.key
  ambient.intensity=.58*s.fill
  rim.intensity=.31*s.fill
  scene.environmentIntensity=.61*s.fill
  coast.apply(s,sunDir)
  contactGain.value=s.occlusion
  sat.value=s.saturation;contrast.value=s.contrast;falloff.value=s.vignette
  glow.strength.value=s.bloom;glow.radius.value=s.radius;glow.threshold.value=s.threshold;lamp.value=s.lamps
  for(const m of mats){
   // Use the same coast probe with extra bounce on the car so it remains legible beneath bridges.
   m.envMap=scene.environment
   m.envMapIntensity=.98*s.fill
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
 let mounted:Track|undefined
 return {
  apply,hardware,
  track(t:Track){
   if(mounted===t){
    fx?.reset();tireFX.reset()
    return
   }
   mounted=t
   mats.clear()
   scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material
    if(!(m instanceof T.MeshStandardNodeMaterial)||!m.userData.vrake||mats.has(m))return
    if(o.geometry.getAttribute('finish')){
     const lift=m.userData.vrake==='paint'?.072:.024
     m.emissiveNode=attribute('finish','vec3').z.mul(lamp).add(lift).mul(attribute('color','vec3'))
    }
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
  draw(f:Snapshot|null,title:boolean,lens:Chase['lens']){
   portrait.value=title
   strength.value=active.rush*(.049*lens.rush+.035*lens.boost)
   sweep.value=lens.yaw*active.rush
   gate.value=!title&&strength.value>.00025
   streak.value=lens.boost*.12+lens.rush*.06
   vanishing.value.copy(lens.projection)
   if(f){
    coast.update(f.hud.tick/120)
    const target=sun.target.position.copy(f.car.p)
    trackAhead.set(f.car.v.x,0,f.car.v.z)
    target.addScaledVector(trackAhead,Math.min(.54,19/Math.max(1,trackAhead.length())))
    // Whole texels in light space suppress crawling as the camera advances.
    const pixel=84/sun.shadow.mapSize.width
    for(const axis of [sunX,sunY]){
     const distance=target.dot(axis)
     target.addScaledVector(axis,pixel*Math.round(distance/pixel)-distance)
    }
    sun.position.copy(sun.target.position).add(sunDir)
    fx?.apply(f,active.particles)
    tireFX.apply(f,active)
   }
   pipe.render();frame++
   if(canvas.style.visibility==='hidden')canvas.style.visibility=''
  },
  status:()=>pending?'Preparing buffers':warm,
  info:()=>({...hardware,frame,settings:active,sparks:fx?.info(),traces:tireFX.info(),speedEffect:strength.value,memory:{...renderer.info.memory},drawCalls:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles,warm,pending})
 }
}
