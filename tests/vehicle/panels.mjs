import {chromium} from 'playwright'
import {base,system} from '../../tools/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

// Standalone view of the actual modeling studio. Deliberately bypass the
// Worker here to isolate individual section inputs and test restoration.
const out=process.argv[2]||'docs/work/evidence/bodywork'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,220))})
const url=base+'tests/vehicle/panels.html'
try{
 await mkdir(out,{recursive:true})
 await page.goto(url)
 await page.waitForFunction(()=>window.study?.facts().stamp>5)
 const report={
  source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  browser:browser.version(),system:await system(page),errors,views:[]
 }
 for(const [label,view,values,rails=[],cab=false] of [
  ['port','port',[]],['rear','rear',[]],['hero','hero',[]],['stern','stern',[]],
  ['arch','arch',[]],['profile','profile',[]],['detail','detail',[]],['front','front',[]],
  ['right','right',[]],['travel','port',[]],['droop','impact',[]],
  ['corner','hero',[.81,0,0,0,.4,0,.56,0,.33,0,0,0,0,.54],[.52]],
  ['side','port',[0,0,0,0,0,0,0,0,.86,0,.72,0,0,0]],
  ['roll','hero',[.34,0,.25,0,0,0,0,0,.52,0,.36,0,.95,.98]],
  ['rear-fold','tail',[0,0,.84,.32,0,.78,0,.87,0,0,.41,0,.54,0],[0,0,.57,.143],true],
  ['repaired','hero',[]]
 ]){
  const mode=values.length||label==='repaired'?'AUTHORED_DEFORMATION':'BROWSER_ASSET'
  const sample=await page.evaluate(({label,mode,view,values,rails,cab})=>{
   const snapshot={p:{x:0,y:0,z:0},q:{x:0,y:0,z:0,w:1},wheels:[],
    damage:Array.from({length:4},(_,i)=>rails[i]??0),
    sections:Array.from({length:14},(_,i)=>values[i]??0)}
   const car=window.vehicle
   if(label==='travel'||label==='droop'){
    const full=label==='travel'
    const steer=document.querySelector('#steer'),travel=document.querySelector('#travel')
    steer.value=full?58:-58
    travel.step=.1
    travel.value=full?12:-5.8
    steer.dispatchEvent(new Event('input'))
   }else if(document.querySelector('#steer').value!=='0'){
    document.querySelector('#steer').value=0
    document.querySelector('#travel').value=0
    document.querySelector('#steer').dispatchEvent(new Event('input'))
   }
   car.apply(snapshot)
   if(document.querySelector('#cab').checked!==cab)document.querySelector('#cab').click()
   window.study.select(view)
   document.querySelector('#lab-label').innerText=mode+'  /  '+label.toUpperCase()+(values.length?'  ·  NO PHYSICS':'')
   return {label,mode,snapshot,frontWheelY:car.parts.wheel_pose_fl.position.y,
    steer:car.parts.wheel_pose_fl.rotation.y,...window.study.facts()}
  },{label,mode,view,values,rails,cab})
  report.views.push(sample)
  await page.waitForFunction(s=>window.study.facts().stamp>s+5,sample.stamp)
  await page.screenshot({path:out+'/'+label+'.jpg',quality:94})
 }
 await writeFile(out+'/views.json',JSON.stringify(report,null,2)+'\n')
 console.log(report.browser,report.views.length,report.views[0].backend,errors)
 if(errors.length)throw Error(errors.join(', '))
}finally{await browser.close()}
