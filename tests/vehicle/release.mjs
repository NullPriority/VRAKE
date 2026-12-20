import {profile} from '../../src/sim/index.ts'
import {launch,system} from '../../tools/browser.mjs'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'

// Replay the stock 120 Hz browser Worker fixture and retain selected
// snapshots from the actual timeline. Never inject a hand-authored pose.
const out=process.argv[2]||'docs/work/evidence/bodywork/release'
const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const path='?workshop&view=impact&impact&loss'
const {browser,page,failures}=await launch(path,1440,960)
try{
 const data={source,path,profile:profile.id,snapshots:[],adapter:await system(page),failures,
  note:'PHYSICS_CAPTURE. Browser Worker, yard lane 12, wheel loss sequence in src/timeline.ts. Workshop moves the entire assembly and detached pieces into the car frame. The studio floor does not track the actual road plane.'}
 await mkdir(out,{recursive:true})
 await page.waitForFunction(()=>window.physical?.list?.length>1)
 data.camera=await page.evaluate(()=>window.study.facts())
 data.events=await page.evaluate(()=>{
  const {list}=window.physical
  const released=list.findIndex(s=>s.car.detached?.length)
  return {released,end:list.length-1}
 })
 const {released,end}=data.events
 if(released<1)throw Error('Wheel release missing')
 const frames=[released-11,released,released+24,released+45,released+89,released+149,Math.min(end,released+669)]
 for(const tick of [...new Set(frames.filter(t=>t>=0&&t<=end))]){
  await page.locator('#show').setChecked(tick===released||tick===frames.at(-1))
  const frame=await page.evaluate(t=>({sample:window.physical.seek(t),stamp:window.study.facts().stamp}),tick)
  data.snapshots.push(frame.sample)
  await page.waitForFunction(f=>window.study.facts().stamp>f+6,frame.stamp)
  await page.screenshot({path:out+'/yard-'+tick+'.jpg',quality:95})
  console.log(tick,frame.sample.car.detached?.map(d=>d.p),frame.sample.car.sections)
 }
 await writeFile(out+'/replay.json',JSON.stringify(data,null,2)+'\n')
 if(failures.length)throw Error(failures.join(', '))
}finally{await browser.close()}
