import * as T from 'three/webgpu'
import {Builder,type P} from '../passengers/model/builder'
import {seated} from './body'
import {portrait} from './portrait'
import {DRIVERS} from './roster'
export {DRIVERS}

export type DriverPose='select'|'idle'|'air'|'landing'|'victory'

// Lean, nod, turn, beats/sec, airborne pitch, landing recoil, celebration roll.
const manner=[
 [.12,.03,.55,2.1,.25,-.24,.25],
 [-.07,-.08,.53,.84,-.19,-.31,-.12],
 [-.13,.09,.64,1.2,.34,-.13,.17],
 [.16,.06,.48,1.6,.11,-.28,.3],
 [-.15,.12,.68,.73,.24,-.16,-.26],
 [.04,-.12,.56,1.77,-.2,-.33,.12],
 [.16,-.03,.6,2.4,.32,-.21,.31],
 [-.04,.04,.57,1.1,.08,-.17,-.19],
]

/** One skinned draw. Rest coordinates in millimetres from the seat centreline. */
export function createDriver(index:number){
 const i=DRIVERS[index]?index:0
 const root=new T.Group(),bones:T.Bone[]=[]
 root.name='Driver · '+DRIVERS[i].name
 const joint=(parent:T.Group,name:string,p:P)=>{
  const g=new T.Group(),bone=new T.Bone()
  g.name=name;g.position.set(...p);parent.add(g);g.add(bone);bones.push(bone)
  return g
 }
 joint(root,'seat',[0,0,0])
 const spine=joint(root,'chest',[0,.79,0])
 const head=joint(spine,'head',[0,.4,-.04])
 const eyes=[-1,1].map(s=>joint(head,s<0?'left eye':'right eye',[s*.04,.001,-.102]))
 const mouth=joint(head,'smile',[0,-.06,-.113])
 const b=new Builder()
 seated(b,i)
 b.joint(2,[0,1190,-40])
 portrait(b,i)
 for(let k=0;k<b.pos.length;k++)b.pos[k]*=.001
 const geometry=b.geom()
 const material=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64})
 const skeleton=new T.Skeleton(bones)
 const mesh=new T.SkinnedMesh(geometry,material)
 root.add(mesh)
 root.updateMatrixWorld(true)
 mesh.bind(skeleton)
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,-.2),.85)
 root.position.x=-.34
 const [tilt,nod,turn,hz,up,down,roll]=manner[i]
 let last:DriverPose|undefined,start=0
 function update(seconds:number,pose:DriverPose,steer=0){
  if(last!==pose){last=pose;start=seconds}
  const t=Math.max(0,seconds-start),beat=seconds*hz*Math.PI*2+i
  const bounce=Math.sin(beat),breath=Math.sin(seconds*2.9+i)
  const show=pose==='select',win=pose==='victory',air=pose==='air'
  // Poppy keeps time, Gus checks the dash, Dot tracks an orbit, Kip
  // leans into the wave, Velvet bows, Brick ducks a hook, Pip bobs
  // twice, and Remo scans both horizons. Ramp in without moving hands.
  const accent=(win||show||air)?Math.min(1,t*4)*(win?1:air?.75:.5):0
  let pitch=0,yaw=0,bank=0
  switch(i){
   case 0:pitch=.1*Math.abs(bounce);bank=.09*Math.cos(beat*.5);break
   case 1:pitch=-.19*Math.max(0,Math.sin(beat));break
   case 2:pitch=.1*Math.sin(beat*.45);yaw=.2*Math.cos(beat*.45);break
   case 3:bank=.19*Math.cos(beat*.38);yaw=-bank;break
   case 4:pitch=-.28*Math.max(0,Math.sin(beat));bank=.12*Math.cos(beat);break
   case 5:bank=.18*bounce;pitch=-.13*Math.abs(bounce);break
   case 6:pitch=.12*Math.max(0,bounce);yaw=.1*Math.sin(beat*.5);break
   case 7:yaw=.32*Math.sin(beat*.6);break
  }
  const hit=pose==='landing'?Math.exp(-7*t)*Math.cos(14*t):0
  const wheel=T.MathUtils.clamp(steer,-1,1)
  spine.rotation.set(-.05*hit,.02*wheel,(show?.18*tilt:.027*wheel)+(win?.04*bounce:0))
  spine.position.y=.79+.003*breath+(air?.012:win?.014*bounce:0)-.022*hit
  head.rotation.set(
   accent*pitch+nod*(show?1:.35)+(air?up:win?.14+.11*bounce:show?.045*bounce:.016*breath)+hit*down,
   accent*yaw+(show?turn+.21+.058*breath:win?.2*Math.sin(beat*.5):-.2*wheel),
   accent*bank+(show?tilt+.035*bounce:win?roll*bounce:air?tilt:-.055*wheel+.011*breath)
  )
  const blink=Math.max(0,1-Math.abs((seconds+i*.45)%(3.6+i*.14)-2.1)*12)
  eyes.forEach((eye,k)=>{
   const wink=show&&k===i%2?Math.max(0,1-Math.abs(t-.72)*6):0
   eye.scale.y=Math.max(.07,1-Math.max(blink,wink,hit*.75)+(air?.16:0))
  })
  mouth.scale.y=win?1.23+.18*bounce:air?1.37:1-.56*hit
 }
 return {root,head,update,dispose(){
  root.removeFromParent();skeleton.dispose();geometry.dispose();material.dispose()
 }}
}
