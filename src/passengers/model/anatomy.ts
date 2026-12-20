import type {Group} from 'three/webgpu'
import {type Side,type PassengerRig} from './index'
import {type P,Builder,type Row} from './builder'
import {palette,brass} from './style'
import {arms} from './sleeve'
import {legs} from './lower'
import {build} from './style'

type Bind=(node:Group)=>void
export function neckShape(b:Builder,i:number,rig:PassengerRig,bind:Bind){
 bind(rig.spine)
 const {skin}=palette[i],s=rig.spine.userData.joint,n=rig.neck.userData.joint,h=rig.head.userData.joint
 const w=[.041,.064,.051,.041][i]
 b.finish(.58)
 const high=.528+build[i].head
 const rings:Row[]=[[.391,w*1.78,.069,.008],[.417,w*1.58,.055,.012],[.433,w*1.26,.05,.017],
  [.448,w*1.08,w,.017],[.464,w*.995,w*.974,.016],[.479,w*.955,w*.987,.013],
  [.492,w,w*1.035,.009],[high,w*1.169,w*1.111,.004],[high+.023,w*1.24,.058,.008]]
 b.oval(skin,rings,22,1,[s,[s,n,.26],[s,n,.42],[s,n,.68],[s,n,.83],n,n,[n,h,.61],h])
}


export function limbs(b:Builder,i:number,s:Side,k:number,bind:Bind,armhole:number[]){
 arms(b,i,s,k,bind,armhole)
 legs(b,i,s,k,bind)
 bind(s.hand)
 const start=b.pos.length
 fingers(b,i,k,0)
 const grasp=new Builder()
 grasp.joint(b.target,b.offset)
 fingers(grasp,i,k,1)
 const delta=grasp.pos.map((v,j)=>v-b.pos[start+j])
 return {start,delta}
}

/** Curved metacarpals with separate proximal, middle and distal finger
 * segments. Sample both the relaxed hand and a grip in the same topology. */
function fingers(b:Builder,i:number,k:number,grip:number){
 const r=build[i].hand
 const {skin,shade}=palette[i],glove=i===0
 const leather=0x362624,material=glove?leather:skin
 const p=(x:number,y:number,z:number):P=>[k*r*x,r*y,r*z]
 b.finish(glove?.41:.578)
 const palm:Row[]=[
  [.012,.026,.032,.003],[-.014,.026,.035,.002],[-.039,.026,.045,.0],
  [-.065,.023,.045,.0],[-.081,.022,.041,.003],[-.089,.013,.038,.001],[-.092,.008,.013,.007]
 ]
 b.oval(material,palm.map(([y,w,h,z])=>[r*y,r*w,r*h,r*z!]),16,.82)
 b.ball(material,p(-.013,-.04,-.029),[.018*r,.028*r,.022*r])
 for(let j=0;j<4;j++){
  const start=(j-1.5)*.021
  const len=[.072,.083,.078,.061][j]
  const width=[.0107,.011,.0102,.0096][j]*r
  const offset=.045+.064*j
  const x=[.001,.003,.003,.001][j]
  let current=p(x,-.074-.004*Math.sin(j),start)
  for(let n=0;n<3;n++){
   const length=len*[.44,.328,.232][n]*r
   const angle=[.112,.397,.77][n]+offset+[.64,1.22,1.71][n]*grip
   const to:P=[current[0]-k*Math.sin(angle)*length,current[1]-Math.cos(angle)*length,current[2]+(j-1.5)*.042*length]
   const half:P=[(to[0]+current[0])*.5,(to[1]+current[1])*.5,(to[2]+current[2])*.5]
   b.tube(n===0?material:skin,[current,half,to],[width*(n===0?1.25:1),width*.962,width*(n===2?.764:.98)],7)
   b.ball(n===0?material:skin,current,[width,width*.848,width*.939],7,4)
   current=to
  }
  b.ball(skin,current,[width*.77,width*.84,width*.82],7,4)
  if(glove)b.ball(0xa46532,p(.019,-.068,start),[.0037,.0082,.0058],6,4)
  else b.tube(skin,[p(.018,-.017,start*.52),p(.025,-.043,start*.833),p(.019,-.065,start)],[.001,.002,.001],5)

 }
 // Thumb emerges in opposition on the front edge of the palm.
 const thumb=[p(-.002,-.017,-.024),p(-.012,-.04,-.054),p(-.029,-.06,-.066+.014*grip),p(-.036-.008*grip,-.081,-.061+.03*grip)]
 b.tube(material,thumb.slice(0,3),[.014*r,.015*r,.012*r],8)
 b.tube(skin,thumb.slice(2),[.012*r,.01*r],8)
 b.ball(skin,thumb[3],[.009,.01,.009],8)
 if(glove){
  b.tube(0x97653e,[p(.022,-.021,-.024),p(.027,-.032,0),p(.022,-.043,.026)],.002,4)
  b.oval(0x493334,[[.009,.033,.041],[-.014,.032,.039]],12)
  b.ball(brass,p(.033,-.006,.019),[.005,.005,.005],6,4)
 }
}


