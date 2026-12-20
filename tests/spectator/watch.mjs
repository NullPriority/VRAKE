import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const lines=JSON.parse(await readFile('scratch/spectator-lines.json','utf8'))
const server=await createServer({server:{hmr:false,port:5197,host:'127.0.0.1'}})
await server.listen()
const dir='docs/work/evidence/spectator/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto('http://127.0.0.1:5197/VRAKE/tests/spectator/watch.html')
 const backend=await page.evaluate(async lines=>{
  const source=await (await fetch('src/proving.ts')).text()
  const T=await import(source.match(/from\s*["']([^"']*three_webgpu[^"']+)/)[1])
  const {setScene}=await import('/VRAKE/src/render/scene.ts')
  const {Spectator}=await import('/VRAKE/src/spectator/index.ts')
  const {createEndlessTrack}=await import('/VRAKE/src/world/index.ts')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,16/9,.08,1200)
  const gfx=await setScene(scene,camera,document.querySelector('canvas'),console.error)
  gfx.track(createEndlessTrack())
  const lens={service:0,rush:0,boost:0,drift:0,yaw:0,projection:new T.Vector2(.5,.5)}
  const count=scene.children.length
  window.start=entries=>{
   const air=new Spectator({scene,camera,app:document.querySelector('#app'),lines:entries,exit:()=>air.dispose()})
   window.nav=n=>air.navigate(n)
   window.size=()=>scene.children.length-count
   window.draw=(tick,dt=0)=>{
    if(tick!==null){
     const rail=document.querySelector('.air-timeline')
     rail.value=String(tick);rail.dispatchEvent(new Event('input'))
    }
    air.update(dt)
    gfx.draw(null,false,lens,dt)
    return air.info()
   }
  }
  window.start(lines)
  return gfx.hardware.backend
 },lines)
 async function shot(name,tick){
  const state=await page.evaluate(t=>window.draw(t),tick)
  await page.waitForTimeout(380)
  await page.screenshot({path:dir+name+'.jpg',quality:91})
  console.log(name,state)
 }
 await shot('group',1910)
 await page.locator('.air-row').nth(2).tap()
 await shot('focus',2040)
 await page.evaluate(()=>{window.nav('ok');window.nav('menu');window.nav('right')})
 const paused=await page.evaluate(()=>window.draw(null,1))
 assert(paused.paused&&paused.tick===2640&&paused.speed===2)
 await page.setViewportSize({width:844,height:390})
 await page.waitForTimeout(180)
 await page.locator('.air-group').tap()
 await shot('phone',7490)
 await page.locator('.air-leave').tap()
 assert.equal(await page.evaluate(()=>window.size()),0)
 await page.evaluate(lines=>window.start([...lines,...lines]),lines)
 await shot('six',860)
 await page.evaluate(()=>window.nav('back'))
 assert.equal(await page.evaluate(()=>window.size()),0)
 const daily=JSON.parse(await readFile('scratch/spectator-daily.json','utf8'))
 await page.evaluate(lines=>window.start(lines),daily)
 await shot('daily',1410)
 await page.evaluate(()=>window.nav('back'))
 assert.equal(await page.evaluate(()=>window.size()),0)
 assert.deepEqual(errors,[])
 await writeFile(dir+'browser.json',JSON.stringify({browser:browser.version(),backend,paused,errors},null,2))
}finally{await browser.close();await server.close()}
