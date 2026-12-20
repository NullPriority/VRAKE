import {launch,system} from '../../tools/browser.mjs'
import {trials,strike} from '../physics/strikes.ts'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

const dir=process.argv[2]||'scratch/strikes'
const {browser,page,failures}=await launch('tests/vehicle/panels.html',1440,900)
try{
 await mkdir(dir,{recursive:true})
 await page.waitForFunction(()=>window.study?.facts().stamp>6)
 await page.addStyleTag({content:'#lab{display:none}'})
 const info={source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),trials,failures,browser:browser.version(),adapter:await system(page),samples:[]}
 for(const [name,view] of [
   ['left nose','front'],['right nose','front'],['left nose','port'],['right nose','impact'],
   ['left door','port'],['right door','right'],['left rear door','port'],
   ['front to rear','port'],['rear to front','port'],['left tail','stern'],['left roof','hero'],
   ['rear screen','tail'],['left sill','port'],['right quarter','impact']
 ]){
  const frame=await strike(name)
  const id=name.replaceAll(' ','-')+'-'+view
  const camera=await page.evaluate(({frame,view})=>{
   window.study.select(view)
   window.study.replay(frame)
   return window.study.facts()
  },{frame,view})
  if(camera.backend!=='WebGPU'||!frame.first||frame.car.dents.length===0)throw Error(id)
  await page.waitForFunction(t=>window.study.facts().stamp>t+8,camera.stamp)
  await page.screenshot({path:dir+'/'+id+'.jpg',quality:96})
  info.samples.push({id,frame,camera})
  console.log(id,camera.backend,frame.first)
 }
 await writeFile(dir+'/measurements.json',JSON.stringify(info,null,2))
 if(failures.length)throw Error(failures.join(', '))
}finally{await browser.close()}
