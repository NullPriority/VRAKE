import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]??'docs/work/evidence/options16'
await mkdir(dir,{recursive:true})
const host=process.env.VRAKE_URL??'http://127.0.0.1:5366/VRAKE/'
const server=process.env.VRAKE_URL?null:await createServer({cacheDir:'node_modules/.vite-opt16',server:{host:'127.0.0.1',port:5366,strictPort:true,open:false,hmr:false}})
await server?.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const report={host,version:browser.version(),samples:[],errors:[]}
const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true})
p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message)})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,100))})
const press=async key=>{await p.keyboard.press(key);await p.waitForTimeout(100)}
const wait=f=>p.waitForFunction(f,undefined,{timeout:65000})
const ready=()=>wait(()=>window.vrake?.stats().ready)
const sample=async id=>{
 await p.waitForTimeout(350)
 const o=await p.evaluate(()=>{
  const s=window.vrake.stats()
  return {tick:window.vrake.frame().hud.tick,input:s.render.input,preset:s.render.preset,backend:s.render.backend,selected:document.querySelector('.vr-highlight')?.outerHTML.slice(0,90),audio:s.audio,preview:document.querySelector('[data-alert]')?.textContent}
 })
 console.log(id,o.tick,o.input,o.selected,o.preview)
 report.samples.push({id,...o})
 await p.screenshot({path:dir+'/'+id+'.jpg',quality:93})
 return o
}
try{
 await p.goto(host);await ready()
 await press('F2')
 await wait(()=>window.vrake.stats().audio.decoded===17)
 await sample('graphics')
 await p.locator('[data-page=audio]').tap()
 await p.locator('#mix-engine').tap({position:{x:45,y:12}})
 await p.locator('#mix-voices').tap({position:{x:70,y:12}})
 await p.locator('#mix-impact').tap({position:{x:20,y:12}})
 await p.locator('[data-preview=voices]').tap()
 await wait(()=>document.querySelector('[data-alert]').textContent.includes('Preview'))
 const changed=await sample('audio')
 for(const [k,v] of Object.entries(changed.audio.levels)){
  assert(Math.abs(changed.audio.gains[k]-v/100)<.002,k)
 }
 assert(changed.audio.levels.engine<100&&changed.audio.levels.voices<100)
 for(const [width,height] of [[390,844],[568,320],[844,390]]){
  await p.setViewportSize({width,height})
  await sample('phone-'+width)
  assert(await p.evaluate(()=>{const el=document.querySelector('.vr-panel');return el.scrollWidth<=el.clientWidth+1}))
 }
 await p.setViewportSize({width:1440,height:900})
 await p.goto(host+'?mobile=0');await ready();await press('F2')
 await p.mouse.move(1300,550)
 await press('ArrowUp');await press('ArrowUp');await press('ArrowRight')
 assert(await p.locator('#audio-pane').isVisible())
 await press('ArrowDown');await press('ArrowLeft')
 const reduced=await sample('master')
 assert.equal(reduced.audio.levels.master,95)
 assert.equal(reduced.audio.levels.voices,changed.audio.levels.voices)
 await p.locator('#mix-master').focus()
 await press('Home')
 const silent=await sample('muted')
 assert(silent.audio.gains.master<.001)
 assert.equal(silent.audio.levels.engine,changed.audio.levels.engine)
 await p.locator('[data-op=resetMix]').click()
 assert.equal((await p.evaluate(()=>window.vrake.stats().audio.levels.voices)),100)
 await p.locator('[data-op=undoMix]').click()
 assert.deepEqual((await p.evaluate(()=>window.vrake.stats().audio.levels)),changed.audio.levels)
 await press('Escape')
 await p.locator('[data-play=yard]').click()
 await wait(()=>window.vrake.stats().ready&&window.vrake.frame().hud.tick>24)
 await p.mouse.move(1300,550);await press('F2')
 await p.evaluate(()=>{
  const pad={id:'Test Xbox',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
  window.testPad=pad
  Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
 })
 const tap=async i=>{
  for(const pressed of [true,false]){
   await p.evaluate(([i,pressed])=>{window.testPad.buttons[i]={pressed,value:Number(pressed)}},[i,pressed])
   await p.waitForTimeout(120)
  }
 }
 await p.waitForTimeout(240)
 const before=await sample('frozen')
 await tap(0);await tap(12);await tap(12);await tap(15)
 await tap(13);await tap(13);await tap(15);await tap(0)
 const gamepad=await sample('gamepad')
 assert.equal(gamepad.tick,before.tick)
 assert.equal(gamepad.audio.levels.engine,before.audio.levels.engine+5)
 assert.equal(gamepad.preview,'Preview · engine')
 await tap(1)
 assert.equal(await p.evaluate(()=>window.vrake.stats().panel),false)
 assert.deepEqual(report.errors,[])
 report.pass=true
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
 await browser.close()
 await server?.close()
}
