import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {base,launch,system} from './browser.mjs'
const dir=process.argv[2]||'scratch/playtest'
await mkdir(dir,{recursive:true})
const {browser,page,failures,assets}=await launch('',1440,900)
const report={base,utc:new Date().toISOString(),system:await system(page),failures,assets,observations:[]}
const inspect=async title=>{
 await page.waitForTimeout(135)
 const d=await page.evaluate(()=>{
  const s=window.vrake.stats(), f=window.vrake.frame()
  return {screen:s.screen,audio:s.audio,hud:f.hud,mode:f.mode,zoom:document.querySelector('[data-v=zoom]')?.textContent,input:s.render.input}
 })
 console.log(title,d.screen,d.hud.tick,d.hud.passenger,d.zoom,d.audio.spoken)
 report.observations.push({title,...d})
 await page.screenshot({path:dir+'/'+title+'.jpg',quality:92})
 return d
}
try{
 await page.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().render.frame>10)
 await inspect('title')
 await page.locator('[data-play=fare]').click()
 await page.waitForFunction(()=>window.vrake.frame()?.hud?.service?.elapsed>180)
 await inspect('boarding')
 await page.waitForFunction(()=>window.vrake.frame()?.hud?.service?.elapsed>310)
 await inspect('entry')
 await page.waitForFunction(()=>!!window.vrake.frame()?.hud?.riderSide)
 const initial=await inspect('routes')
 assert.equal(initial.hud.routes.length,3)
 assert(initial.hud.endless&&initial.audio.riderBanks===4&&initial.audio.spoken>=1)
 assert.equal(initial.audio.decoded,17)
 await page.keyboard.press('Equal');await page.waitForTimeout(220)
 const plus=await inspect('keyboard-zoom')
 assert.notEqual(plus.zoom,initial.zoom)
 await page.keyboard.press('Minus')
 await page.evaluate(()=>{
  const buttons=Array.from({length:17},()=>({value:0,pressed:false,touched:false}))
  const pad={id:'Synthetic Xbox test',mapping:'standard',axes:[0,0,0,0],connected:true,index:0,buttons}
  window.padTest=pad
  Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
 })
 const press=async n=>{
  await page.waitForTimeout(125)
  await page.evaluate(i=>window.padTest.buttons[i]={value:1,pressed:true,touched:true},n)
  await page.waitForTimeout(120)
  await page.evaluate(i=>window.padTest.buttons[i]={value:0,pressed:false,touched:false},n)
  await page.waitForTimeout(175)
 }
 await press(0);await press(12)
 const up=await inspect('pad-up')
 await press(13)
 const down=await inspect('pad-down')
 assert.notEqual(up.zoom,down.zoom)
 assert.equal(up.input,'Xbox')
 await page.keyboard.down('w')
 await page.waitForFunction(()=>window.vrake.frame().car.speed>15)
 await page.keyboard.up('w')
 await inspect('moving')
 await page.keyboard.press('Escape')
 await page.click('[data-go=home]')
 await page.waitForFunction(()=>window.vrake.stats().ready&&window.vrake.stats().screen==='home')
 await page.click('[data-go=practice]')
 await page.waitForFunction(()=>window.vrake.frame()?.hud?.riderSide!==undefined)
 const practice=await inspect('practice')
 assert.equal(practice.hud.limit,10800)
 assert(!practice.hud.endless)
 assert.deepEqual(failures,[])
 report.result='pass'
}finally{
 await writeFile(dir+'/test.json',JSON.stringify(report,null,2))
 await browser.close()
}
