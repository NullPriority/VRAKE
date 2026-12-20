import * as T from 'three/webgpu'
import {texture,uv,positionWorld,vec2,vec3} from 'three/tsl'
import {atmosphereTime as clock} from '../../render/daylight'
import {waterPosition} from './ocean'
import {basis,District,type Local} from '../mesh'
import {v} from '../../world/streets'
import {passage,type Lane} from './plan'

const ivory=0xffefd2,red=0xfc4222,teal=0x00978c,safety=0xffa624,navy=0x102f42,glass=0x235566
const sides=[-1,1]
/** A swept chine and a high, narrow stem give the pilot launch a rising bow. */
export function hull(d:District,a:Local,body:number,gunwale:number){
 const cuts=[[-5.3,1.24,.99],[-4.8,1.57,1.14],[-2,1.66,1.13],[.45,1.65,1.2],[2.8,1.37,1.39],[4.24,.94,1.6],[5.52,.04,1.93]]
 for(const s of sides){
  const band=([z,w,h]:number[])=>[
   a(s*w*.65,-.77,z*.89),a(s*w*.907,.095,z*.98),
   a(s*w,.76*h,z),a(s*(w+.062),h-.126,z),a(s*(w+.062),h,z),a(s*(w-.02),h+.04,z),a(0,h+.039,z)]
  for(let j=1;j<cuts.length;j++){
   const u=band(cuts[j-1]),l=band(cuts[j])
   const colors=[navy,body,body,navy,gunwale,ivory]
   for(let i=0;i<6;i++)d.quad(u[i],u[i+1],l[i+1],l[i],colors[i],15,.74)
  }
 }
 for(const n of [0,cuts.length-1]){
  const [z,w,h]=cuts[n]
  d.quad(a(-w*.8,-.71,z*.898),a(-w,h,z),a(w,h,z),a(w*.8,-.71,z*.898),body)
 }
}
function launch(index:number){
 const d=new District(),a=basis(v(0,0,0),0),tint=[red,safety,teal,red][index]
 hull(d,a,tint,ivory)
 d.block(a,0,1.36,-.09,2.55,.61,5.09,ivory)
 d.block(a,0,2.01,-.23,2.46,1.29,3.72,navy)
 d.block(a,0,2.715,-.23,2.86,.20,4.28,ivory)
 d.block(a,0,2.88,-.23,2.67,.14,3.71,tint)
 d.cylinder(a,0,2.96,-.73,.116,.07,1.94,ivory,7)
 d.cylinder(a,0,4.89,-.73,.173,.135,.192,safety,6)
 d.block(a,0,4.12,-.711,1.64,.105,.11,ivory)
 d.tri(a(0,4.32,-.68),a(0,4.75,-.68),a(.14,4.42,-2.22),tint)
 d.block(a,0,1.03,-5.37,1.04,1.31,.72,navy)
 for(const s of sides){
  d.block(a,s*.62,2.13,1.643,1.1,.794,.066,glass)
  d.block(a,s*.62,2.13,-2.12,1.1,.773,.066,glass)
  for(let j=0;j<3;j++)d.block(a,s*1.238,2.13,j*1.17-1.4,.074,.78,1.042,glass)
  d.block(a,s*1.243,1.68,-.18,.098,.074,3.8,ivory)
  d.block(a,s*1.36,2.811,.18,.268,.16,.25,s===1?teal:red)
  for(let i=0;i<4;i++)d.cylinder(a,s*1.623,.53,-3.4+i*1.64,.146,.146,.575,navy,6)
  d.block(a,s*.69,1.33,-3.69,1.13,.34,1.16,tint)
 }
 return d
}

class Pilot extends T.Group{
 constructor(public lane:Lane){super()}
 override updateMatrix(){
  const t=clock.value
  const {p,h}=passage(this.lane,t)
  this.position.set(p.x,.06+.14*Math.sin(.127*p.x+.106*p.z-.879*t)+.076*Math.sin(.039*p.x-.206*p.z+1.233*t),p.z)
  this.rotation.set(.026+.021*Math.sin(t*1.87+p.x*.14),-h,.031*Math.sin(t*1.58+p.z*.23),'YXZ')
  super.updateMatrix()
 }
}

