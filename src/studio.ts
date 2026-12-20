import * as T from 'three/webgpu'
import {pass} from 'three/tsl'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import type {Sedan} from './assets'
import type {Snapshot} from './contracts'
import {contactPatch,lightBox} from './lighting'
import {timeline} from './timeline'
import {strake} from './art/vehicles/spec'
import './studio.css'

const views:Record<string,number[]>={
 hero:[-5.6,2.6,-8.4,26],tail:[-5.6,2.6,8.4,26],profile:[-9,.73,0,0,5.7],right:[9,.73,0,0,5.7],
 front:[0,.73,-10,0,3.6],rear:[0,.73,10,0,3.6],overhead:[0,10,0,0,6.65],floor:[0,-10,0,0,6.65],
 port:[-8.2,1.45,-6.4,20.5],stern:[-8.2,1.45,6.4,20.5],
 detail:[-2.1,1.15,-3.1,38],arch:[-2.4,.75,-1.6,38],impact:[5.6,3.3,-8.4,22]
}
export async function workshop(model:Sedan){
 const canvas=document.querySelector('canvas')!
 const renderer=new T.WebGPURenderer({canvas,antialias:true})
 await renderer.init()
 const backend=(renderer.backend as unknown as {isWebGPUBackend?:boolean}).isWebGPUBackend?'WebGPU':'WebGL2 fallback'
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.NeutralToneMapping
 renderer.setPixelRatio(1)
 const scene=new T.Scene()
 scene.background=new T.Color(0xc9b6aa)
 scene.fog=new T.FogExp2(0xc9b6aa,.013)
 scene.environment=lightBox(renderer,true)
 scene.environmentIntensity=.68
 const key=new T.DirectionalLight(0xfff5e8,1.75)
 key.position.set(-3,6,-4)
 key.castShadow=true
 Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.2,far:16})
 key.shadow.mapSize.set(2048,2048)
 key.shadow.normalBias=.008
 key.shadow.bias=-.00025
 key.shadow.radius=4
 const fill=new T.DirectionalLight(0xd4e9ff,1.15)
 const bounce=new T.DirectionalLight(0xf7ecde,2.4)
 bounce.position.set(-2,-5,-2)
 scene.add(bounce)
 fill.position.set(1,2,3)
 const floor=new T.Mesh(new T.PlaneGeometry(360,360),new T.MeshStandardNodeMaterial({color:0xa2948b,roughness:.7}))
 floor.rotation.x=-Math.PI/2
 floor.position.y=-.007
 floor.receiveShadow=true
 const shade=contactPatch()
 const grid=new T.GridHelper(10,20,0xf06025,0x7e8186)
 const axes=new T.AxesHelper(3)
 grid.visible=axes.visible=false
 const anchor=new T.Group()
 anchor.add(model.root)
 if(model.debris)anchor.add(model.debris)
 scene.add(key,fill,new T.HemisphereLight(0xe6f4ff,0xbab1a7,.46),anchor,floor,shade,grid,axes)
 const originals=new Map<T.Mesh,T.Material|T.Material[]>()
 const clay=new T.MeshStandardNodeMaterial({color:0x9fa4a7,roughness:.42,side:T.DoubleSide})
 const wire=new T.MeshBasicNodeMaterial({wireframe:true,color:0x183544})
 model.root.traverse(o=>{if(o instanceof T.Mesh){originals.set(o,o.material);o.castShadow=true;o.receiveShadow=true}})
 const dims=new T.Box3()
 model.root.updateMatrixWorld(true)
 model.root.traverseVisible(o=>{if(o instanceof T.Mesh)dims.expandByObject(o,true)})
 const size=dims.getSize(new T.Vector3())
 const bounds=new T.Box3Helper(dims,0xee4512)
 bounds.visible=false
 scene.add(bounds)
 let camera:T.PerspectiveCamera|T.OrthographicCamera,ctrl:OrbitControls,pipeline:T.RenderPipeline
 let chosen='hero',stamp=0,probe=0
 const ui=document.createElement('section')
 ui.id='lab'
 ui.innerHTML=`<header><a href="./">VRAKE</a> <b>STRΛKE S4</b>  /  ${model.revision} <small>${backend}　·　${[size.z,size.x,size.y].map(v=>v.toFixed(3)).join(' × ')} m　/　FULL ENVELOPE</small></header>
 <nav>${Object.keys(views).map(name=>'<button>'+name+'</button>').join('')}</nav>
 <aside><label>Finish <select id="mat"><option>Paint</option><option>Clay</option><option>Wireframe</option></select></label>
 <label><input type="checkbox" id="dimension"> Axes & bounds</label><label><input type="checkbox" id="cab"> Taxi</label>
 <details><summary>Parts</summary><div id="parts"><label><input type="checkbox" id="explode"> Exploded view</label></div></details>
 <label>Crush <input type="range" id="probe" min="0" max="100" value="0"></label>
 <label>Steer <input type="range" id="steer" min="-58" max="58" value="0"></label>
 <label>Travel <input type="range" id="travel" min="-12" max="12" value="0"></label>
 <button id="clear">Reset</button></aside><strong id="lab-label"></strong>`
 document.body.append(ui)
 const get=(id:string)=>ui.querySelector<HTMLInputElement>('#'+id)!
 const label=(text:string)=>ui.querySelector('strong')!.textContent=text
 const paint=()=>{
  for(const [mesh,material] of originals) mesh.material=get('mat').value==='Wireframe'?wire:get('mat').value==='Clay'?clay:material
 }
 get('mat').onchange=paint
 get('dimension').onchange=()=>{axes.visible=grid.visible=bounds.visible=get('dimension').checked}
 get('cab').onchange=()=>{
  model.taxi(get('cab').checked)
  dims.makeEmpty()
  model.root.traverseVisible(o=>{if(o instanceof T.Mesh)dims.expandByObject(o,true)})
  dims.getSize(size)
  ui.querySelector('small')!.textContent=backend+' · '+[size.z,size.x,size.y].map(n=>n.toFixed(3)).join(' × ')+' m / FULL ENVELOPE'
 }
 const reset=()=>location.reload()
 get('clear').onclick=reset
 const rest=new Map<T.Object3D,T.Vector3>()
 for(const child of model.parts.chassis_visual.children)rest.set(child,child.position.clone())
 get('explode').onchange=()=>{
  const spread=get('explode').checked
  for(const [o,origin] of rest){
   o.position.copy(origin)
   if(!spread)continue
   if(/roof|taxi|glass/.test(o.name))o.position.y+=.48
   else if(o.name==='underbody')o.position.y-=.38
   else if(/hood|trunk/.test(o.name))o.position.y+=.24
   else if(/bumper|lamp/.test(o.name))o.position.z+=Math.sign(origin.z)*.44
   else if(/door|fender/.test(o.name))o.position.x+=Math.sign(origin.x)*.56
  }
  if(spread){
   floor.visible=shade.visible=false
   ctrl.target.set(0,.82,0);camera.position.set(-7.7,4,-9.6)
   ctrl.update()
  }else select(chosen)
 }
 for(const [name,obj] of Object.entries(model.parts)){
  const row=document.createElement('label')
  const checkbox=document.createElement('input')
  checkbox.type='checkbox';checkbox.checked=obj.visible
  checkbox.onchange=()=>obj.visible=checkbox.checked
  row.append(checkbox,document.createTextNode(name))
  get('parts').append(row)
 }
 const pose=()=>{
  floor.visible=shade.visible=+get('travel').value>=0&&!['floor','front','rear','profile','right'].includes(chosen)
  probe=+get('probe').value/100
  for(const k of ['fl','fr','rl','rr']){
   const obj=model.parts['wheel_pose_'+k]??model.root.getObjectByName('wheel_pose_'+k)
   if(obj){obj.position.y=strake.tireRadius+ +get('travel').value/100;if(k[0]==='f')obj.rotation.y=+get('steer').value/100}
  }
  model.probe(probe)
  label(probe?'AUTHORED_DEFORMATION — NO PHYSICS   ·   '+Math.round(100*probe)+'%':'BROWSER_ASSET   /   STUDIO 02')
 }
 for(const k of ['steer','travel','probe'])get(k).oninput=pose
 label('BROWSER_ASSET   /   STUDIO 02')
 const select=(name:string)=>{
  chosen=name
  bounce.visible=name==='floor'
  ctrl?.dispose();pipeline?.dispose()
  const [x,y,z,fov,span]=views[name]
  const a=innerWidth/innerHeight,h=(span||1)/(name==='overhead'||name==='floor'?Math.min(1,a*2):Math.min(2.15,a))
  camera=fov?new T.PerspectiveCamera(fov*Math.max(1,1.36/a),a,.03,180):new T.OrthographicCamera(-h*a/2,h*a/2,h/2,-h/2,.1,100)
  camera.position.set(x,y,z)
  if(x===0&&z===0)camera.up.set(0,0,y>0?-1:1)
  ctrl=new OrbitControls(camera,canvas)
  ctrl.target.set(0,.73,0)
  if(name==='detail')ctrl.target.set(-.61,.58,-1.92)
  if(name==='arch')ctrl.target.set(-.81,.4,-1.35)
  ctrl.update()
  floor.visible=shade.visible=Number(get('travel')?.value??0)>=0&&!['floor','front','rear','profile','right'].includes(name)
  renderer.setSize(innerWidth,innerHeight)
  pipeline=new T.RenderPipeline(renderer)
  pipeline.outputNode=pass(scene,camera).getTextureNode()
  ui.querySelectorAll('nav button').forEach(el=>el.classList.toggle('on',el.textContent===name))
 }
 ui.querySelectorAll('nav button').forEach(el=>el.addEventListener('click',()=>select(el.textContent!)))
 const params=new URLSearchParams(location.search)
 const view=params.get('view')||'hero'
 select(Object.hasOwn(views,view)?view:'hero')
 window.onresize=()=>select(chosen)
 document.querySelector('#boot')?.remove()
 const study={
  select,
  facts:()=>({stamp,view:chosen,revision:model.revision,backend:backend,size,meshCount:originals.size,parts:Object.keys(model.parts),camera:{p:camera.position,target:ctrl.target,projection:camera.projectionMatrix.toArray()},lighting:'studio-02',viewport:[innerWidth,innerHeight],dpr:1,probe}),
  replay:(frame:Snapshot)=>{
   model.apply(frame.car)
   anchor.quaternion.copy(model.root.quaternion).invert()
   anchor.position.copy(model.root.position).applyQuaternion(anchor.quaternion).negate()
   label('PHYSICS_CAPTURE   /   tick '+frame.hud.tick+'   ·   '+frame.car.damage.map(x=>Math.round(x*100)+'%').join('   '))
  }
 }
 Object.assign(window,{study})
 if(params.has('hits')){
  const {inspection}=await import('./inspection')
  inspection(ui,study)
 }else if(params.has('impact'))void timeline(ui,anchor,study.replay)
 else{
  const link=document.createElement('a')
  link.href='?workshop&impact&view=impact'
  link.textContent='Impact ↗'
  link.style.cssText='font:700 13px system-ui;color:white;letter-spacing:0;border:none;padding:6px'
  ui.querySelector('aside')!.append(link)
  const lab=link.cloneNode() as HTMLAnchorElement
  lab.href='?workshop&hits'
  lab.textContent='Compare hits ↗'
  ui.querySelector('aside')!.append(lab)
 }
 renderer.setAnimationLoop(()=>{ctrl.update();pipeline.render();stamp++})
}
