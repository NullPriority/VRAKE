// Run with node tests/ui/cockpit.mjs [capture-directory].
// Browser presentation fixtures with synthetic controls and snapshots. No hardware claims.
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const out=process.argv[2]
if(out)await mkdir(out,{recursive:true})
const server=await createServer({
 configFile:false,logLevel:'error',cacheDir:'node_modules/.vite-cockpit',
 server:{host:'127.0.0.1',port:0,hmr:false,watch:null},
 optimizeDeps:{noDiscovery:true}
})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome'})
 const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 const shot=async name=>{if(out)await page.screenshot({path:out+'/'+name+'.png'})}
 await page.route('**/cockpit.html',route=>route.fulfill({contentType:'text/html',
  body:'<!DOCTYPE html><html lang="en"><meta charset="utf-8"><style>body{margin:0;height:100vh;background:linear-gradient(170deg,#78a8ba,#d8c4a1 46%,#425568 54%)}</style><main></main></html>'}))
 await page.goto(server.resolvedUrls.local[0]+'cockpit.html')
 await page.evaluate(async()=>{
  const {GameMenu}=await import('/src/ui/menu.ts')
  const {Adapter}=await import('/src/input/index.ts')
  const main=document.querySelector('main')
  const calls=window.calls=[]
  const input=new Adapter(()=>false,n=>{
   if(n==='back')menu.screen('home','descent',null)
   else menu.move(n)
  })
  input.connect()
  const menu=window.menu=new GameMenu(main,{
   start:mode=>calls.push(mode),configure:(drive,seed)=>calls.push([drive,seed]),
   crash:(play=false)=>calls.push(['crash',play])
  },input,()=>{})
  menu.screen('home','descent',null)
  const buttons=Array.from({length:16},()=>({pressed:false,value:0}))
  const pad={buttons,axes:[0,0,0,0]}
  window.tap=index=>{
   input.sample(.1,false,pad)
   buttons[index].pressed=true
   input.sample(.1,false,pad)
   buttons[index].pressed=false
   input.sample(.1,false,pad)
  }
 })
 const tap=index=>page.evaluate(i=>window.tap(i),index)
 const press=key=>page.keyboard.press(key)
 const seed=page.locator('#vr-seed')
 assert.equal(await page.locator('.vr-hot').getAttribute('data-play'),'descent')
 await press('Enter')
 assert.deepEqual(await page.evaluate(()=>window.calls),['descent'])
 await shot('menu')
 await tap(0) // Claim pad
 for(let i=0;i<3;i++)await tap(13)
 await tap(0)
 assert.equal(await seed.inputValue(),'42')
 await tap(15)
 assert.equal(await page.locator('[data-drive=rwd]').getAttribute('aria-pressed'),'true')
 await tap(13)
 await tap(15)
 assert.equal(await seed.inputValue(),'43')
 await shot('setup')
 await tap(1)
 assert.equal(await page.locator('.vr-hot').getAttribute('data-go'),'setup')
 await press('Enter')
 assert.equal(await seed.inputValue(),'42')
 await press('ArrowRight')
 await seed.fill('bad')
 await press('Enter')
 assert.equal(await seed.isVisible(),true)
 await seed.fill('999999')
 await page.locator('[data-go=more]').click()
 assert.equal(await seed.inputValue(),'0')
 await page.locator('[data-go=apply]').click()
 await page.locator('[data-go=crash]').click()
 await page.locator('[data-go=ramp]').click()
 assert.deepEqual(await page.evaluate(()=>window.calls),['descent',['rwd',0],['crash',false],['crash',true]])
 await page.locator('[data-go=controls]').click()
 assert.match(await page.locator('.vr-instructions').textContent(),/Boost/)
 assert.doesNotMatch(await page.locator('.vr-instructions').textContent(),/Trim|Clamp/)
 await press('Escape')
 for(const [width,height] of [[1920,1080],[1280,720],[1024,768],[844,390],[390,844]]){
  await page.setViewportSize({width,height})
  const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('button')).flatMap(b=>{
   const r=b.getBoundingClientRect()
   return r.top<0||r.left<0||r.right>innerWidth||r.bottom>innerHeight||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))?[b.textContent]:[]
  }))
  assert.deepEqual(clipped,[],'menu clipped at '+width+'×'+height+' '+clipped.join())
 }
 await page.setViewportSize({width:1280,height:720})
 await page.evaluate(async()=>{
  const {DrivingHud}=await import('/src/ui/hud.ts')
  const {stage}=await import('/src/world/endless.ts')
  const course=stage(2,196)
  const approach=course.pieces.find(m=>m.branch==='stunt'&&m.station>=162)
  const takeoff=course.pieces.find(m=>m.kind==='launch'&&m.branch==='stunt')
  const stunt=course.routes.find(r=>r.risk==='stunt')
  const hud=new DrivingHud(document.querySelector('main'))
  menu.screen('driving','fare',null)
  hud.track({mode:'fare',endless:true,solids:[]})
  hud.visible(true)
  let tick=400
  window.draw=(car={},state={},family='Keyboard',controls={})=>hud.update({
   mode:state.mode??'fare',traffic:[],
   hud:{status:'driving',tick:++tick,targets:[{type:'drop',label:stunt.title,p:stunt.destination}],stageX:196,locked:true,
    passenger:'Kei',score:1240,pending:820,tips:40,base:600,bonus:180,deliveries:2,stage:2,legTicks:1680,legTotal:3120,
    endless:true,message:'Drive to '+course.title,dwell:0,recovery:0,
    routes:course.routes,choice:stunt.id,guide:takeoff.a,...state},
   car:{p:approach.a,q:{x:0,y:0,z:0,w:1},v:{x:0,y:0,z:-23},speed:23,
    wheels:Array.from({length:4},()=>({contact:!car.airborne,steer:0})),damage:[0,0,0,0],
    sections:[0,.4,0,0,.84,0,.11,0,0,0,0,0,0,.25,.42,.01,.68,0,.75],drivetrain:'rwd',
    broken:[],tools:{kick:true,clamp:true,trim:true},...car}
  },family,null,{gear:3,rpm:5200},controls)
  window.offer=(risk='fast')=>{
   const route=course.routes.find(r=>r.risk===risk)
   window.draw({p:course.pickup,boostCharge:1,sections:[]},{locked:false,targets:[{type:'drop',p:route.destination,label:route.title}],
    choice:route.id,guide:route.via[6],message:'Choose your destination'})
   return route.title
  }
  window.connect=()=>{
   window.draw({p:stunt.connector[2],sections:[]},{stage:3,stageX:stunt.nextPickup.x,connector:stunt.connector,locked:false,
    choice:undefined,passenger:undefined,routes:undefined,guide:stunt.connector[5],targets:[{type:'pickup',label:'Mina',p:stunt.nextPickup}]})
  }
  window.descent=()=>{
   hud.track({mode:'descent',solids:[]})
   window.draw({sections:[],boostCharge:.4,tools:{kick:false}},{
    tick:1100,mode:'descent',endless:false,subtitle:'',passenger:undefined,routes:undefined,score:823,
    credit:{tick:1080,label:'Roll + Air + Flush',points:371},targets:[],progress:.41
   },'Xbox')
  }
  window.draw({airborne:true,airAim:{pitch:-12,bank:17}})
  return document.fonts.ready.then(()=>true)
 })
 const label=key=>page.locator('[data-v="'+key+'"]').textContent()
 assert.equal(await page.locator('.vr-section').count(),19)
 assert.equal(await page.locator('[data-v=section4]').getAttribute('data-level'),'red')
 assert.match(await label('condition'),/Front bumper +16 HP/)
 assert.equal(await page.locator('[data-v=section18]').getAttribute('data-level'),'red')
 assert.match(await label('pitch'),/W +Nose down 12°/)
 assert.match(await label('bank'),/D +Roll right 17°/)
 assert.match(await label('repair'),/1 delivery/)
 assert.equal(await page.locator('.vr-tools').isVisible(),false)
 assert.equal(await label('boostKey'),'1')
 assert.equal(await label('boostStatus'),'Ready')
 assert.equal(await page.locator('.vr-route:visible').count(),1)
 await shot('approach')
 for(const risk of ['safe','stunt','fast']){
  const goal=await page.evaluate(risk=>window.offer(risk),risk)
  assert.equal(await label('title'),goal)
  assert.equal(await page.locator('.vr-route[aria-current=true]').getAttribute('data-risk'),risk)
 }
 assert.equal(await page.locator('.vr-route:visible').count(),3)
 await shot('selection')
 for(const [width,height] of [[1920,1080],[1280,720],[1024,576],[844,390],[390,844]]){
  await page.setViewportSize({width,height})
  const collisions=await page.evaluate(()=>{
   const boxes=['left','right','map','speed','center'].map(k=>[k,document.querySelector('.vr-'+k).getBoundingClientRect()])
   const overlap=[]
   for(const [index,[name,a]] of boxes.entries()){
    if(a.top<0||a.left<0||a.right>innerWidth||a.bottom>innerHeight)overlap.push(name+' beyond edge')
    for(const [other,b] of boxes.slice(index+1)){
     if(a.top<b.bottom&&b.top<a.bottom&&a.left<b.right&&b.left<a.right)overlap.push(name+' / '+other)
    }
   }
   return overlap
  })
  if(width===844||width===390)await shot('hud-'+width)
  assert.deepEqual(collisions,[],'overlap at '+width+'×'+height+' '+collisions.join())
 }
 await page.setViewportSize({width:1280,height:720})
 await page.evaluate(()=>window.draw({boostCharge:.56,tools:{kick:false}},{credit:{tick:405,points:270,label:'Precision drift'}},'Xbox'))
 assert.match(await label('caution'),/Aim 47–54 mph/)
 assert.equal(await label('boostKey'),'A')
 assert.equal(await label('boostStatus'),'56%')
 assert.equal(await label('skill'),'Precision drift')
 assert.equal(await label('points'),'+270')
 await shot('takeoff')
 await page.evaluate(()=>window.draw({flowBoost:{kind:'landing',strength:.77}},{},'PlayStation'))
 assert.equal(await label('boostTitle'),'landing boost')
 assert.equal(await label('boostKey'),'×')
 await page.evaluate(()=>window.connect())
 assert.equal(await label('title'),'Mina')
 assert.equal(await page.locator('.vr-routes').isVisible(),false)
 await shot('pickup')
 await page.evaluate(()=>window.draw({airborne:true,airAim:{pitch:7,bank:-10}},{},'Keyboard',{dedicated:true,inverse:true}))
 assert.match(await label('pitch'),/I +Nose up/)
 await page.evaluate(()=>window.draw({landing:{grade:'Clean',angle:2.1,tick:402}},{landingCredit:{tick:402,seconds:1.25}}))
 assert.match(await label('action'),/Clean landing.+\+1\.25s/)
 await page.evaluate(()=>window.draw({roof:true,recovery:.53},{},'PlayStation'))
 assert.match(await label('action'),/D-pad ↓/)
 assert.equal(await page.locator('[data-v=recovery]').evaluate(n=>n.style.transform),'scaleX(0.53)')
 await shot('recovery')
 await page.evaluate(()=>window.draw({sections:Array(19).fill(0),repairTick:402,repaired:[14,17]},{deliveries:3}))
 assert.equal(await label('repair'),'Repaired · Rear glass + Left roof rail')
 assert.equal(await page.locator('.vr-section[data-level=fixed]').count(),2)
 await page.evaluate(()=>window.draw({sections:Array(19).fill(0).fill(1,17,18),repairTick:402,repaired:[14,17]}))
 assert.equal(await page.locator('[data-v=section17]').getAttribute('data-level'),'red')
 assert.match(await label('condition'),/Left roof rail +0 HP/)
 assert.equal(await label('repair'),'Repaired · Rear glass')
 await page.evaluate(()=>window.draw({repairTick:0,repaired:[4,13],landing:{grade:'Clean',angle:2,tick:0}},{tick:1000}))
 assert.equal(await page.locator('.vr-section[data-level=fixed]').count(),0)
 assert.equal(await label('action'),'')
 await page.evaluate(()=>window.descent())
 assert.equal(await label('skillPoints'),'823')
 assert.equal(await label('skill'),'Roll + Air + Flush')
 assert.equal(await label('points'),'+371')
 assert.equal(await page.locator('.vr-tools').isVisible(),false)
 await shot('descent')
 await page.evaluate(()=>{
  document.querySelector('.vr-hud').hidden=true
  menu.screen('result','descent',8700)
  menu.update({mode:'descent',car:{drivetrain:'awd',seed:927},
   hud:{tick:8810,status:'finished',score:2340,bonus:120}})
 })
 assert.match(await page.locator('[data-detail]').textContent(),/Local best/)
 assert.match(await page.locator('[data-skills]').textContent(),/2,340 skill points · includes 120 for speed/)
 await shot('results')
 await page.evaluate(()=>{
  document.querySelector('.vr-hud').hidden=true
  menu.screen('pause','fare',null)
  const dent=(section,x,y,z,depth)=>({section,p:{x:-.8,y:.56,z:.13},n:{x,y,z},depth,shear:{x:0,y:0,z:0},radius:.4})
  menu.update({mode:'fare',car:{sections:[0,.3,0,0,.8,0,0,0,.48,0,0,0,0,0,.32,.89,.23,.6,.12],
   drivetrain:'rwd',seed:927,dents:[dent(4,0,0,1,.04),dent(15,-1,0,0,.06),dent(15,1,0,0,.18),dent(17,0,-1,0,.11),dent(14,0,0,-1,.04),dent(12,0,-1,0,.24)]},
   hud:{tick:800,status:'driving',score:1234,deliveries:2}})
 })
 assert.match(await page.locator('[data-detail]').textContent(),/RWD · Seed 927/)
 assert.equal(await page.locator('.vr-report li').count(),19)
 assert.equal(await page.locator('.vr-report li:first-child').textContent(),'Left sill→11 HP')
 assert.match(await page.locator('.vr-impact p').textContent(),/Hit from left · Left sill/)
 assert.equal(await page.locator('.vr-report [data-panel="17"] i').getAttribute('aria-label'),'Hit from above')
 assert.equal(await page.locator('.vr-report [data-panel="14"] i').getAttribute('aria-label'),'Hit from rear')
 assert.equal(await page.locator('.vr-report [data-panel="12"] i').count(),0)
 await shot('report')
 for(const [width,height] of [[1024,576],[844,390],[390,844],[360,740]]){
  await page.setViewportSize({width,height})
  const report=await page.locator('.vr-report').boundingBox()
  const stack=await page.locator('.vr-stack').boundingBox()
  await shot('report-'+width)
  assert.ok(report.y>=0&&report.y+report.height<=height&&report.x>=0&&report.x+report.width<=width)
  assert.ok(report.y+report.height<=stack.y||report.x>=stack.x+stack.width,'Report overlaps navigation at '+width)
 }
 assert.deepEqual(errors,[])
 console.log('Cockpit browser fixtures passed in Chrome',browser.version())
}finally{
 await browser?.close()
 await server.close()
}
