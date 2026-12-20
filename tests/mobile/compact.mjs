import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const dir=process.argv[2]||'scratch/compact'
const url=process.env.VRAKE_URL||'http://127.0.0.1:5182/VRAKE/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:667,height:375},deviceScaleFactor:1})
const log={url,errors:[],observations:[],scope:'Chrome responsive layout with emulated touch. Motion signal deliberately unavailable.'}
page.setDefaultTimeout(60000)
page.on('pageerror',e=>log.errors.push(e.message))
const shot=async title=>{
 await page.waitForTimeout(320)
 const model=await page.evaluate(()=>{
  const state=window.vrake.stats()
  const boxes=['.ph-pause','[data-phone=gas]','[data-phone=brake]','[data-phone=boost]','.vr-map','.vr-speed','.vr-clock','.vr-right'].map(q=>{
   const b=document.querySelector(q).getBoundingClientRect()
   return {q,x:b.x,y:b.y,w:b.width,h:b.height}
  })
  return {boxes,screen:state.screen,phone:state.render.phone,tick:window.vrake.frame().hud.tick,size:[innerWidth,innerHeight]}
 })
 await page.screenshot({path:dir+'/'+title+'.jpg',quality:94})
 log.observations.push({title,...model})
 console.log(title,model.tick,model.size)
 if(title.startsWith('driving')){
  for(const [i,b] of model.boxes.entries()){
   assert(b.x>=-.01&&b.x+b.w<=model.size[0]+.1&&b.y>=-.1&&b.y+b.h<=model.size[1]+.1,JSON.stringify(b))
   if(i>3)continue
   assert(b.w>=40&&b.h>=40)
   for(const a of model.boxes.slice(i+1)){
    const overlap=Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)+.5&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)+.5
    assert(!overlap,title+' '+a.q+' intersects '+b.q)
   }
  }
  const [, , , ,map,,clock]=model.boxes
  assert(clock.y+clock.h<map.y,title+' clock overlaps map')
 }
 return model
}
try{
 await mkdir(dir,{recursive:true})
 await page.addInitScript(()=>{
  Object.defineProperty(window,'DeviceOrientationEvent',{value:class {static requestPermission(){return Promise.resolve('granted')}},configurable:true})
  window.addEventListener('deviceorientation',e=>e.stopImmediatePropagation(),true)
 })
 await page.goto(url+'?mode=descent')
 await page.waitForFunction(()=>window.vrake?.stats().ready)
 await page.tap('[data-phone-start]')
 await page.waitForFunction(()=>document.querySelector('.ph-sheet p').textContent.includes('No motion'))
 assert.equal((await shot('no-motion')).tick,0)
 await page.tap('[data-phone-start]')
 await page.waitForFunction(()=>window.vrake.frame().hud.tick>25)
 await shot('driving-descent')
 await page.tap('.ph-pause')
 await page.tap('[data-go=home]')
 await page.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().screen==='home')
 await shot('compact-home')
 await page.tap('[data-play=fare]')
 await page.waitForFunction(()=>window.vrake.frame()?.hud.routes?.length===3)
 for(const [width,height] of [[667,375],[568,320],[360,740],[390,844],[852,393],[1024,768]]){
  await page.setViewportSize({width,height})
  await shot('driving-fare-'+width)
 }
 assert.deepEqual(log.errors,[])
 log.pass=true
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(log,null,2))
 await browser.close()
}
