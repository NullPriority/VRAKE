import {chromium} from 'playwright'
import {createServer} from 'vite'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const place='docs/work/evidence/vertical15/'
const srv=await createServer({cacheDir:'scratch/r15/sky-vite',server:{port:8901,host:'127.0.0.1',strictPort:true,hmr:false},logLevel:'error'})
await srv.listen()
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
const p=await b.newPage({viewport:{width:1366,height:768}})
const report={browser:b.version(),screens:[],errors:[]}
p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message)})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,230))})
const wait=(f,n)=>p.waitForFunction(f,n,{timeout:95000})
try{
 const tape=await readFile('scratch/r15/garage.vrake','utf8')
 await p.goto('http://127.0.0.1:8901/VRAKE/')
 await wait(()=>window.vrake?.stats().ready)
 const dt=await p.evaluateHandle(text=>{
  const data=new DataTransfer()
  data.items.add(new File([text],'garage.vrake',{type:'application/json'}))
  return data
 },tape)
 await p.dispatchEvent('canvas#game','drop',{dataTransfer:dt})
 await wait(()=>window.vrake?.stats().playback&&window.vrake.stats().ready)
 for(const frame of [1270,1500,1690,1740,1790,1840,1910,2010,2090,2160,2220,2300,2420,2570,2860,3170,3460,3670,3825,3975,4250,4550,5030,5310,5540,5890]){
  await wait(n=>window.vrake.frame().hud.tick>=n,frame)
  const r=await p.evaluate(()=>{
   const {car,hud}=window.vrake.frame()
   const {backend,camera}=window.vrake.stats().render
   return {p:car.p,tick:hud.tick,speed:car.speed,score:hud.score,backend,camera}
  })
  console.log(frame,r.tick,r.p.x,r.p.z)
  report.screens.push({frame,...r})
  await p.screenshot({path:place+frame+'.jpg',quality:90})
 }
 await wait(n=>window.vrake.frame().hud.tick>=n,JSON.parse(tape).ticks)
 const game=await p.evaluate(()=>window.vrake.frame())
 report.end={deliveries:game.hud.deliveries,score:game.hud.score,tick:game.hud.tick}
 assert.equal(game.hud.deliveries,1)
 assert.equal(game.hud.score,JSON.parse(tape).score)
 assert.deepEqual(report.errors,[])
 report.pass=true
}finally{await writeFile(place+'view.json',JSON.stringify(report,null,2));await b.close();await srv.close()}
