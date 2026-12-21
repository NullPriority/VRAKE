import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const [port='8875',tag='base',end='2700',watch='gap']=process.argv.slice(2)
const out='scratch/r23/'+tag
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>console.error(e.message))
 const c=await p.context().newCDPSession(p)
 await c.send('Profiler.enable')
 await p.addInitScript(()=>{
  window.uploads=[0,0]
  if(!window.GPUQueue)return
  const write=GPUQueue.prototype.writeBuffer
  GPUQueue.prototype.writeBuffer=function(...args){
   const [, ,src,offset=0,size]=args,unit=src.BYTES_PER_ELEMENT??1
   window.uploads[0]++;window.uploads[1]+=size===undefined?src.byteLength-offset*unit:size*unit
   return Reflect.apply(write,this,args)
  }
 })
 await p.goto((port==='live'?'https://nullpriority.com':'http://127.0.0.1:'+port)+'/VRAKE/?watch='+watch+'&driver=8&profile=1')
 if(process.env.CSS)await p.addStyleTag({content:process.env.CSS})
 await p.waitForFunction(()=>window.vrake?.pace().solvedTick>=300,null,{timeout:120000})
 const events=[]
 if(process.env.TIMELINE){
  c.on('Tracing.dataCollected',r=>events.push(...r.value))
  await c.send('Tracing.start',{categories:'devtools.timeline,toplevel,blink.user_timing,disabled-by-default-devtools.timeline.frame,gpu',transferMode:'ReportEvents'})
 }
 await c.send('Profiler.start')
 await p.evaluate(()=>{
  window.samples=[]
  let then=0
  function sample(t){
   if(then)window.samples.push([window.vrake.pace().solvedTick,t-then,...window.uploads,t])
   window.uploads=[0,0]
   then=t;requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
 })
 await p.waitForFunction(t=>window.vrake.pace().solvedTick>=t,+end,{timeout:210000})
 const {profile}=await c.send('Profiler.stop')
 if(process.env.TIMELINE){
  const done=new Promise(resolve=>c.once('Tracing.tracingComplete',resolve))
  await c.send('Tracing.end');await done
  await writeFile(out+'/tasks.json',JSON.stringify(events.filter(e=>e.dur>=9000).map(e=>[e.ts,e.dur,e.pid,e.tid,e.name,e.args?.data?.functionName])))
 }
 const result=await p.evaluate(()=>({frames:window.samples,stats:window.vrake.stats(),trace:window.vrake.profile?.()}))
 await writeFile(out+'/chrome.cpuprofile',JSON.stringify(profile))
 await writeFile(out+'/frames.json',JSON.stringify(result))
 const values=result.frames.map(r=>r[1]).sort((a,b)=>a-b)
 const counts={}
 for(const n of profile.nodes){let name=n.callFrame.functionName||'anonymous';counts[name]=(counts[name]??0)+n.hitCount}
 console.log(values.length,[.5,.95,.99,1].map(q=>values[Math.floor(q*(values.length-1))]),values.filter(v=>v>50).length,result.stats.motion,JSON.stringify(result.stats.render).slice(0,550))
 console.log(Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,22))
}finally{await b.close()}
