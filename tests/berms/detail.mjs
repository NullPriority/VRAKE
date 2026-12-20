import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='docs/work/evidence/berms15/'+(process.argv[2]||'detail')
mkdirSync(out,{recursive:true})
const s=await createServer({cacheDir:'scratch/berms-gallery',server:{port:8915,host:'127.0.0.1',hmr:false,strictPort:true},plugins:[{name:'gallery',resolveId(id){if(id==='/berm-three.js')return id},load(id){if(id==='/berm-three.js')return "export * from 'three/webgpu'"},configureServer(server){
 server.middlewares.use('/VRAKE/berm-gallery',(_,r)=>{r.setHeader('Content-Type','text/html');r.end('<!doctype html><body style="margin:0"><canvas id="show"></canvas></body>')})
}}]})
await s.listen()
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const page=await b.newPage({viewport:{width:1366,height:768}})
const info={scope:'WebGPU model review, parked observation cameras in production world, no car or actor staging',browser:b.version(),errors:[],shots:[]}
page.on('pageerror',e=>info.errors.push(e.message))
try{
 await page.goto('http://127.0.0.1:8915/VRAKE/berm-gallery')
 await page.evaluate(async()=>{
  const [T,{createDownhill},{createEndlessTrack},{setScene}]=await Promise.all(['/VRAKE/berm-three.js','/VRAKE/src/art/world/endless.ts','/VRAKE/src/world/index.ts','/VRAKE/src/render/scene.ts'].map(k=>import(k)))
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,innerWidth/innerHeight,.08,1200)
  const gfx=await setScene(scene,camera,document.getElementById('show'),console.error)
  const track=createEndlessTrack(),env=createDownhill(track)
  scene.add(env.root)
  gfx.track(track)
  window.shoot=async([name,position,focus])=>{
   camera.position.set(...position)
   camera.lookAt(...focus)
   camera.updateProjectionMatrix()
   for(let i=0;i<5;i++){
    gfx.draw(null,false,{service:0,rush:0,drift:0,boost:0,yaw:0,projection:new T.Vector2(.5,.55)},.016)
    await new Promise(requestAnimationFrame)
   }
   return {name,position,focus,backend:gfx.info().backend}
  }
 })
 for(const shot of [
  ['median',[-60,75,-139],[-65,73,-154]],['driveway',[68,74,-157],[76,71,-174]],
  ['bank',[137,55,-304],[167,41,-337]],['channel',[159,46,-332],[164,38,-371]],
  ['circle',[166,59,-446],[165,27,-474]],['island',[157,35,-465],[167,30,-476]],
  ['inlet',[131,44,-409],[164,32,-458]],['apron',[100,61,-303],[106,39,-352]]]){
  info.shots.push(await page.evaluate(shot=>window.shoot(shot),shot))
  await page.screenshot({path:out+'/'+shot[0]+'.jpg',quality:90})
 }
}finally{
 writeFileSync(out+'/review.json',JSON.stringify(info,null,2))
 await b.close();await s.close()
}
