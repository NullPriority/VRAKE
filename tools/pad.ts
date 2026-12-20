import {chromium} from 'playwright'
import {createTrack} from '../src/world'
import {safeLine} from '../tests/world/drive'
import {mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import type {Snapshot} from '../src/contracts'
type Application={vrake:{frame:()=>Snapshot|null;stats:()=>{ready:boolean;screen:string;ghost:boolean;panel:boolean;bestTicks:number;render:{input:string}}}}
 const course={...createTrack('descent'),safeLine}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const base=process.env.VRAKE_URL||'http://127.0.0.1:4173/VRAKE/'
const dir=process.argv[2]||'scratch/pad'
mkdirSync(dir,{recursive:true})
const fails:string[]=[]
page.on('pageerror',e=>{fails.push(e.message);console.error(e.message)})
page.on('response',r=>{if(!r.ok()&&r.status()>=400)fails.push(r.url())})
try{
 await page.addInitScript({content:"window.__name=(fn)=>fn;"})
 await page.addInitScript(track=>{
  const viewport=window as unknown as Application
  let player=false,disconnected=false
  const held=new Set<number>()
  Object.assign(window,{pilot:(value:boolean)=>player=value,disconnect:(off:boolean)=>disconnected=off,button:(key:number,value:boolean)=>{if(value)held.add(key);else held.delete(key)}})
  const axis=(x:number)=>Math.sign(x)*Math.min(1,Math.abs(x)*.88+.12)
  const pedal=(x:number)=>Math.max(0,Math.min(1,x>0?.02+.98*x:0))
  Object.defineProperty(navigator,'getGamepads',{value:()=>{
   if(disconnected)return [null,null]
   const g={index:1,connected:true,mapping:'standard',id:'Simulated Xbox standard mapping',axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:held.has(i),value:Number(held.has(i))}))}
   const f=viewport.vrake?.frame()
   if(player&&f?.hud.status==='driving'){
    const {p,q,omega,speed}=f.car
    let s=0,min=Infinity
    for(const l of track.links){
     if(l.id.startsWith('leap'))continue
     const dx=p.x-l.a.x,dz=p.z-l.a.z
     const d=Math.min(l.length,Math.max(0,(dx*(l.b.x-l.a.x)+dz*(l.b.z-l.a.z))/l.length))
     const loss=(dx-d*Math.sin(l.h))**2+(dz+d*Math.cos(l.h))**2
     if(loss<min){s=l.start+d;min=loss}
    }
    const ahead=s+Math.max(10,.65*speed)
    let lane=0
    for(let k=1;k<track.safeLine.length;k++){
     const [s0,x]=track.safeLine[k-1], [s1,y]=track.safeLine[k]
     if(ahead<=s1){
      const u=Math.max(0,(ahead-s0)/(s1-s0))
      lane=x+(y-x)*u*u*(3-2*u)
      break
     }
    }
    const l=track.links.find(x=>x.start+x.length>=ahead)??track.links[track.links.length-1]
    const dx=l.a.x+(ahead-l.start)*Math.sin(l.h)+lane*Math.cos(l.h)-p.x
    const dz=l.a.z-(ahead-l.start)*Math.cos(l.h)+lane*Math.sin(l.h)-p.z
    const bearing=Math.atan2(-2*(q.x*q.z+q.y*q.w),1-2*(q.x*q.x+q.y*q.y))
    const err=Math.atan2(dx,-dz)-bearing
    const turn=Math.atan2(Math.sin(err),Math.cos(err))
    g.axes[0]=axis(turn*3.3+omega.y*.14)
    let target=25
    for(let k=0;k<70;k+=4){
     const curve=track.links.find(x=>x.start+x.length>=s+k)
     if(curve?.bend)target=Math.min(target,Math.sqrt(7.7*curve.length/Math.abs(curve.bend)+14*k))
    }
    g.buttons[7].value=pedal((target-speed)*.7)
    g.buttons[6].value=pedal((speed-target)*.5)
   }
   return [null,g]
  }})
 },course)
 const read=()=>page.evaluate(()=>(window as unknown as Application).vrake.stats())
 const pic=async(key:string)=>page.screenshot({path:dir+'/'+key+'.jpg',quality:92})
 const press=async(n:number)=>{
  for(const hit of [true,false]){
   await page.evaluate(({n,hit})=>(window as any).button(n,hit),{n,hit})
   await page.waitForTimeout(135)
  }
 }
 await page.goto(base)
 await page.waitForFunction(()=>(window as any).vrake?.stats()?.ready)
 await page.waitForTimeout(1300)
 await press(0) // Takeover edge is consumed.
 await pic('home')
 await page.locator('[data-play="descent"]').click()
 await page.waitForFunction(()=>(window as any).vrake.frame()?.hud.tick>45)
 await page.evaluate(()=>(window as any).pilot(true))
 const events=[]
 for(let i=0;i<110;i++){
  await page.waitForTimeout(1000)
  const f:Snapshot=await page.evaluate(()=>(window as any).vrake.frame())
  if(i%5===0||f.hud.status!=='driving'){
   events.push({tick:f.hud.tick,speed:f.car.speed,progress:f.hud.progress,status:f.hud.status,damage:f.car.damage})
   console.log(i,f.hud.tick,f.car.speed,f.hud.progress,f.hud.status)
  }
  if([7,35,57].includes(i))await pic('run'+i)
  if(f.hud.status!=='driving')break
 }
 await page.evaluate(()=>(window as any).pilot(false))
 await page.waitForTimeout(600)
 await pic('result')
 const finished=await read()
 writeFileSync(dir+'/pad.json',JSON.stringify({base,events,finished,fails,source:'synthetic standard gamepad via feedback from observed car state'},null,2))
 assert(finished.bestTicks>0)
 await page.keyboard.press('r')
 await page.waitForFunction(()=>(window as any).vrake.frame()?.hud.tick>120)
 await pic('ghost')
 const retry=await read()
 assert(retry.ghost)
 await page.reload()
 await page.waitForFunction(()=>(window as any).vrake?.stats()?.ready)
 const reloaded=await read()
 assert.equal(reloaded.bestTicks,finished.bestTicks)
 writeFileSync(dir+'/pad.json',JSON.stringify({base,events,finished,retry,reloaded,fails,source:'synthetic standard gamepad via feedback from observed car state'},null,2))
 assert.equal(fails.length,0)
}finally{await browser.close()}
