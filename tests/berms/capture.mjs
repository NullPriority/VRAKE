import {chromium} from 'playwright'
import {createServer} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
const out='docs/work/evidence/berms15'
const server=await createServer({server:{host:'127.0.0.1',hmr:false,port:8914,strictPort:true},cacheDir:'scratch/berms-vite'})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const p=await browser.newPage({viewport:{width:1200,height:675}})
const tape=JSON.parse(readFileSync(out+'/spillway.vrake','utf8'))
const report={time:new Date().toISOString(),browser:browser.version(),errors:[],frames:[],rules:tape.rules}
p.on('pageerror',e=>report.errors.push(e.message))
try{
 await p.goto('http://127.0.0.1:8914/VRAKE/')
 await p.waitForFunction(()=>window.vrake?.stats()?.ready,null,{timeout:120000})
 const dt=await p.evaluateHandle(text=>{
  const d=new DataTransfer()
  d.items.add(new File([text],'spillway.vrake',{type:'application/json'}))
  return d
 },readFileSync(out+'/spillway.vrake','utf8'))
 await p.dispatchEvent('canvas#game','drop',{dataTransfer:dt})
 await dt.dispose()
 await p.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().playback)
 for(const t of [1560,2080,2360,2610,2730,2820,3220,3550,3800,3900,4010,4420,5720,6550,tape.ticks]){
  await p.waitForFunction(t=>window.vrake.frame()?.hud.tick>=t,t,{timeout:65000})
  const frame=await p.evaluate(()=>{
   const {car,hud}=window.vrake.frame()
   return {backend:window.vrake.stats().render.backend,tick:hud.tick,x:car.p.x,z:car.p.z,air:car.airborne,score:hud.score,damage:car.severity,deliveries:hud.deliveries}
  })
  report.frames.push(frame)
  console.log(t,frame.tick,frame.z.toFixed(1))
  await p.screenshot({path:out+'/'+t+'.jpg',quality:88})
 }
 if(report.frames.at(-1).score!==tape.score||report.frames.at(-1).deliveries!==1||report.errors.length)throw Error('Inconsistent delivery')
 for(const [name,tick] of [['garden-spine',1680],['camber-drive',1800]]){
  const data=await p.evaluateHandle(text=>{
   const d=new DataTransfer()
   d.items.add(new File([text],'approach.vrake',{type:'application/json'}))
   return d
  },readFileSync(out+'/'+name+'.vrake','utf8'))
  await p.dispatchEvent('canvas#game','drop',{dataTransfer:data})
  await data.dispose()
  await p.waitForFunction(()=>window.vrake?.stats()?.ready&&window.vrake?.stats()?.playback&&window.vrake.frame().hud.tick<1000)
  for(const t of [tick-160,tick-84,tick]){
   await p.waitForFunction(t=>window.vrake.frame().hud.tick>=t,t,{timeout:70000})
   const frame=await p.evaluate(()=>{const {car,hud}=window.vrake.frame();return {backend:window.vrake.stats().render.backend,tick:hud.tick,x:car.p.x,z:car.p.z,air:car.airborne}})
   report.frames.push({name,...frame})
   await p.screenshot({path:out+'/'+name+t+'.jpg',quality:90})
  }
  if(!report.frames.at(-1).air)throw Error('Missing launch '+name)
 }
}finally{
 writeFileSync(out+'/capture.json',JSON.stringify(report,null,2))
 await browser.close()
 await server.close()
}
