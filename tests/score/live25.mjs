// Run against local Vite. Both storage and controller are isolated in a fresh context.
// All board requests are intercepted, including the one name submission.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const out=process.argv[2]??'scratch/board25'
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await b.newPage({viewport:{width:1152,height:720}})
const errors=[],submitted=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
let line,rules
try{
 await p.route('**/api/runs/**',route=>{
  const req=route.request()
  if(req.method()==='POST'){
   submitted.push(req.postDataJSON().alias)
   return route.fulfill({status:202,json:{id:'test-id',status:'verified'}})
  }
  return route.fulfill({json:{rules,lines:submitted.length?[{...line,id:'test-id',name:submitted[0],source:'verified'}]:[]}})
 })
 await p.addInitScript(()=>{
  window.button=-1
  Object.defineProperty(navigator,'getGamepads',{value:()=>[{id:'Virtual Standard',mapping:'standard',index:0,connected:true,axes:[0,0,0,0],timestamp:performance.now(),buttons:Array.from({length:17},(_,i)=>({value:Number(window.button===i),touched:window.button===i,pressed:window.button===i}))}]})
 })
 await p.goto('http://127.0.0.1:5173/VRAKE/')
 await p.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:90000})
 ;({line,rules}=await p.evaluate(async()=>{
  const {remember}=await import('/VRAKE/src/score/records.ts')
  const {default:tape}=await import('/VRAKE/src/recordings/special-power.json')
  const {lines}=await (await fetch('/VRAKE/ghosts/rwd-plateau-city.json')).json()
  const line={...lines[0],source:'local',id:'simulation'}
  await remember(line,tape)
  return {line,rules:tape.rules}
 }))
 const set=n=>p.evaluate(async i=>{window.button=i;for(let k=0;k<4;k++)await new Promise(requestAnimationFrame)},n)
 const key=async n=>{await set(n);await set(-1)}
 const focus=()=>p.evaluate(()=>document.activeElement.dataset.act||document.activeElement.textContent.slice(0,20))
 await set(-1);await key(0)
 await p.locator('[data-go=board]').click()
 await p.locator('[data-act=share]').waitFor({timeout:6000})
 await key(15);assert.equal(await focus(),'descent')
 await key(14);await key(13);assert.equal(await focus(),'share')
 await key(0)
 const input=p.locator('.board-entry input')
 await input.fill('Mouse Pilot')
 await p.locator('.board-entry button[type=button]').first().click()
 assert.equal(await input.inputValue(),'Mouse PilotA')
 await key(1)
 assert.equal(submitted.length,0)
 await key(0)
 await key(13);await key(0);await key(15);await key(0)
 assert.equal(await input.inputValue(),'AB')
 await p.screenshot({path:out+'/entry.jpg'})
 for(let i=0;i<5;i++)await key(13)
 if(await focus()==='Cancel')await key(15)
 assert.equal(await focus(),'Share run')
 await key(0)
 await p.waitForFunction(()=>document.querySelector('.board-line strong')?.textContent.startsWith('AB #'),null,{timeout:7000})
 assert.deepEqual(submitted,['AB'])
 await key(13);await key(13)
 await p.screenshot({path:out+'/named.jpg'})
 assert.equal(await p.evaluate(()=>document.activeElement.className),'board-line')
 await key(13);assert.equal(await focus(),'all')
 await key(14);assert.equal(await focus(),'race')
 await key(1)
 assert.equal(await p.locator('.board').count(),0)
 assert.deepEqual(errors,[])
 await writeFile(out+'/test.json',JSON.stringify({simulatedPad:true,mock:true,submitted,errors}))
 console.log('Passed')
}finally{await b.close()}