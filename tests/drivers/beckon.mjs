import {createServer} from 'vite'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
const output='docs/work/evidence/beckon15'
await mkdir(output,{recursive:true})
const server=await createServer({
 cacheDir:'node_modules/.vite-beckon',
 server:{port:5295,host:'127.0.0.1',open:false,hmr:false},
 plugins:[{name:'drivers',configureServer(vite){
  vite.middlewares.use('/VRAKE/driver.html',(_q,res)=>{
   res.setHeader('Content-Type','text/html')
   res.end('<link rel="icon" href="data:,"><style>body{margin:0;display:grid;align-content:start;grid-template-columns:repeat(4,1fr);gap:2px;background:#102436}canvas{display:block;width:100%}figcaption{position:absolute;bottom:9px;left:10px;color:#fff6db;font:700 14px system-ui;text-shadow:0 1px 5px #000}figure{margin:0;position:relative;}</style><body></body>')
  })
 }}]
})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']})
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 await p.goto('http://127.0.0.1:5295/VRAKE/driver.html')
 await p.evaluate(async()=>{
  const T=await import('/VRAKE/node_modules/.vite-beckon/deps/three_webgpu.js')
  await (await import('/VRAKE/src/drivers/mara.ts')).preloadMara()
  const {createDriver,DRIVERS}=await import('/VRAKE/src/drivers/index.ts')
  const {createSedan}=await import('/VRAKE/src/art/vehicles/index.ts')
  const r=new T.WebGPURenderer({antialias:true})
  await r.init()
  if(!r.backend.isWebGPUBackend)throw Error('No WebGPU')
  r.setSize(672,444)
  const scene=new T.Scene(),car=createSedan()
  car.taxi(true)
  scene.add(car.root)
  r.setClearColor(0x94cbda)
  const key=new T.DirectionalLight(0xfff1de,2.8),fill=new T.PointLight(0xffe0ac,.164,1.8,1.75)
  key.position.set(-2,4,-4);fill.position.set(-.34,1.307,-.32)
  scene.add(key,fill,new T.HemisphereLight(0x9dcfff,0xe6a778,.82))
  const c=new T.PerspectiveCamera(26,672/444,.02,12)
  const drivers=DRIVERS.map((_,i)=>{
   const driver=createDriver(i);driver.root.visible=false;car.root.add(driver.root)
   return driver
  })
  window.draw=async(side,trace,frame,at)=>{
   document.body.replaceChildren()
   car.root.visible=true
   for(const [i,d] of DRIVERS.entries()){
    const driver=drivers[i];driver.root.visible=true
    for(const elapsed of (at!==undefined?[at]:trace?[5,63,113,211]:[[70,78,101,100,96,98,78,115,89][i]])){
     const time=elapsed/120
     c.position.set(-.34+(side===1?.17:-.07),1.28,-1.25)
     c.lookAt(-.34+side*.085,1.15,-.11)
     if(frame===2){c.position.set(-.34+side*.22,1.25,-1.14);c.lookAt(-.34+side*.085,1.14,-.12)}
     driver.update(time,'select',0,{phase:'boarding',side,elapsed,duration:480})
     await new Promise(ok=>requestAnimationFrame(ok))
     r.render(scene,c)
     const image=document.createElement('canvas')
     image.width=672;image.height=444
     image.getContext('2d').drawImage(r.domElement,0,0)
     const f=document.createElement('figure'),caption=document.createElement('figcaption')
     caption.textContent=d.name+'   /   '+time.toFixed(2)+' s'
     f.append(image,caption)
     document.body.append(f)
    }
    driver.root.visible=false
   }
  }
 })
 for(const [name,side,trace,frame] of [['windshield',1,false,0],['left',-1,false,0],['close',1,false,2],['gesture',1,true,0]]){
  await p.evaluate(([s,t,f])=>window.draw(s,t,f),[side,trace,frame])
  await p.screenshot({path:output+'/'+name+'.jpg',quality:95,fullPage:true,clip:{x:0,y:0,width:1366,height:trace?2007:676}})
 }
 if(process.env.FILM==='1'){
  const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-vf','format=yuv420p','-c:v','libx264','-crf','14','-movflags','+faststart',output+'/boarding.mp4'],{stdio:['pipe','ignore','inherit']})
  const end=once(ff,'close')
  try{
   for(let t=0;t<240;t+=4){
    await p.evaluate(n=>window.draw(1,false,0,n),t)
    const image=await p.screenshot({type:'jpeg',quality:96,clip:{x:0,y:0,width:1366,height:676}})
    if(!ff.stdin.write(image))await once(ff.stdin,'drain')
   }
  }finally{ff.stdin.end()}
  if((await end)[0])throw Error('Encoding failed')
 }
 if(errors.length)throw Error(errors.join(', '))
}finally{await browser?.close();await server.close()}
