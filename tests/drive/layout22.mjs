import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
const out=process.argv[2]??'scratch/r22/pad'
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const page=await b.newPage({viewport:{width:1000,height:670}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
try{
 await page.addInitScript(()=>{
  window.button=-1
  Object.defineProperty(navigator,'getGamepads',{value:()=>[{id:'Simulated Standard',mapping:'standard',index:0,connected:true,axes:[0,0,0,0],timestamp:performance.now(),buttons:Array.from({length:17},(_,i)=>({value:Number(window.button===i),touched:window.button===i,pressed:window.button===i}))}]})
 })
 const ready=()=>page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:90000})
 const press=n=>page.evaluate(async n=>{window.button=n;for(let i=0;i<6;i++)await new Promise(requestAnimationFrame)},n)
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vrake.driving.v1')))
 const menu=async()=>{
  await ready();await page.keyboard.press('Escape')
  await page.locator('[data-go=controls]').first().click()
  await press(-1)
 }
 await page.goto((process.env.VRAKE_URL??'http://127.0.0.1:8793/VRAKE/')+'?mode=fare')
 await menu()
 await page.locator('[data-bind="2"][data-device=pad]').click()
 await press(-1);await press(0);await press(-1)
 const layout=await read()
 console.log(layout)
 assert.equal(layout.buttons[2],0);assert.equal(layout.buttons[7],2)
 await page.reload();await menu()
 assert.deepEqual(layout,await read())
 assert.equal(await page.locator('[data-bind="2"][data-device=pad]').innerText(),'A')
 await page.screenshot({path:out+'/remap.jpg',quality:91})
 await page.locator('[data-go=reset-layout]').click()
 assert.equal((await read()).buttons[2],2)
 assert.deepEqual(errors,[])
 await writeFile(out+'/simulation.json',JSON.stringify({layout,restored:await read(),errors},null,2))
}finally{await b.close()}
