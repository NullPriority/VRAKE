// Run from repo root with node tests/drivers/studio.mjs
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
const server=await createServer({
 cacheDir:'node_modules/.vite-drivers',
 server:{host:'127.0.0.1',port:5291,open:false},
 plugins:[{name:'drivers-studio',configureServer(vite){
  vite.middlewares.use('/VRAKE/studio.html',(_req,res)=>{
   res.setHeader('Content-Type','text/html')
   res.end('<link rel=icon href=data:,><style>body{margin:0;background:#142942}img{width:250px;vertical-align:top}</style><body></body>')
  })
 }}]
})
await server.listen()
let browser
try {
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']})
 const p=await browser.newPage({hasTouch:true,viewport:{width:1000,height:500}})
 p.on('console',m=>console.log(m.text()))
 p.on('pageerror',console.log)
 await p.goto('http://127.0.0.1:5291/VRAKE/studio.html')
 await p.exposeFunction('shot',()=>p.screenshot({path:'docs/work/evidence/drivers-r14/lineup.png'}).then(()=>{}))
 await p.exposeFunction('savePortraits',async portraits=>{
  for(const [key,url] of portraits)await writeFile('public/drivers/'+key+'.webp',Buffer.from(url.split(',')[1],'base64'))
 })
 await p.evaluate(async()=>{
  const T=await import('/VRAKE/node_modules/.vite-drivers/deps/three_webgpu.js')
  await (await import('/VRAKE/src/drivers/mara.ts')).preloadMara()
  const {DRIVERS,createDriver}=await import('/VRAKE/src/drivers/index.ts')
  const r=new T.WebGPURenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  r.setSize(672,672);await r.init()
  if(!r.backend.isWebGPUBackend)throw Error('WebGPU device required for the portrait studio')
  console.log('WebGPU',r.backend.isWebGPUBackend)
  const scene=new T.Scene()
  scene.add(new T.HemisphereLight(0xfff6fd,0xffc9cb,1.6))
  function key(color,p,a){
   const l=new T.DirectionalLight(color,a)
   l.position.set(...p);scene.add(l)
  }
  key(0xfff1db,[-2,4,-4],2.25)
  key(0x80dfff,[3,1,3],3.6)
  key(0xff9a56,[-4,2,4],2)
  const camera=new T.OrthographicCamera(-.198,.198,.198,-.198,.1,5)
  camera.position.set(-1.12,1.27,-1.10)
  camera.lookAt(-.34,1.181,-.04)
  const files=[]
  for(const [i,d] of DRIVERS.entries()){
   const driver=createDriver(i)
   scene.add(driver.root)
   driver.update(.14,'select')
   r.render(scene,camera)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=224
   const ctx=canvas.getContext('2d')
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(r.domElement,0,0,224,224)
   const img=new Image()
   img.src=canvas.toDataURL('image/webp',.94)
   await img.decode()
   document.body.append(img)
   files.push([d.id,img.src])
   driver.dispose()
  }
  await window.shot()
  await window.savePortraits(files)
  r.setClearColor(0x94bccc)
  document.body.replaceChildren(r.domElement)
  await import('/VRAKE/src/ui/hud.css')
  const {createSedan}=await import('/VRAKE/src/art/vehicles/index.ts')
  const {createDriverSelector}=await import('/VRAKE/src/drivers/selector.ts')
  const car=createSedan()
  scene.add(car.root)
  let driver
  window.snapshot=()=>{
   const w=innerWidth,h=innerHeight,portrait=h>=w
   const cam=new T.PerspectiveCamera(portrait?47:26,w/h,.02,15)
   cam.position.set(-1.5,1.28,-.52)
   cam.lookAt(-.34,1.19,-.04)
   cam.setViewOffset(w,h,portrait?0:w*.15,portrait?h*.2:h*.10,w,h)
   r.setSize(w,h)
   r.render(scene,cam)
  }
  const menu=createDriverSelector(document.body,0,i=>{
   driver?.dispose()
   driver=createDriver(i)
   scene.add(driver.root)
   driver.update(.14,'select')
   window.snapshot()
  },i=>window.chosen=i,()=>window.chosen=-1)
  const {Adapter}=await import('/VRAKE/src/input/index.ts')
  new Adapter(()=>false,menu.nav).connect()
  window.nav=menu.nav
  await Promise.all([...document.images].map(img=>img.decode()))
 })

 for(const [width,height,name] of [[1280,720,'wide'],[390,844,'phone'],[667,375,'short']]){
  await p.setViewportSize({width,height})
  await p.evaluate(async()=>{window.snapshot();await document.fonts.ready})
  await p.screenshot({path:'docs/work/evidence/drivers-r14/'+name+'.png'})
  await p.evaluate(()=>window.nav('right'))
 }
 await p.getByRole('button',{name:'Pip Frost'}).tap()
 await p.getByRole('button',{name:'Select',exact:true}).tap()
 if(await p.evaluate(()=>window.chosen)!==6)throw Error('confirm')
 await p.evaluate(()=>{window.nav('up');window.nav('ok')})
 if(await p.evaluate(()=>window.chosen)!==3)throw Error('pad')
 await p.keyboard.press('ArrowLeft')
 await p.keyboard.press('Enter')
 if(await p.evaluate(()=>window.chosen)!==2)throw Error('keyboard')
 await p.keyboard.press('Escape')
 if(await p.evaluate(()=>window.chosen)!==-1)throw Error('cancel')
}finally{
 await browser?.close();await server.close()
}
