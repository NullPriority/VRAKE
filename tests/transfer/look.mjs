// Render the procedural carrier in isolation for geometry and clearance checks.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {mkdir} from 'node:fs/promises'
const output=process.argv[2]??'docs/work/evidence/transfer15'
await mkdir(output,{recursive:true})
const code=await build({write:false,bundle:true,platform:'browser',stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three/webgpu'
import {createCarrierArt} from './src/urban/carrierArt'
async function setup(){
 const renderer=new T.WebGPURenderer({antialias:true})
 await renderer.init()
 if(!renderer.backend.isWebGPUBackend)throw Error('WebGPU required')
 renderer.setSize(1152,624)
 renderer.shadowMap.enabled=true
 document.body.style='margin:0'
 document.body.append(renderer.domElement)
 const car=new T.Group(),scene=new T.Scene()
 scene.add(car)
 const art=createCarrierArt(car,{})
 art.update({car:{carrier:{p:{x:0,y:0,z:0},q:{x:0,y:0,z:0,w:1}}}})
 const floor=new T.Mesh(new T.PlaneGeometry(160,160),new T.MeshStandardNodeMaterial({color:0x273345}))
 floor.rotation.x=-Math.PI/2
 floor.receiveShadow=true
 scene.add(floor,new T.HemisphereLight(0xe9f4ff,0xb29067,1.35))
 const l=new T.DirectionalLight(0xffe5c4,3.1)
 l.position.set(-6,13,-11)
 l.castShadow=true
 l.shadow.mapSize.set(1024,1024)
 l.shadow.normalBias=.02
 Object.assign(l.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.1,far:80})
 l.shadow.camera.updateProjectionMatrix()
 scene.add(l)
 const cam=new T.PerspectiveCamera(25,1152/624,.1,80)
 window.show=(x,y,z)=>{
  cam.position.set(x,y,z)
  cam.lookAt(0,1,-6.65)
  renderer.render(scene,cam)
 }
 window.show(-12,7,-17)
}
setup().catch(e=>window.failure=String(e))`}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
 const page=await browser.newPage({viewport:{width:1152,height:624}})
 await page.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><body></body>'}))
 await page.goto('http://localhost/')
 await page.addScriptTag({content:code.outputFiles[0].text})
 await page.waitForFunction(()=>window.show||window.failure)
 for(const [name,x,y,z] of [['cab',-11,6.6,-18.2],['deck',-6.2,6,8.4]]){
  await page.evaluate(([x,y,z])=>{if(window.failure)throw Error(window.failure);window.show(x,y,z)},[x,y,z])
  await page.waitForTimeout(360)
  await page.screenshot({path:output+'/'+name+'.jpg',quality:94})
 }
}finally{await browser.close()}
