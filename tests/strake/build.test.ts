import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Mesh,Box3,Vector3,type BufferGeometry} from 'three/webgpu'
import {linerRings,rim} from '../../src/art/vehicles/body'
import {createSedan} from '../../src/art/vehicles'
import {stock,options,type Build} from '../../src/garage/build'

function sample(b?:Build){
 const car=createSedan(b)
 const hash=createHash('sha256')
 let draws=0
 car.root.traverse(item=>{
  if(!(item instanceof Mesh))return
  const g:BufferGeometry=item.geometry
  draws++
  for(const a of Object.values(g.attributes)){
   assert(a.array.every(Number.isFinite),item.name)
   hash.update(Buffer.from(a.array.buffer))
  }
 })
 const size=new Box3().setFromObject(car.root)
 assert(size.min.y>-.10&&size.max.y<1.76)
 assert(size.max.x<1.12&&size.min.x> -1.12&&size.min.z> -2.45&&size.max.z<2.45)
 car.dispose()
 return {digest:hash.digest('hex'),draws}
}
test('Factory appearance is exact. Every catalog choice changes the geometry or material without adding draws',()=>{
 const plain=sample()
 assert.deepEqual(sample(stock),plain)
 for(const key of Object.keys(options) as (keyof typeof options)[]){
  const seen=new Set([plain.digest])
  for(let pick=1;pick<options[key].length;pick++){
   const row=sample({...stock,[key]:pick})
   assert.equal(row.draws,plain.draws)
   assert(!seen.has(row.digest),key+' '+pick+' repeats a model')
   seen.add(row.digest)
  }
 }
 for(const key of Object.keys(stock.paint)){
  assert.notEqual(sample({...stock,paint:{...stock.paint,[key]:'#ff00aa'}}).digest,plain.digest,key)
 }
})
test('A black accent cannot hide the lettering or extinguish the insert on the taxi roof',()=>{
 const car=createSedan({...stock,paint:{...stock.paint,accent:'#000000'}})
 car.taxi(true)
 const sign=car.parts.taxi_sign as Mesh
 assert(sign.visible)
 const {finish,color}=sign.geometry.attributes
 let light=0,dark=0
 for(let i=0;i<finish.count;i++){
  if(Math.abs(finish.getZ(i)-.33)<.0001&&color.getX(i)>.95)light++
  if(finish.getZ(i)===0&&color.getY(i)<.01)dark++
 }
 assert(light>100&&dark>20)
 car.dispose()
})
test('Full dress parts survive crush and door motion. Tire sizes agree with the garage',()=>{
 for(const d of [-1,0,1]){
  const sedan=createSedan({...stock,arches:2,bumper:3,spoiler:4,hood:3,wheels:3,livery:3,tune:{height:d,roll:d,tires:d}})
  const bounds=(sedan.parts.wheel_fl as Mesh).geometry.boundingBox!
  assert(Math.abs(bounds.max.y-(.375+.02*d))<.001)
  assert(Math.abs(bounds.max.x-(.1125+.01*d))<.003)
  const hood=(sedan.parts.hood as Mesh).geometry
  const original=hood.attributes.position.array.slice()
  sedan.probe(.95)
  sedan.door!(-1,1)
  assert.notDeepEqual(hood.attributes.position.array,original)
  assert(sedan.parts.hinge_rear_left.rotation.y!==0)
  sedan.root.traverse(o=>{
   if(o instanceof Mesh)assert(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  sedan.probe(0)
  assert.deepEqual(hood.attributes.position.array,original)
  sedan.dispose()
 }
})
test('Large tire clears raised wheel tubs at the compression stop and steering extremes',()=>{
 const sedan=createSedan({...stock,arches:2,tune:{height:-1,roll:0,tires:1}})
 let roof=Infinity,end=Infinity,wall=Infinity,n=0
 const p=new Vector3()
 for(const tag of ['fl','fr','rl','rr']){
  const pose=sedan.parts['wheel_pose_'+tag],rotor=sedan.parts['wheel_'+tag] as Mesh
  const panel=sedan.parts['fender_'+(tag[0]==='f'?'front_':'rear_')+(tag[1]==='l'?'left':'right')] as Mesh
  const pos=rotor.geometry.attributes.position
  const tube=panel.geometry.attributes.position
  const profile=linerRings(pose.position.z)
  const radii=profile.map(([x])=>{
   let top=-Infinity
   for(let j=0;j<tube.count;j++){
    p.fromBufferAttribute(tube,j).add(panel.position)
    if(Math.abs(Math.abs(p.x)-x)<.0001&&Math.abs(p.z-pose.position.z)<.0001)top=Math.max(top,p.y)
   }
   return top
  })
  assert(radii[0]>.92)
  for(const turn of tag[0]==='f'?Array.from({length:17},(_,j)=>.58*(j-8)/8):[0]){
   pose.position.y=.495
   pose.rotation.y=turn
   rotor.updateWorldMatrix(true,false)
   for(let j=0;j<pos.count;j++){
    p.fromBufferAttribute(pos,j).applyMatrix4(rotor.matrixWorld)
    const x=Math.abs(p.x),z=Math.abs(p.z-pose.position.z)
    wall=Math.min(wall,x-.465)
    if(x>.961)continue
    const k=Math.max(1,profile.findIndex(([v])=>v>=x))
    const f=(x-profile[k-1][0])/(profile[k][0]-profile[k-1][0])
    const h=radii[k-1]+f*(radii[k]-radii[k-1])
    const depth=rim-(k-1+f)*.01/(profile.length-1)
    const ceiling=.429+(h-.429)*Math.sqrt(Math.max(0,1-(z/depth)**2))
    roof=Math.min(roof,ceiling-p.y)
    end=Math.min(end,depth-z)
    n++
   }
  }
 }
 console.log({n,roof,end,wall})
 sedan.dispose()
 assert(roof>.002&&end>.002&&wall>.002)
})
