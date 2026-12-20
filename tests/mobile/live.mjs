import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
const out=process.argv[2]||'scratch/phone'
const url=process.env.VRAKE_URL||'http://127.0.0.1:5182/VRAKE/'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},deviceScaleFactor:1})
const cdp=await page.context().newCDPSession(page)
const log={url,utc:new Date().toISOString(),browser:browser.version(),scope:'Chrome emulated touch and synthetic orientations. No physical phone.',errors:[],events:[]}
page.setDefaultTimeout(70000)
page.on('pageerror',e=>{log.errors.push(e.message);console.log('ERROR',e.message)})
page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,95))})
const size=(width,height)=>page.setViewportSize({width,height})
const ready=()=>page.waitForFunction(()=>window.vrake?.stats().ready)
const state=()=>page.evaluate(()=>{
 const g=window.vrake,s=g.stats(),f=g.frame()
 return {screen:s.screen,tick:f?.hud.tick,mode:s.mode,phone:s.render.phone,backend:s.render.backend,cam:s.render.camera,speed:f?.car.speed,steer:f?.car.wheels[0].steer,lock:f?.car.wheels[2].locked,boost:f?.car.tools.kick,charge:f?.car.boostCharge,zoom:document.querySelector('[data-v=zoom]')?.innerText,dimensions:[innerWidth,innerHeight],buffer:s.render.buffer}
})
const observe=async (name,shot=false)=>{
 const s=await state()
 log.events.push({name,...s})
 console.log(name,s.tick,s.phone?.mode,s.phone?.fingers,s.speed?.toFixed(2),s.phone?.action?.steer.toFixed(2),s.zoom)
 if(shot)await page.screenshot({path:out+'/'+name+'.jpg',quality:92})
 return s
}
const points=new Map()
async function contact(type,id=0,selector='',dx=0,dy=0){
 if(type==='touchStart'){
  const box=await page.locator(selector).boundingBox()
  assert(box,selector)
  points.set(id,{id,x:box.x+box.width/2+dx,y:box.y+box.height/2+dy})
 }else if(type==='touchMove'){
  const p=points.get(id)
  p.x+=dx;p.y+=dy
 }else if(type==='touchEnd'){
  const point=points.get(id)
  points.delete(id)
  return cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[point]})
 }
 else points.clear()
 await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[...points.values()]})
}
const tap=selector=>page.locator(selector).tap({timeout:13000})
const hold=(id,key)=>contact('touchStart',id,'[data-phone='+key+']')
const wait=ms=>page.waitForTimeout(ms)
const rotate=async (angle,beta,gamma)=>page.evaluate(([angle,beta,gamma])=>{
 window.fakeRotation=angle
 screen.orientation.dispatchEvent(new Event('change'))
 window.reading=[beta,gamma]
 window.signal()
},[angle,beta,gamma])
try{
 await page.addInitScript(()=>{
  window.fakeRotation=90
  Object.defineProperty(screen.orientation,'angle',{get:()=>window.fakeRotation})
  window.permission='granted'
  window.requestCount=0
  const api=window.DeviceOrientationEvent??class{}
  Object.defineProperty(window,'DeviceOrientationEvent',{value:api,configurable:true})
  Object.defineProperty(api,'requestPermission',{value:async()=>{window.requestCount++;return window.permission},configurable:true})
  window.reading=[0,-45]
  window.signal=()=>{
   if(window.reading)window.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta:window.reading[0],gamma:window.reading[1]}))
  }
  setInterval(window.signal,43)
 })
 await page.goto(url)
 await ready()
 await wait(600)
 if(!(await observe('home-land',true)).phone)throw Error('No mobile controls')
 await size(390,844)
 await wait(450)
 await observe('home-port',true)
 await size(844,390)
 await wait(380)
 await tap('[data-play=yard]')
 await page.waitForSelector('.ph-sheet[open]')
 await ready()
 await observe('steering',true)
 assert.equal(await page.evaluate(()=>window.requestCount),0)
 await tap('[data-steering=tilt]')
 await page.waitForSelector('[data-phone-start]:enabled')
 await wait(200)
 assert.equal((await observe('calibrate',true)).tick,0)
 await tap('[data-phone-start]')
 await wait(320)
 await observe('yard',true)
 await hold(1,'gas')
 await rotate(90,13,-45)
 await wait(720)
 const turn=await observe('tilt-turn',true)
 assert(turn.speed>1&&turn.phone.action.steer>.25&&turn.steer<0)
 await hold(2,'brake')
 await wait(190)
 const slide=await observe('drift',true)
 assert(slide.phone.action.handbrake&&slide.phone.action.throttle===1&&slide.lock)
 await contact('touchEnd',2)
 await rotate(90,0,-45)
 await hold(2,'boost')
 await wait(170)
 assert.equal((await observe('boost',true)).boost,false)
 await contact('touchEnd',2)
 await contact('touchMove',1,'',0,53)
 await wait(200)
 assert.equal((await observe('braking',true)).phone.action.brake,1)
 await contact('touchCancel')
 await wait(160)
 assert.equal((await observe('cancel')).phone.fingers,0)
 await rotate(270,0,48)
 await page.waitForSelector('.ph-sheet[open]')
 await tap('[data-phone-start]')
 await rotate(270,14,48)
 await wait(300)
 assert((await observe('landscape-reversed')).phone.action.steer<-.25)
 await tap('.ph-pause')
 await wait(230)
 await observe('paused',true)
 await tap('[data-go=phone]')
 await tap('[data-steering=touch]')
 await tap('[data-phone-start]')
 await tap('[data-go=home]')
 await ready()
 await tap('[data-play=fare]')
 await page.waitForFunction(()=>!!window.vrake.frame()?.hud.routes)
 await observe('fare-land',true)
 const z0=(await state()).zoom
 await tap('[data-v=map]')
 await wait(200)
 assert.notEqual((await state()).zoom,z0)
 await size(390,844)
 await wait(460)
 await observe('fare-port',true)
 await contact('touchStart',1,'.ph-stick',0,-165)
 await contact('touchMove',1,'',45,0)
 await hold(2,'gas')
 await wait(460)
 const drag=await observe('touch-turn',true)
 assert(drag.phone.action.steer>.4&&drag.phone.action.throttle===1&&drag.speed>1)
 await contact('touchCancel')
 await tap('.ph-pause')
 await tap('[data-go=phone]')
 await page.evaluate(()=>window.permission='denied')
 await tap('[data-steering=tilt]')
 await page.waitForFunction(()=>document.querySelector('.ph-sheet p')?.textContent?.includes('declined'))
 await observe('fallback',true)
 await tap('[data-phone-start]')
 await tap('[data-go=resume]')
 await hold(1,'gas')
 await wait(180)
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
 await wait(180)
 const paused=await observe('blur',true)
 assert.equal(paused.screen,'pause')
 assert.equal(paused.phone.fingers,0)
 await contact('touchCancel')
 assert.deepEqual(log.errors,[])
 log.pass=true
}finally{
 await writeFile(out+'/test.json',JSON.stringify(log,null,2))
 await browser.close()
}
