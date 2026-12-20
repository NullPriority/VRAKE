import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'

const out='docs/work/evidence/gates15'
await mkdir(out,{recursive:true})
const server=await createServer({
 cacheDir:'node_modules/.vite-gates',
 server:{port:5297,host:'127.0.0.1',open:false,hmr:false},
 plugins:[{name:'screens',configureServer(vite){
  vite.middlewares.use('/VRAKE/screen.html',(_,res)=>{
   res.setHeader('Content-Type','text/html')
   res.end('<link rel="icon" href="data:,"><style>body{margin:0;background:#102436;display:grid;grid-template-columns:1fr 1fr;gap:2px}canvas{display:block;width:100%}</style><body></body>')
  })
 }}]
})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']})
 const p=await browser.newPage({viewport:{width:1280,height:1024}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:5297/VRAKE/screen.html')
 const log=await p.evaluate(async()=>{
  const T=await import('/VRAKE/node_modules/.vite-gates/deps/three_webgpu.js')
  const {stage}=await import('/VRAKE/src/world/endless.ts')
  const {createEndlessTrack}=await import('/VRAKE/src/world/index.ts')
  const {createDownhill}=await import('/VRAKE/src/art/world/endless.ts')
  const {gates}=await import('/VRAKE/src/urban/gates.ts')
  const {Scatter}=await import('/VRAKE/src/chaos/scatter.ts')
  const {StreetHits}=await import('/VRAKE/src/chaos/contact.ts')
  const r=new T.WebGPURenderer({antialias:true})
  await r.init()
  if(!r.backend.isWebGPUBackend)throw Error('WebGPU required')
  r.setSize(1024,544)
  const scene=new T.Scene(),sky=0xa4cce9
  r.setClearColor(sky)
  scene.fog=new T.Fog(sky,34,225)
  const sun=new T.DirectionalLight(0xffedca,2.3)
  sun.position.set(-8,13,6)
  const world=createDownhill(createEndlessTrack(0))
  scene.add(world.root,sun,new T.HemisphereLight(0xfff5ed,0xbfbeca,1.7))
  const pile=new T.Group()
  scene.add(pile)
  const scatter=new Scatter(pile)
  const s=stage(0)
  const posts=[...gates(s),...gates(stage(1,s.routes[0].nextPickup.x),{index:0,x:0,id:'safe'}).filter(p=>p.kind==='fence')]
  const camera=new T.PerspectiveCamera(58,1024/544,.05,350)
  const rows=[]
  for(const kind of ['shutter','hedge','fence']){
   const batch=posts.filter(p=>p.kind===kind)
   const pos=batch[Math.floor(batch.length/2)]
   const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),pos.yaw)
   const car={p:new T.Vector3().copy(pos),v:new T.Vector3(0,0,-22).applyQuaternion(q),speed:22,q}
   camera.position.set(0,kind==='shutter'?1.68:2.4,kind==='shutter'?8.8:6.8).applyQuaternion(q).add(car.p)
   camera.lookAt(pos.x,pos.y+(kind==='shutter'?1.96:.75),pos.z)
   scatter.sync(batch,[])
   const hits=new StreetHits(batch)
   for(const broken of [false,true]){
    let score=0
    if(broken)score=hits.step(car)
    for(let j=0;j<(broken?10:1);j++)scatter.update(1/60,car,hits.broken,200+j)
    await new Promise(ok=>requestAnimationFrame(ok))
    r.render(scene,camera)
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=544
    canvas.getContext('2d').drawImage(r.domElement,0,0)
    document.body.append(canvas)
    rows.push({kind,score,...scatter.info()})
   }
  }
  return rows
 })
 await p.screenshot({path:out+'/comparison.jpg',quality:95,fullPage:true})
 if(errors.length)throw Error(errors.join(', '))
 await writeFile(out+'/inspection.json',JSON.stringify({scope:'Isolated WebGPU layout and synthetic contact probe',log,errors},null,2))
}finally{await browser?.close();await server.close()}
