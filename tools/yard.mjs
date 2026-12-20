import {launch,system} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const dir=process.argv[2]||'scratch/play'
await mkdir(dir,{recursive:true})
const {page,browser,failures,assets}=await launch('?mode=yard'+(process.argv[3]?'&lane='+process.argv[3]:''))
try{
 const result={system:await system(page),failures,assets,frames:{}}
 const capture=async key=>{
  const f=await page.evaluate(()=>window.vrake.frame())
  result.frames[key]=f
  console.log(key,f.hud.tick,f.car.speed,f.car.p,f.car.damage)
  await page.screenshot({path:dir+'/'+key+'.jpg',quality:92})
 }
 await page.waitForFunction(()=>window.vrake?.frame()?.hud.tick>30,null,{timeout:20000})
 await capture('start')
 await page.keyboard.down('w')
 await page.waitForFunction(()=>window.vrake.frame().car.speed>12,null,{timeout:5000})
 await capture('drive')
 if(!process.argv[3]){
  await page.waitForFunction(()=>window.vrake.frame().car.airborne,null,{timeout:9000})
  await page.keyboard.down('d');await page.keyboard.press('3')
  const t=await page.evaluate(()=>window.vrake.frame().hud.tick)
  await capture('launch')
  await page.waitForFunction(t=>window.vrake.frame().hud.tick>=t+84,t)
  await capture('roll')
  await page.waitForFunction(t=>window.vrake.frame().hud.tick>=t+184,t)
  await page.keyboard.up('d')
  await page.waitForFunction(()=>!window.vrake.frame().car.airborne)
  await capture('landing')
  await page.keyboard.up('w');await page.keyboard.down('s')
  await page.waitForTimeout(1350)
  await page.keyboard.up('s')
  await capture('brake')
 }else{
  await page.waitForFunction(()=>window.vrake.frame().car.severity>.2,null,{timeout:8000})
  await page.keyboard.up('w');await page.waitForTimeout(410)
  await capture('impact')
  await page.keyboard.down('s');await page.waitForTimeout(1300);await page.keyboard.up('s')
  await capture('after')
 }
 result.stats=await page.evaluate(()=>window.vrake.stats())
 console.log(result.stats.frameMs,result.stats.tickMs,failures)
 await page.keyboard.press('r')
 await page.waitForFunction(()=>window.vrake.frame()?.hud.tick<100)
 await capture('reset')
 await writeFile(dir+'/yard.json',JSON.stringify(result,null,2))
}finally{await browser.close()}

