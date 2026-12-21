import {tracePhase,endTrace} from '../dev/flame'
import * as T from 'three/webgpu'
import {pass,uniform,float,vec2,vec3,vec4,mix,luminance,screenUV,attribute,Fn,If,uv} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {atmosphere} from './coast'
import {sunDirection} from './daylight'
import type {Chase} from '../camera'
import {type Settings,daylight} from '../dev/graphics/settings'
import {sparks} from './sparks'
import {traces} from './traces'
import {weather} from './weather'
import type {Snapshot,Track} from '../contracts'

function fields(source?:object){
 const result:Record<string,unknown>={}
 if(source)for(const [k,value] of Object.entries(Object.getOwnPropertyDescriptors(Object.getPrototypeOf(source)))){
  if(value.get)result[k]=Reflect.get(source,k)
 }
 return result
}
function renderTimings(){
 const buffer=new Float32Array(4096)
 let cursor=0
 return {
  clear(){cursor=0},
  add(ms:number){buffer[cursor++%buffer.length]=ms},
  report(){
   const values=buffer.slice(0,Math.min(buffer.length,cursor)).sort()
   const q=(f:number)=>values[Math.floor((values.length-1)*f)]??null
   return {samples:values.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
  }
 }
}
export async function setScene(scene:T.Scene,camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,report:(s:string)=>void,phone=false){
 const cost=renderTimings()
 const renderer=new T.WebGPURenderer({canvas,antialias:!phone,powerPreference:'high-performance'})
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
 sun.shadow.normalBias=.025;sun.shadow.bias=-.000065;sun.shadow.radius=1.68
 Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:2,far:300})
 sun.shadow.camera.updateProjectionMatrix()
 const ambient=new T.HemisphereLight(0x9dcfff,0xe6a778,.82)
 const rim=new T.DirectionalLight(0xb3d8ff,.46)
 rim.position.set(-1,.54,.74)
 scene.add(ambient,rim,sun,sun.target)
 const coast=atmosphere(renderer,scene)
 const contrast=uniform(1),sat=uniform(1),falloff=uniform(.08),lamp=uniform(1)
 const pipe=new T.RenderPipeline(renderer)
 const scenePass=pass(scene,camera),beauty=scenePass.getTextureNode()
 // GTAO reconstructs view-space normals from depth when given a null normal input in r187.
 const contact=webgpu?ao(scenePass.getTextureNode('depth'),null as unknown as T.Node,camera):null
 if(contact){
  contact.samples.value=9;contact.radius.value=.88;contact.thickness.value=.68
  contact.resolutionScale=.45
 }
 const contactGain=uniform(0),strength=uniform(0),gate=uniform(false)
 const vanishing=uniform(new T.Vector2(.5,.5)),sweep=uniform(0),streak=uniform(0)
 const glow=bloom(beauty,.1,.2,1.3)
 const portrait=uniform(false),raster=uniform(new T.Vector2()),closeup=uniform(0),defocus=uniform(1)
 const scatter=uniform(0),sunScreen=uniform(new T.Vector2()),ratio=uniform(new T.Vector2(1,1))
 const projection=new T.Vector3(),dir=new T.Vector3()
 const focus=Fn(()=>{
  const rgb=beauty.rgb.toVar()
  // The title camera uses a restrained, depth-weighted disk filter behind the car.
  // The chase view bypasses it completely to keep the road legible.
  If(portrait,()=>{
   const far=scenePass.getViewZNode().negate().smoothstep(closeup.mul(-5.4).add(11.3),closeup.mul(-3).add(18)).mul(defocus)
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
   // Keep tires, landing marks and apexes legible. Carry shoulder detail
   // outward from projected travel, with an asymmetric pull during yaw.
   const spread=direction.mul(vec2(1,.72)).length().smoothstep(.18,.525)
   const skew=vec2(sweep.mul(.016),sweep.mul(direction.x).mul(-.006))
   const step=direction.mul(strength).add(skew).mul(spread)
   const samples=beauty.rgb.toVar()
   for(let i=1;i<=6;i++)samples.addAssign(beauty.sample(uv().sub(step.mul(i/6))).rgb)
   const swept=samples.div(7)
   const glint=swept.sub(beauty.rgb).max(0).mul(streak.mul(.73))
   rgb.assign(mix(beauty.rgb,swept.add(glint),spread.mul(.87)))
  })
  return rgb
 })()
 const depth=scenePass.getTextureNode('depth')
 const rays=Fn(()=>{
  const radiance=vec3(0).toVar()
  // Seven depth taps integrate visible sky toward the projected sun. Occluding roofs
  // and foliage interrupt shafts, and nearby subjects keep their silhouette contrast.
  If(scatter.greaterThan(.001),()=>{
   const delta=sunScreen.sub(uv())
   const r=delta.mul(ratio).length()
   const sum=float(0).toVar()
   for(let i=1;i<=7;i++){
    const sample=uv().add(delta.mul(.104*i))
    sum.addAssign(depth.sample(sample).r.smoothstep(.99934,.99996).mul(1-i*.066))
   }
   const exposed=depth.sample(sunScreen).r.smoothstep(.99914,.99997)
   const veil=sum.mul(.185).mul(depth.r.smoothstep(.99,1)).mul(r.smoothstep(.02,.66).oneMinus())
   const broad=r.mul(-3.65).exp().mul(veil).mul(.116)
   const aureole=r.mul(-9).exp().mul(exposed).mul(.22)
   const horizontal=delta.abs().mul(vec2(6,181)).length().negate().exp().mul(exposed).mul(.13)
   radiance.assign(vec3(1,.57,.255).mul(broad.add(aureole).add(horizontal)).mul(scatter))
  })
  return radiance
 })()
 const base=(contact?focus.mul(mix(1,contact.getTextureNode().r,contactGain)):focus).add(glow.rgb).add(rays)
 const lum=luminance(base)
 const balance=mix(vec3(.87,.97,1.10),vec3(1.045,1.01,.968),lum.smoothstep(.016,.59))
 const rgb=mix(lum,base,sat).sub(.18).mul(contrast).add(.18).max(0).mul(balance).add(vec3(.003,.006,.009))
 const edge=screenUV.sub(.5).length().smoothstep(.18,.73)
 pipe.outputNode=vec4(rgb.mul(edge.mul(falloff.add(streak)).oneMinus()).max(0),1)
 const mats=new Set<T.MeshStandardNodeMaterial>()
 const fx=webgpu?sparks(renderer,scene):null
 const tireFX=traces(scene,camera)
 const air=weather(scene,camera,phone)
 const sunDir=new T.Vector3(),sunX=new T.Vector3(),sunY=new T.Vector3(),axisY=new T.Vector3(0,1,0),trackAhead=new T.Vector3()
 let active={...daylight},resize=0,frame=0,warm='Loading',pending=false
 const res=()=>{
  const budget=phone?960*600:active.shadows===3?3840*2160:webgpu?2560*1440:1600*900
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,active.dpr,Math.sqrt(budget/(innerWidth*innerHeight)))*active.scale)
  renderer.setSize(innerWidth,innerHeight)
  const radius=Math.min(innerWidth,innerHeight)*.005
  raster.value.set(radius/innerWidth,radius/innerHeight)
  glow.setResolutionScale(phone?Math.min(.35,active.effects):active.effects)
  const pixels=phone?[0,512,1024,1536][active.shadows]:webgpu?[0,1536,2560,4096][active.shadows]:[0,1024,2048,3072][active.shadows]
  if(contact)contact.resolutionScale=phone?.25:active.shadows===1?.325:active.shadows===3?.75:.45
  sun.shadow.mapSize.set(pixels,pixels)
  pending=false
 }
 window.addEventListener('resize',res)
 let mounted:Track|undefined
 function apply(sliders:Settings){
  // Retain F2 response around the local time of day. Never feed these
  // map adjustments back into the saved preset or the simulation.
  const season=mounted?.endless?mounted.theme:'city'
  const snow=season==='snow',dirt=season==='dirt'
  const s=snow?{...sliders,elevation:sliders.elevation+11,azimuth:sliders.azimuth-38,
   sky:sliders.sky*.18,warmth:sliders.warmth-.74,clouds:Math.min(.98,.35+sliders.clouds*.91),
   haze:sliders.haze*1.85,key:.75*sliders.key,fill:1.26*sliders.fill,saturation:sliders.saturation*.86,
   exposure:sliders.exposure-.16}:dirt?{...sliders,elevation:sliders.elevation+3,
   azimuth:sliders.azimuth+67,sky:Math.min(.95,sliders.sky+.3),warmth:Math.min(1,sliders.warmth+.24),
   clouds:sliders.clouds*.54,haze:sliders.haze*1.34,contrast:sliders.contrast*1.035}:sliders
  ambient.color.set(snow?0xb4cbee:dirt?0xc1dbff:0x9dcfff)
  ambient.groundColor.set(snow?0xedf3ff:dirt?0xe88855:0xe6a778)
  rim.color.set(snow?0xbde4ff:dirt?0xffdcc7:0xb3d8ff)
  renderer.toneMappingExposure=2**s.exposure
  sunDir.setFromSphericalCoords(150,(90-s.elevation)*Math.PI/180,s.azimuth*Math.PI/180)
  sunX.crossVectors(axisY,sunDir).normalize()
  sunY.crossVectors(sunDir,sunX).normalize()
  sun.color.set(0xbadfff).lerp(new T.Color(0xfff7e7),Math.min(1,s.warmth+1)).lerp(new T.Color(0xffa24e),Math.max(0,s.warmth))
  sun.intensity=(4.4-sunDir.y*.011)*s.key
  ambient.intensity=.73*s.fill
  rim.intensity=.59*s.fill
  scene.environmentIntensity=.68*s.fill
  coast.apply(s,sunDir)
  contactGain.value=s.occlusion
  sat.value=s.saturation;contrast.value=s.contrast;falloff.value=s.vignette
  glow.strength.value=s.bloom;glow.radius.value=s.radius;glow.threshold.value=s.threshold;lamp.value=s.lamps
  for(const m of mats){
   // Use the same coast probe with extra bounce on the car so it remains legible beneath bridges.
   m.envMap=scene.environment
   m.envMapRotation.y=scene.environmentRotation.y
   m.envMapIntensity=1.07*s.fill
   if(m.userData.vrake==='paint'){m.roughness=s.roughness*.35/.32;m.metalness=.35*s.metal}
   if(m.userData.vrake==='paint'&&m instanceof T.MeshPhysicalNodeMaterial)m.clearcoat=s.coat
   if(m.userData.vrake==='glass')m.opacity=s.glass
  }
  if(active.scale!==s.scale||active.dpr!==s.dpr||active.effects!==s.effects||active.shadows!==s.shadows){
   pending=true;clearTimeout(resize);resize=window.setTimeout(res,145)
  }
  active={...sliders}
 }
 res();apply(daylight)
 return {
  apply,hardware,
  track(t:Track){
   cost.clear()
   if(mounted===t){
    fx?.reset();tireFX.reset()
    return
   }
   mounted=t
   air.set(t.endless?t.theme:'city')
   mats.clear()
   scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material
    if(!(m instanceof T.MeshStandardNodeMaterial)||mats.has(m))return
    if(m.name==='Tidebreak streetwear'&&o.geometry.getAttribute('color')){
     // Subtle fabric bounce retains facial planes in the door's shadow.
     m.emissiveNode=attribute('color','vec3').mul(.116)
     mats.add(m)
     return
    }
    if(!m.userData.vrake)return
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
   tireFX.warm();fx?.warm()
   // A sector crossing should not initiate shader compilation or send its first vertex buffers.
   // Prime each mesh on the hidden frame only. Keep authored visibility unchanged.
   const culled:T.Mesh[]=[],hidden:T.Object3D[]=[],empty:T.InstancedMesh[]=[]
   scene.traverse(o=>{
    if(!o.userData.prime)return
    if(!o.visible){hidden.push(o);o.visible=true}
    if(o instanceof T.InstancedMesh&&!o.count){
     empty.push(o)
     o.count=1
    }
   })
   scene.traverseVisible(o=>{
    if(o instanceof T.Mesh&&o.frustumCulled){culled.push(o);o.frustumCulled=false}
   })
   try{
    void renderer.compileAsync(scene,camera).then(()=>warm='Ready').catch(e=>{console.error(e);warm='Compile failed';report('Scene compilation failed. Reload to retry.')})
    pipe.render()
   }finally{
    for(const o of culled)o.frustumCulled=true
    for(const o of hidden)o.visible=false
    for(const o of empty)o.count=0
    tireFX.reset();fx?.reset()
   }
  },
  draw(f:Snapshot|null,title:boolean,lens:Chase['lens'],dt:number){
   tracePhase(5)
   const begin=performance.now()
   closeup.value=lens.service
   defocus.value=title?1:T.MathUtils.smoothstep(lens.service,.18,.9)*.87
   portrait.value=title||defocus.value>.002
   strength.value=active.rush*(.068*lens.rush+.082*lens.boost)
   sweep.value=lens.yaw*active.rush
   gate.value=!title&&strength.value>.00025
   streak.value=active.rush*(lens.boost*.14+lens.rush*.053)
   vanishing.value.copy(lens.projection)
   camera.getWorldDirection(dir)
   const alignment=dir.dot(sunDirection.value)
   scatter.value=0
   if(alignment>.32&&active.bloom>0&&active.shadows>1){
    projection.copy(sunDirection.value).multiplyScalar(900).add(camera.position).project(camera)
    ratio.value.x=camera.aspect
    sunScreen.value.set(projection.x*.5+.5,.5-.5*projection.y)
    const edge=Math.max(Math.abs(projection.x),Math.abs(projection.y))
    scatter.value=(1-T.MathUtils.smoothstep(edge,.84,1.03))*Math.min(1.6,active.bloom*6.25)*active.key
   }
   if(f){
    coast.update(dt)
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
    air.apply(f,active,title)
   }else{
    coast.update(dt)
    sun.target.position.copy(camera.position).addScaledVector(dir,90)
    sun.position.copy(sun.target.position).add(sunDir)
   }
   tracePhase(6)
   pipe.render();frame++
   endTrace(renderer.info.render.drawCalls,renderer.info.render.triangles)
   cost.add(performance.now()-begin)
   if(canvas.style.visibility==='hidden')canvas.style.visibility=''
  },
  status:()=>pending?'Preparing buffers':warm,
  info:()=>({...hardware,frame,settings:active,weather:air.info(),sparks:fx?.info(),traces:tireFX.info(),speedEffect:strength.value,memory:{...renderer.info.memory},drawCalls:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles,buffer:[canvas.width,canvas.height],costMs:cost.report(),warm,pending})
 }
}
