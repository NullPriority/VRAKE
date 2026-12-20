import {profile} from '../../src/sim/index.ts'
import {launch,system} from '../../tools/browser.mjs'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'

// Replay the stock 120 Hz browser Worker fixture and retain selected
// snapshots from the actual timeline. Never inject a hand-authored pose.
const out='docs/work/evidence/vehicle/r05'
const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const path='?workshop&view=impact&impact&loss'
const {browser,page,failures}=await launch(path,1440,960)
try{
 const data={source,path,profile:profile.id,snapshots:[],adapter:await system(page),failures,
  note:'PHYSICS_CAPTURE. Browser Worker, yard lane 12, wheel loss sequence in src/timeline.ts. Workshop moves the entire assembly and detached pieces into the car frame. The studio floor does not track the actual road plane.'}
 await mkdir(out,{recursive:true})
 await page.waitForFunction(()=>window.physical?.list?.length>1000)
 data.camera=await page.evaluate(()=>window.study.facts())
 for(const tick of [370,381,405,426,470,530,1050]){
  await page.locator('#show').setChecked(tick===381||tick===1050)
  const frame=await page.evaluate(t=>({sample:window.physical.seek(t),stamp:window.study.facts().stamp}),tick)
  data.snapshots.push(frame.sample)
  await page.waitForFunction(f=>window.study.facts().stamp>f+6,frame.stamp)
  await page.screenshot({path:out+'/yard-'+tick+'.jpg',quality:95})
  console.log(tick,frame.sample.car.detached?.map(d=>d.p))
 }
 await writeFile(out+'/replay.json',JSON.stringify(data,null,2)+'\n')
 if(failures.length)throw Error(failures.join(', '))
}finally{await browser.close()}