/** One dynamic strip batch for all vessels. Sample earlier positions along the same
 * curved trajectory, so the stern wash follows the transit instead of sliding sideways. */
class Trails extends T.Mesh{
 readonly length=32
 private stamp=-1
 constructor(private lanes:Lane[],wind:T.DataTexture){
  const g=new T.BufferGeometry()
  const m=new T.MeshBasicNodeMaterial({map:wind,side:T.DoubleSide,transparent:true,depthWrite:false})
  const xy=uv()
  const foam=texture(wind,positionWorld.xz.mul(.07).add(vec2(clock.mul(.019),clock.mul(-.026))))
  const dx=xy.x.add(foam.b.sub(.5).mul(.25)).abs()
  const crest=dx.sub(.79).abs().smoothstep(.012,.214).oneMinus()
  const thrust=dx.smoothstep(0,.46).oneMinus().mul(xy.y.smoothstep(.04,.51).oneMinus())
  const decay=xy.y.smoothstep(.025,1).oneMinus()
  m.positionNode=waterPosition(.081)
  const contact=xy.y.smoothstep(1.1,1.9)
  const shadow=vec2(dx,xy.y.sub(2.5).mul(2)).length().smoothstep(.3,1).oneMinus()
  const wake=crest.mul(.82).add(thrust).add(.17).mul(decay).mul(foam.a.smoothstep(.072,.74)).mul(dx.smoothstep(.85,1).oneMinus())
  m.colorNode=vec3(.77,.999,1.04).mul(foam.a.mul(.59).add(.67)).mul(contact.mul(-.975).add(1))
  m.opacityNode=wake.add(shadow.mul(.78))
  super(g,m)
  this.frustumCulled=false
  this.name='Tidebreak / pilot wakes'
  this.renderOrder=12
  const indices:number[]=[],coords:number[]=[]
  for(let j=0;j<lanes.length;j++)for(let k=0;k<=this.length;k++){
   const a=coords.length/2
   coords.push(-1,k/this.length,1,k/this.length)
   if(k)indices.push(a-2,a-1,a,a,a-1,a+1)
  }
  for(let j=0;j<lanes.length;j++){
   const a=coords.length/2
   coords.push(-1,2,1,2,-1,3,1,3)
   indices.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  g.setIndex(indices)
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(coords.length*1.5),3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
 }
 override updateMatrix(){
  if(this.stamp===clock.value)return
  this.stamp=clock.value
  const vertices=this.geometry.getAttribute('position')
  let i=0
  for(const lane of this.lanes)for(let j=0;j<=this.length;j++){
   const t=j/this.length
   const a=passage(lane,this.stamp-t*7.45)
   const width=1.86+t*7.5
   // Move origin aft of the bow. At launch speed the line gradually fans outward.
   for(const s of sides)vertices.setXYZ(i++,a.p.x+a.sx*s*width-a.sz*.64,.011,a.p.z+a.sz*s*width+a.sx*.64)
  }
  for(const lane of this.lanes){
   const a=passage(lane,this.stamp)
   for(const z of sides)for(const x of sides)vertices.setXYZ(i++,
    a.p.x+a.sx*x*4.15+a.sz*z*7.7-.5,.012,a.p.z+a.sz*x*4.15-a.sx*z*7.7+.65)
  }
  vertices.needsUpdate=true
  super.updateMatrix()
 }
}
export function pilots(root:T.Group,material:T.Material,wind:T.DataTexture,lanes:Lane[]){
 for(const [i,lane] of lanes.entries()){
  const pilot=new Pilot(lane)
  pilot.name='Harbor pilot '+(i+1)
  launch(i).add(pilot,material,pilot.name)
  root.add(pilot)
 }
 root.add(new Trails(lanes,wind))
}
