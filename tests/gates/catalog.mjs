import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'

const out='docs/work/evidence/gates15'
await mkdir(out,{recursive:true})
const server=await createServer({
 cacheDir:'node_modules/.vite-gates',
 server:{port:5298,host:'127.0.0.1',open:false,hmr:false},
 plugins:[{name:'screens',configureServer(vite){
  vite.middlewares.use('/VRAKE/screen.html',(_,res)=>{
   res.setHeader('Content-Type','text/html')
   res.end('<link rel="icon" href="data:,"><style>body{margin:0;background:#102436;display:grid;grid-template-columns:1fr 1fr 1fr;align-content:start;gap:2px}canvas{display:block;width:100%}</style><body></body>')
  })
 }}]
})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']})
 const p=await browser.newPage({viewport:{width:1536,height:930}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:5298/VRAKE/screen.html')
 const log=await p.evaluate(async()=>{
  const T=await import('/VRAKE/node_modules/.vite-gates/deps/three_webgpu.js')
  const {streetArt,bake,makeShapes}=await import('/VRAKE/src/chaos/art.ts')
  const {Scatter}=await import('/VRAKE/src/chaos/scatter.ts')
  const r=new T.WebGPURenderer({antialias:true})
  await r.init()
  if(!r.backend.isWebGPUBackend)throw Error('WebGPU required')
  r.setSize(812,650)
  const scene=new T.Scene(),sky=0x94b2be
  r.setClearColor(sky)
  const sun=new T.DirectionalLight(0xffecc4,2.7)
  sun.position.set(3,7,5)
  const rim=new T.DirectionalLight(0x87eaff,2.2)
  rim.position.set(-4,1,-3)
  scene.add(sun,rim,new T.HemisphereLight(0xf1ffff,0xe7b3ad,1.45))
  const shapes=makeShapes()
  const props=['hotdog','fruit','news','meter','bench','sign','bin','planter','tree','pole','hedge','fence','shutter']

  const ground=new T.Mesh(new T.PlaneGeometry(1000,1000),new T.MeshStandardNodeMaterial({color:0x426275}))
  ground.rotation.x=-Math.PI*.5
  scene.add(ground)
  const log=[]
  const group=new T.Group();scene.add(group)
  const scatter=new Scatter(group)
  for(const kind of props){
   const geo=bake(streetArt(kind),shapes)
   log.push({kind,triangles:geo.index.count/3})
   scatter.sync([{kind,id:'panel/2',x:0,y:0,z:0,r:1,yaw:0}],[])
   scatter.update(0,{p:{x:0,z:0}},[],0)
   const a=geo.boundingBox,size=a.getSize(new T.Vector3())
   const center=a.getCenter(new T.Vector3())
   const h=Math.max(size.x*.89+size.z*.34,size.y*1.26)/2
   const cam=new T.OrthographicCamera(-h*1.25,h*1.25,h,-h,.02,100)
   cam.position.set(-3.6,2.7,8.5).add(center)
   cam.lookAt(center)
   await new Promise(ok=>requestAnimationFrame(ok))
   r.render(scene,cam)
   const image=document.createElement('canvas')
   image.width=812;image.height=650
   const ctx=image.getContext('2d')
   ctx.drawImage(r.domElement,0,0)
   ctx.fillStyle='#fff7d2';ctx.font='bold 25px system-ui'
   ctx.fillText(kind.toUpperCase(),22,617)
   document.body.append(image)

   geo.dispose()
  }
  return log
 })
 const id=process.argv[2]??'portfolio'
 for(const [part,y,h] of [['market',0,407],['street',409,817],['tall',1228,819]]){
  await p.screenshot({path:out+'/'+id+'-'+part+'.jpg',clip:{x:0,y,width:1536,height:h},quality:96,fullPage:true})
 }
 if(errors.length)throw Error(errors.join(', '))
 await writeFile(out+'/'+id+'.json',JSON.stringify(log,null,2))
}finally{await browser?.close();await server.close()}
