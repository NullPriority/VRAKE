import { launch,system } from '../../tools/browser.mjs'
import { writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const {browser,page,failures}=await launch('?workshop&view=port',1440,960)
try{
 await page.waitForFunction(()=>window.study?.facts().stamp>30)
 const environment=await system(page)
 const measurements=await page.evaluate(async()=>{
  const reports=[]
  const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const group=Array.from(document.querySelectorAll('#parts label')).find(n=>n.textContent==='vehicle_root').querySelector('input')
  const slider=document.querySelector('#probe')
  function stats(list){
   const v=[...list].sort((x,y)=>x-y)
   return {n:v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)],max:v.at(-1)}
  }
  for(const state of ['sceneOnly','intact','authoredCrush','restored']){
   if(group.checked===(state==='sceneOnly'))group.click()
   slider.value='0'
   slider.dispatchEvent(new Event('input'))
   for(let i=0;i<24;i++)await tick()
   const frames=[],cpu=[]
   let previous=performance.now()
   const stamp=window.study.facts().stamp
   for(let i=0;i<120;i++){
    await tick()
    const now=performance.now()
    frames.push(now-previous)
    previous=now
    if(state==='authoredCrush'){
     slider.value=String(i<60?i+1:119-i)
     slider.dispatchEvent(new Event('input'))
     cpu.push(performance.now()-now)
    }
   }
   reports.push({state,drawnFrames:window.study.facts().stamp-stamp,
    frameIntervalMs:stats(frames),probeHandlerMs:cpu.length?stats(cpu):undefined})
  }
  return {facts:window.study.facts(),reports}
 })
 const report={source,chrome:browser.version(),platform:process.platform,environment,failures,...measurements,
  note:'BROWSER_ASSET and AUTHORED_DEFORMATION. Headless RAF intervals include synchronization, scene, presentation and other GPU activity. Probe timings include UI and CPU mesh updates. No physics and no GPU duration query.'}
 console.log(report.chrome,report.environment.adapter,report.facts.revision,JSON.stringify(report.reports))
 const dir=process.argv[2]||'docs/work/evidence/vehicle'
 await writeFile(dir+'/'+report.facts.revision+'-timing.json',JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}
