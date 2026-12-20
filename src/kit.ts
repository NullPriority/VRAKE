import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {pass} from 'three/tsl'
import {createModuleShowcase} from './art/world/showcase'
import {lightBox} from './lighting'

export async function kit(){
 const canvas=document.querySelector('canvas')!
 const r=new T.WebGPURenderer({canvas,antialias:true})
 await r.init()
 r.setPixelRatio(Math.min(1.5,devicePixelRatio))
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NeutralToneMapping
 const scene=new T.Scene(),model=createModuleShowcase()
 scene.background=new T.Color(0x132e3c)
 scene.environment=lightBox(r);scene.environmentIntensity=.58
 const key=new T.DirectionalLight(0xffe6bf,2.65)
 key.position.set(-46,90,-40);key.castShadow=true
 Object.assign(key.shadow.camera,{top:80,bottom:-80,left:-80,right:80,near:.5,far:220})
 key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.04; key.shadow.mapSize.setScalar(2048)
 const ground=new T.Mesh(new T.PlaneGeometry(1400,1400),new T.MeshStandardNodeMaterial({color:0x153641,roughness:1}))
 ground.rotation.x=-Math.PI/2;ground.position.y=-5;ground.receiveShadow=true
 scene.add(new T.HemisphereLight(0xe9fcff,0xdeb987,1.1),key,ground,model)
 const grid=new T.GridHelper(270,54,0x477486,0x345969)
 grid.position.y=-4.995;scene.add(grid)
 const cam=new T.OrthographicCamera(-100,100,80,-80,.1,700)
 const orbit=new OrbitControls(cam,canvas)
 orbit.enableDamping=true;orbit.maxPolarAngle=Math.PI*.46;orbit.maxZoom=4;orbit.minZoom=.64
 const modules=model.children.filter(o=>o.userData.kit)
 const ui=document.createElement('section')
 ui.id='assembly'
 ui.innerHTML=`<style>body{overflow:hidden}#assembly{position:fixed;inset:0;color:#fff4d7;font:600 14px system-ui;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between}#assembly header,#assembly footer{display:flex;gap:15px;align-items:center;flex-wrap:wrap;background:#071b28d9;padding:16px 3vw;pointer-events:auto}#assembly a{color:inherit;font:italic 1000 26px Arial;text-decoration:none;letter-spacing:-2px;margin-right:.45em;border-right:3px solid #ff7127;padding-right:.6em}#assembly b{font-size:1.2em}#assembly article{position:absolute;right:3vw;top:12vh;text-align:right;background:#0b2539e0;padding:14px;min-width:138px;border-top:3px solid #ff7127}#assembly article span{display:block;letter-spacing:.07em;margin-top:8px;text-transform:uppercase;font:600 13px system-ui;color:#9ee7d5}#assembly button,#assembly select{appearance:none;border:none;font:inherit;color:#112733;background:#f9edd6;cursor:pointer;border-radius:2px;padding:8px 16px}#assembly button:hover{background:#ff713b}#assembly footer{justify-content:center}#assembly #assembled{margin-left:auto;color:#54e2c7}@media(max-width:700px){#assembly header,#assembly footer{font-size:11px;gap:5px;padding:9px}#assembly article{top:20%;min-width:100px;padding:8px}}</style>
 <header><a href="./">VRAKE</a><b>Tidebreak street kit</b><span id="assembled">${modules.length} sections　/　${model.userData.connections.length} joins</span><button id="plan">Plan view</button><button id="isometric">Reset view</button></header>
 <article><b id="part"></b><span id="shape"></span><span id="count"></span></article>
 <footer><span style="color:#49e2cc">━ Connected</span><span style="color:#ff8f42">━ Open end</span><select aria-label="Module"></select><button id="separate">Separate pieces</button><span>Drag to orbit · Scroll to zoom</span></footer>`
 document.body.append(ui)
 const select=ui.querySelector('select')!
 const highlights: T.Box3Helper[]=[]
 let expanded=false
 const offsets=modules.map((part,i)=>{
  select.add(new Option(part.userData.kit.label,String(i)))
  const box=new T.Box3().setFromObject(part,true)
  const p=box.getCenter(new T.Vector3())
  const lines=new T.Box3Helper(box,0xffb572)
  lines.visible=false;scene.add(lines);highlights.push(lines)
  return {origin:part.position.clone(),delta:new T.Vector3(p.x*.24,1.3,(p.z-6)*.27)}
 })
 const update=(id:number)=>{
  const info=modules[id].userData.kit
  select.value=String(id)
  ui.querySelector('#part')!.textContent=info.label
  ui.querySelector('#shape')!.textContent=info.zone+' / '+info.kind
  ui.querySelector('#count')!.textContent=info.ports+' connectors · '+info.risk
  highlights.forEach((line,i)=>line.visible=i===id)
 }
 select.onchange=()=>update(+select.value)
 ui.querySelector<HTMLButtonElement>('#separate')!.onclick=e=>{
  expanded=!expanded
  ;(e.currentTarget as HTMLButtonElement).textContent=expanded?'Join pieces':'Separate pieces'
  model.children.filter(o=>!o.userData.kit).forEach(o=>o.visible=!expanded)
  modules.forEach((p,i)=>{
   p.position.copy(offsets[i].origin).addScaledVector(offsets[i].delta,expanded?1:0)
   p.updateMatrixWorld(true)
   highlights[i].box.setFromObject(p,true)
  })
 }
 const reset=(plan=false)=>{
  orbit.enableDamping=false
  cam.position.set(plan?0:64,plan?140:93,plan?.01:105)
  cam.zoom=plan?.90:1;orbit.target.set(0,2,1);orbit.update()
  cam.updateProjectionMatrix()
  orbit.enableDamping=true
 }
 ui.querySelector<HTMLButtonElement>('#plan')!.onclick=()=>reset(true)
 ui.querySelector<HTMLButtonElement>('#isometric')!.onclick=()=>reset()
 const ray=new T.Raycaster(),mouse=new T.Vector2(),down=new T.Vector2()
 canvas.onpointerdown=e=>down.set(e.clientX,e.clientY)
 canvas.onpointerup=e=>{
  if(mouse.set(e.clientX,e.clientY).distanceTo(down)>5)return
  ray.setFromCamera(mouse.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),cam)
  let obj:T.Object3D|null=ray.intersectObjects(modules,true)[0]?.object??null
  while(obj&&!obj.userData.kit)obj=obj.parent
  if(obj)update(modules.indexOf(obj))
 }
 function size(){
  r.setSize(innerWidth,innerHeight)
  const a=innerWidth/innerHeight,span=Math.max(60,84/a)
  Object.assign(cam,{top:span,bottom:-span,left:-span*a,right:span*a});cam.updateProjectionMatrix()
 }
 size();window.onresize=size;reset();update(0)
 const pipe=new T.RenderPipeline(r)
 pipe.outputNode=pass(scene,cam).getTextureNode()
 document.querySelector('#boot')?.remove()
 const cycle=(d:number)=>update((+select.value+d+modules.length)%modules.length)
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape')location.assign('./')
  if(e.target===select)return
  if(e.key==='ArrowRight')cycle(1)
  if(e.key==='ArrowLeft')cycle(-1)
 })
 let mask=-1
 r.setAnimationLoop(()=>{
  const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected&&p.mapping==='standard')
  if(pad){
   const next=pad.buttons.reduce((m,b,i)=>b.pressed?m|(1<<i):m,0)
   const edge=next&~mask
   if(edge&1)ui.querySelector<HTMLButtonElement>('#separate')!.click()
   if(edge&2)location.assign('./')
   if(edge&4)reset(true)
   if(edge&8)reset()
   if(edge&(1<<14))cycle(-1)
   if(edge&(1<<15))cycle(1)
   mask=next
  }else mask=-1
  orbit.update();pipe.render()
 })
}

