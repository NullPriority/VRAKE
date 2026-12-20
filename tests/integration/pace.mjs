/**
 * Browser-only observation. No RAF, Worker, time, GPU, control or storage patching.
 * Run from the repo root: node tests/integration/pace.mjs LABEL URL COMMIT [descent|fare] [repeats]
 * Loads immutable normalized inputs from Git via the normal file drop entry.
 */
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,writeFile,mkdtemp,readFile,realpath,rm} from 'node:fs/promises'
import {createServer} from 'node:http'
import {gzipSync} from 'node:zlib'
import {resolve,dirname,extname,basename} from 'node:path'
import assert from 'node:assert/strict'

const [label,target,source,mode='descent',repeats='1']=process.argv.slice(2)
assert(/^[\w-]+$/.test(label)&&label,'A unique, simple evidence label is required')
assert(/^[\da-f]{7,40}$/.test(source)&&['descent','fare'].includes(mode))
assert(/^[1-3]$/.test(repeats))
const git=(...args)=>execFileSync('git',args,{maxBuffer:5e6,windowsHide:true})
const sha=git('rev-parse',source+'^{commit}').toString().trim()
const file='docs/work/evidence/integration/'+mode+'.vrake'
const input=git('show',sha+':'+file)
const tape=JSON.parse(input)
assert(tape.mode===mode&&tape.ticks>0&&tape.rules.includes('h120s'))
const dir=resolve('docs/work/evidence/pacing',label)
await mkdir(dir,{recursive:true})
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
// "archive" builds a private copy with the pinned Vite API, serves only its
// output and tracked public/ files from memory, and never writes dist/.
async function archive(sha){
 const {build}=await import('vite')
 const dirAbs=await realpath(dir)
 const root=await mkdtemp(resolve(dirAbs,'.build-'))
 const assets=new Map()
 try{
  const data=execFileSync('git',['archive','--format=tar',sha,'index.html','package.json','vite.config.ts','src','public'],{windowsHide:true,maxBuffer:100e6})
  execFileSync('tar',['-xf','-','-C',root],{input:data,windowsHide:true})
  const output=await build({root,configFile:resolve(root,'vite.config.ts'),build:{write:false},logLevel:'error'})
  for(const bundle of [output].flat())for(const f of bundle.output){
   assets.set(f.fileName,Buffer.from(f.type==='chunk'?f.code:f.source))
  }
  for(const name of git('ls-tree','-r','--name-only',sha,'--','public').toString().trim().split('\n')){
   if(name)assets.set(name.slice(7),await readFile(resolve(root,name)))
  }
 }finally{
  const path=await realpath(root)
  assert(dirname(path)===dirAbs&&path===root&&basename(path).startsWith('.build-'))
  await rm(path,{recursive:true})
 }
 const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2','.webm':'audio/webm','.wasm':'application/wasm'}
 const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname
  const name=path.slice(7)||'index.html'
  if(!path.startsWith('/VRAKE/')||!assets.has(name)){res.writeHead(404).end();return}
  res.setHeader('Content-Type',mime[extname(name)]||'application/octet-stream')
  res.end(assets.get(name))
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 server.unref()
 const result={server,base:'http://127.0.0.1:'+server.address().port+'/VRAKE/'}
 await writeFile(resolve(dir,'archive.json'),JSON.stringify({sha,pid:process.pid,utc:new Date().toISOString(),url:result.base,
  files:Object.fromEntries([...assets].map(([name,bytes])=>[name,digest(bytes)]))},null,2)+'\n')
 return result
}
const local=target==='archive'?await archive(sha):null
const base=local?.base??target,url=new URL(base)
assert((url.origin==='https://nullpriority.com'||url.hostname==='127.0.0.1'||url.hostname==='localhost')&&!url.search&&!url.hash&&url.pathname==='/VRAKE/','Use the deployed app or a local VRAKE preview')
const inputSummary={source:sha,file,mode,rules:tape.rules,ticks:tape.ticks,score:tape.score,sha256:digest(input),actionsSha256:digest(Buffer.from(tape.inputs,'base64'))}
const viewport={width:1440,height:900},startUTC=new Date().toISOString()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
const page=await browser.newPage({viewport,deviceScaleFactor:1})
const errors=[],warnings=[],workers=[],scripts=new Set()
page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));if(m.type()==='warning'&&warnings.length<5)warnings.push(m.text().slice(0,200))})
page.on('response',r=>{
 const u=new URL(r.url())
 if(u.origin!==url.origin)return
 if(r.status()>=400)errors.push(r.status()+' '+u.pathname)
 if(u.pathname.endsWith('.js'))scripts.add(u.pathname)
})
page.on('worker',w=>workers.push(new URL(w.url()).pathname))
const round=n=>Math.round(n*1000)/1000
function dist(values){
 if(!values.length)return null
 const a=values.slice().sort((a,b)=>a-b),q=p=>round(a[Math.floor((a.length-1)*p)])
 return {n:a.length,mean:round(a.reduce((s,n)=>s+n,0)/a.length),p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
}
function summarize(rows,interpolated){
 const raf=[],arrival=[],simDelta=[],solvedRepeat=[],displayRepeat=[],displayDelta=[],observer=[],lag=[],dtError=[],backlog=[]
 const moving=rows.filter((r,i)=>i&&r[2]>=240&&r[3]>4&&r[2]<tape.ticks)
 let authSince=null,viewSince=null,authStale=0,viewStale=0
 let visibleCount=0,reverse=0,drift0
 const biggest=[]
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i]
  const dt=b[0]-a[0],gap=b[1]-a[1],ticks=b[2]-a[2]
  const display=interpolated?b[8]:b[2],last=interpolated?a[8]:a[2]
  if(ticks<0)reverse++
  observer.push(b[7])
  if(b[2]<240||b[3]<=4||b[2]>=tape.ticks){
   authSince=viewSince=null
   continue
  }
  raf.push(dt);arrival.push(gap);simDelta.push(ticks)
  if(dt>20) biggest.push({at:round(b[0]),tick:b[2],dt:round(dt),solvedDelta:ticks,kmh:round(b[3]*3.6),x:round(b[4]),z:round(b[6])})
  if(!ticks){authStale++;authSince??=a[0]}
  else if(authSince!==null){solvedRepeat.push(b[0]-authSince);authSince=null}
  const offset=b[0]-b[2]*1000/120
  drift0??=offset
  backlog.push(offset-drift0)
  if(display==null||last==null)continue
  visibleCount++
  const step=display-last
  displayDelta.push(step);lag.push((b[2]-display)*1000/120)
  if(dt>0)dtError.push(Math.abs(step*1000/120-dt))
  if(step===0){viewStale++;viewSince??=a[0]}
  else if(viewSince!==null){displayRepeat.push(b[0]-viewSince);viewSince=null}
 }
 const over=ms=>raf.filter(dt=>dt>ms).length
 return {movingSamples:moving.length,rafMs:dist(raf),callbackSpacingMs:dist(arrival),tickAdvance:dist(simDelta),reversedSolverTicks:reverse,
  overMs:{'16.67':over(16.67),'25':over(25),'33.33':over(33.33),'50':over(50),'100':over(100)},
  solverHeldPct:round(100*authStale/moving.length),solverHoldDurationMs:dist(solvedRepeat),
  displayTimeSource:!interpolated?'Direct latest solved pose':visibleCount?'Interpolated display clock':'Aggregate motion counters only',
  displayHeldPct:visibleCount?round(100*viewStale/visibleCount):null,displayHoldDurationMs:dist(displayRepeat),
  displayAdvanceTicks:dist(displayDelta),displayLagMs:dist(lag),displayDtAbsoluteErrorMs:dist(dtError),
  relativeQueueMs:dist(backlog),worstIntervals:biggest.sort((a,b)=>b.dt-a.dt).slice(0,10),
  observerCostMs:dist(observer),startupRafMs:dist(rows.slice(1).filter(s=>s[2]<240).map((s,i)=>s[0]-rows[i][0]))}
}
async function run(iteration){
 const result=await page.evaluate(async({raw,mode,limit})=>{
  const rows=[],longFrames=[],tasks=[]
  const watchers=[]
  function observe(type,accept){
   if(!PerformanceObserver.supportedEntryTypes.includes(type))return
   const observer=new PerformanceObserver(list=>list.getEntries().forEach(accept))
   observer.observe({type});watchers.push(observer)
  }
  observe('long-animation-frame',e=>longFrames.push({start:e.startTime,ms:e.duration,blockingMs:e.blockingDuration,renderStart:e.renderStart,scripts:(e.scripts??[]).slice(0,6).map(s=>({name:s.sourceFunctionName,phase:s.invoker,ms:s.duration,styleMs:s.forcedStyleAndLayoutDuration,source:s.sourceURL?new URL(s.sourceURL,location.href).pathname.split('/').pop():null}))}))
  observe('longtask',e=>tasks.push([e.startTime,e.duration]))
  const drop=new DataTransfer()
  drop.items.add(new File([raw],mode+'.vrake',{type:'application/json'}))
  const begin=performance.now()
  document.querySelector('canvas#game').dispatchEvent(new DragEvent('drop',{dataTransfer:drop,bubbles:true,cancelable:true}))
  let ready=false
  await new Promise((resolve,reject)=>{
   const watchdog=setTimeout(()=>reject(Error('Replay timed out')),limit)
   function snapshot(stamp){
    const now=performance.now()
    // stats() sorts the complete sample arrays. Never call it per frame while driving.
    if(!ready){
     const state=window.vrake.stats()
     ready=state.ready&&state.playback&&state.mode===mode&&state.screen==='driving'
     if(!ready){
      if(now-begin>20000){clearTimeout(watchdog);reject(Error('Replay did not start. Check build and input version.'));return}
      requestAnimationFrame(snapshot);return
     }
    }
    const frame=window.vrake.frame()
    const cursor=window.vrake.pace?.()
    const {hud,car}=frame
    rows.push([stamp,now,hud.tick,car.speed,car.p.x,car.p.y,car.p.z,performance.now()-now,cursor?.displayTick??null])
    if(hud.status!=='driving'){
     clearTimeout(watchdog);resolve();return
    }
    requestAnimationFrame(snapshot)
   }
   requestAnimationFrame(snapshot)
  })
  const end=performance.now()
  const stats=window.vrake.stats()
  const {hud}=window.vrake.frame()
  await new Promise(r=>setTimeout(r,125))
  watchers.forEach(w=>w.disconnect())
  return {rows,longFrames:longFrames.filter(e=>e.startTime<end),tasks:tasks.filter(e=>e[0]<end),begin,end,stats,hud}
 },{raw:input.toString(),mode,limit:30000+tape.ticks*1000/80})
 const {rows,begin,end,stats,hud,longFrames,tasks}=result
 const frameStats=summarize(rows,!!stats.motion)
 const traceName='trace-'+iteration+'.json.gz'
 const trace={columns:['rafStampMs','callbackMs','tick','speedMps','x','y','z','readCostMs','displayTick'],rows,longFrames,tasks,begin,end}
 await writeFile(resolve(dir,traceName),gzipSync(JSON.stringify(trace)))
 const first=rows[0],last=rows.at(-1)
 const timing={dropToReadyMs:round(first[1]-begin),dropToEndMs:round(end-begin),simulatedMs:round(hud.tick*1000/120),
   observedRunMs:round(last[0]-first[0]),observedVsSolverMs:round(last[0]-first[0]-(last[2]-first[2])*1000/120)}
 const aggregate=stats.motion&&stats.motion.samples?round(100*stats.motion.held/stats.motion.samples):null
 const verdict={mode,score:hud.score,ticks:hud.tick,status:hud.status,expected:inputSummary.ticks===hud.tick&&inputSummary.score===hud.score&&tape.status===hud.status}
 const report={startUTC,endUTC:new Date().toISOString(),base,viewport,browser:browser.version(),iteration,inputSummary,traceName,timing,verdict,
  ...frameStats,displayHeldAllSamplesPct:aggregate,app:stats,
  mainTasksMs:dist(tasks.map(t=>t[1])),mainAnimationMs:dist(longFrames.map(f=>f.ms)),
  worstAnimationFrames:longFrames.slice().sort((a,b)=>b.ms-a.ms).slice(0,8),workers,assets:[...scripts],errors,warnings}
 await writeFile(resolve(dir,'pace-'+iteration+'.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({label,iteration,timing,verdict,rafMs:report.rafMs,solverHeldPct:report.solverHeldPct,
  displayHeldPct:report.displayHeldPct,aggregate,solverMs:stats.tickMs,over:report.overMs,observation:report.observerCostMs,errors}))
 assert(verdict.expected,'Result differs from the recorded target')
 assert.equal(stats.render.backend,'WebGPU')
 assert.equal(stats.render.adapter.isFallbackAdapter,false)
 assert.deepEqual(errors,[])
}
try{
 await page.goto(base,{waitUntil:'load'})
 await page.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().screen==='home'&&window.vrake.stats().render.frame>12,null,{timeout:30000})
 // A trusted gesture allows the game to resume its AudioContext when loading the tape.
 await page.keyboard.press('Shift')
 for(let i=1;i<=Number(repeats);i++){
  if(i>1){
   await page.click('[data-go=home]')
   await page.waitForFunction(()=>window.vrake.stats().ready&&window.vrake.stats().screen==='home')
   await page.keyboard.press('Shift')
  }
  console.log('Start',label,mode,i,sha,inputSummary.ticks)
  await run(i)
 }
}finally{await browser.close();local?.server.close()}
