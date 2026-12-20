import {test} from 'node:test'
import assert from 'node:assert/strict'
import {streetProps,type CurbKind} from '../../src/chaos/layout'
import {stage,streetPoint,dropStation,spacing,walkDepth} from '../../src/world/endless'

const sizes:Record<CurbKind,[number,number]>={
 hotdog:[.86,.47],fruit:[1,.5],pole:[.18,.18],meter:[.16,.11],bench:[.925,.3],
 tree:[.15,.15],news:[.8,.425],sign:[.35,.305],bin:[.32,.32],planter:[.6,.29]
}
test('Street furniture is deterministic after eviction and independent of traversal order',()=>{
 const original=streetProps(2,90,'city',321)
 assert(Object.isFrozen(original)&&original.every(Object.isFrozen))
 assert.strictEqual(streetProps(2,90,'city',321),original)
 assert.notDeepEqual(streetProps(2,90,'city',322),original)
 for(let i=10;i>0;i--)streetProps(i,i*341,'snow',i)
 const rebuilt=streetProps(2,90,'city',321)
 assert.notStrictEqual(rebuilt,original)
 assert.deepEqual(rebuilt,original)
 const moved=streetProps(2,-514,'city',321)
 assert.deepEqual(moved.map(p=>p.id),original.map(p=>p.id))
 for(const [i,p] of moved.entries())assert(Math.abs(p.x-original[i].x+604)<1e-7)
})

for(const theme of ['city','snow','dirt'] as const)test(theme+' props follow sidewalk grade, clear entrances, lanes, jumps and crossings',()=>{
 const totals:number[]=[],kinds=new Set<CurbKind>()
 let closest=Infinity
 for(const index of [0,1,2,7,55,1000000]){
  const x=index*23.64,leg=stage(index,x,theme),props=streetProps(index,x,theme,index+123)
  const streets=new Map(leg.pieces.map(m=>[m.id,m]))
  const ramps=leg.pieces.filter(m=>m.kind==='launch')
  const walls=new Set(leg.solids.filter(m=>m.family==='facade').map(m=>m.id))
  assert.equal(new Set(props.map(p=>p.id)).size,props.length)
  totals.push(props.length)
  assert(props.length>=(theme==='city'?500:250))
  const sorted=props.filter(p=>p.kind in sizes).sort((a,b)=>a.z-b.z)
  for(const [i,p] of sorted.entries()){
   const kind=p.kind as CurbKind
   kinds.add(kind)
   assert(p.r>0&&Number.isFinite(p.x+p.y+p.z+p.yaw+p.r))
   for(let j=i+1;j<sorted.length&&sorted[j].z-p.z<3;j++){
    const other=sorted[j]
    const gap=Math.hypot(p.x-other.x,p.z-other.z)-p.r-other.r
    assert(gap>0,p.id+' overlaps '+other.id)
    closest=Math.min(closest,gap)
   }
   const wing=streets.get(p.id.split('/prop/')[0])!
   assert(wing.plaza&&!wing.alley&&walls.has(wing.id+'/facade'))
   const side=wing.plaza
   const s=leg.pickup.z-p.z
   assert(s>54&&s<spacing-54&&Math.abs(s-dropStation)>30)
   assert(!leg.crossings.some(c=>(wing.branch==='fast'||wing.branch===c.branch)&&s>c.start-6&&s<c.end+6))
   assert(!ramps.some(j=>j.branch===wing.branch&&s>j.station-12&&s<j.endStation+24))
   const [half,depth]=sizes[kind]
   const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
   assert(sin*side<0)
   const zspan=wing.a.z-wing.b.z
   const center=(wing.a.z-p.z)/zspan
   const surface=streetPoint(wing,center,p.x-streetPoint(wing,center).x,.047)
   assert(Math.abs(surface.y-p.y)<1e-6)
   for(const u of [-half,half])for(const v of [-depth,depth]){
    const px=p.x+cos*u+sin*v,pz=p.z-sin*u+cos*v
    const f=(wing.a.z-pz)/zspan
    assert(f>0&&f<1)
    const width=wing.widthA+(wing.widthB-wing.widthA)*f
    const setback=width*.5-side*(px-streetPoint(wing,f).x)
    assert(setback*Math.abs(sin)>3.64&&setback<walkDepth(width)-.45,p.id)
   }
   const a=streetPoint(wing,0,side*wing.widthA/2),b=streetPoint(wing,1,side*wing.widthB/2)
   const span=Math.hypot(b.x-a.x,zspan)
   const along=(p.x-(a.x+b.x)/2)*cos-(p.z-(a.z+b.z)/2)*sin
   const n=Math.floor(wing.station/6)+index*19+(side>0?5:0)+(wing.branch==='stunt'?2:0)
   const shop=n%3===0||n%8===4
   const entrance=shop?.11*span:(n%2?1:-1)*(span/2-1.26)
   assert(Math.abs(along-entrance)>half+(shop?.65:1))
  }
 }
 assert.equal(kinds.size,10)
 console.log(theme,'counts',totals,'smallest separation',closest.toFixed(3))
})
