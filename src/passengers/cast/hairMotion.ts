import * as T from 'three/webgpu'

// Loose lengths in metres. A close shave, helmet or knit cap has no
// loose crown to simulate. Tied buns get a shorter, stiffer response.
const length:Record<string,number>={
 mara:.015,nori:.021,kei:.002,mina:.012,sato:.02,vera:.013,oz:.004,
 kit:.024,inez:.011,sasha:.022,rafi:.016,poppy:.023,gus:.004,
 dot:.012,kip:.022,velvet:.013,pip:.019
}
const smooth=T.MathUtils.smoothstep
const bob=new Set(['nori','sasha','sato','kip','inez','velvet'])
export function prepareHair(key:string,g:T.BufferGeometry,headJoint=-1){
 const span=length[key]
 if(!span||g.userData.hair)return
 const mara=key==='mara',p=g.getAttribute('position'),j=g.getAttribute('skinIndex')
 const flex=new Float32Array(p.count)
 const n=mara?2:4,offsets=Array.from({length:n},()=>new Float32Array(3*p.count))
 for(let i=0;i<p.count;i++){
  if(mara&&j.getX(i)!==headJoint)continue
  const y=p.getY(i)-(mara?1.118:0),x=Math.abs(p.getX(i)),z=p.getZ(i)*(mara?-1:1)
  const crown=smooth(y,mara?.209:.164,mara?.30:.246)
  const fringe=bob.has(key)?smooth(x,.068,.099)*smooth(y,.046,.144)*(1-smooth(y,.163,.24)):0
  const back=smooth(z,mara?.09:.064,mara?.17:.11)*smooth(y,.052,.125)
  // No projection on facial skin or throat. Keep the silhouette flexible
  // while the attachment region remains part of the original skull.
  flex[i]=span*Math.max(crown,fringe,back*.83)
 }
 const first=g.morphAttributes.position?.length??0
 g.morphAttributes.position??=[]
 g.morphTargetsRelative=true
 for(let i=0;i<p.count;i++){
  const a=flex[i],k=3*i
  if(!a)continue
  const x=p.getX(i),z=p.getZ(i)
  offsets[0][k]=a;offsets[0][k+1]=-a*x*3.7
  offsets[1][k+2]=a;offsets[1][k+1]=-a*z*3.5
  if(!mara){
   offsets[2][k+1]=a*.67
   // The two sides compress differently as a curl trails a head turn.
   offsets[3][k]=a*z*3.4;offsets[3][k+2]=-a*x*3.4
  }
 }
 offsets.forEach((arr,i)=>{
  const attr=new T.BufferAttribute(arr,3)
  attr.name=['Hair.sway','Hair.lag','Hair.lift','Hair.twist'][i]
  g.morphAttributes.position!.push(attr)
 })
 g.userData.hair={first,n,span}
}

const live=new Set<ReturnType<typeof binding>>()
function binding(mesh:T.Mesh,anchor:T.Object3D){
 const {first,n,span}=mesh.geometry.userData.hair
 const weights=mesh.morphTargetInfluences!
 const x=new T.Vector3(),last=new T.Vector3(),vel=new T.Vector3(),previous=new T.Vector3(),drive=new T.Vector3()
 const q=new T.Quaternion(),before=new T.Quaternion(),turn=new T.Quaternion()
 const bend=new T.Vector3(),rate=new T.Vector3(),rotation=new T.Matrix4()
 let ready=0,twist=0,spin=0,priorYaw=0
 const stiffness=span>.016?225:380,damping=.98*Math.sqrt(stiffness)
 function reset(){
  ready=0;twist=spin=priorYaw=0
  bend.setScalar(0);rate.setScalar(0)
  for(let i=0;i<n;i++)weights[first+i]=0
 }
 return {reset,step(dt:number){
  anchor.updateWorldMatrix(true,false)
  q.setFromRotationMatrix(rotation.extractRotation(anchor.matrixWorld))
  x.set(0,anchor===mesh?.207:.103,0).applyMatrix4(anchor.matrixWorld)
  if(!ready||dt>.1||x.distanceToSquared(last)>25){
   reset();last.copy(x);before.copy(q);ready=1;return
  }
  vel.subVectors(x,last).multiplyScalar(1/dt)
  turn.copy(before).invert().multiply(q)
  const yaw=2*turn.y*(turn.w<0?-1:1)/dt
  last.copy(x);before.copy(q)
  if(ready===1){previous.copy(vel);priorYaw=yaw;ready=2;return}
  // Integrate the change in anchor velocity, not absolute world position
  // or vehicle speed. Constant translation cannot stretch the hair.
  drive.subVectors(previous,vel).applyQuaternion(q.invert()).clampLength(0,2.3)
  previous.copy(vel)
  rate.addScaledVector(drive,4.8)
  spin+=T.MathUtils.clamp(priorYaw-yaw,-2,2)*1.1
  priorYaw=yaw
  const steps=Math.ceil(dt*120),h=dt/steps
  for(let i=0;i<steps;i++){
   rate.addScaledVector(bend,-stiffness*h).multiplyScalar(Math.exp(-damping*h))
   bend.addScaledVector(rate,h).clampLength(0,1)
   spin=(spin-twist*155*h)*Math.exp(-11*h)
   twist=T.MathUtils.clamp(twist+spin*h,-.78,.78)
  }
  weights[first]=bend.x;weights[first+1]=bend.z
  if(n===4){weights[first+2]=bend.y;weights[first+3]=twist}
 }}
}
export function attachHair(mesh:T.Mesh,anchor:T.Object3D=mesh){
 if(!mesh.geometry.userData.hair)return ()=>{}
 const b=binding(mesh,anchor)
 // Update visible models only. Removed actors never remain in the queue.
 const record={reset:b.reset,step(dt:number){
  let obj:T.Object3D|null=mesh
  while(obj){if(!obj.visible){b.reset();return}obj=obj.parent}
  b.step(dt)
 }}
 live.add(record)
 return ()=>{live.delete(record)}
}
export function stepHair(dt:number){
 if(dt>0)for(const b of live)b.step(dt)
}
