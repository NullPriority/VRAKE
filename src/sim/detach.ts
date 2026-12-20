import R from '@dimforge/rapier3d-deterministic-compat'
import type {DetachedWheel,Quat,V} from '../contracts'
import {vec,sum,sub,scale,rotate,invert,mul,dot,cross,identity,unit} from './math'
import {profile} from './profile'
import {type Rail, dynamic} from './rail'

const X=vec(1),Y=vec(0,1),Z=vec(0,0,1)
const rotation=(axis:V,a:number):Quat=>({...scale(axis,Math.sin(a/2)),w:Math.cos(a/2)})
const components=(v:V)=>[v.x,v.y,v.z]
const product=(a:V,b:V)=>vec(a.x*b.x,a.y*b.y,a.z*b.z)
const divide=(a:V,b:V)=>vec(a.x/b.x,a.y/b.y,a.z/b.z)
const moment=(b:R.RigidBody)=>{
  const q=mul(b.rotation(),b.principalInertiaLocalFrame())
  return rotate(q,product(b.principalInertia(),rotate(invert(q),b.angvel())))
}
const mass=profile.wheel.reservedKg
const remainder=profile.massKg.corner-mass


// Principal frame for the remaining rigid carrier after subtracting the
// rotating cylinder and BOTH parallel-axis offsets. Symmetric 3x3, computed
// once per failed mount. Plane rotations accumulate in the Rapier local frame.
function remainingInertia(diagonal:V,r:V,axle:V,axial:number,radial:number){
  const d=components(diagonal),a=components(axle),p=components(r)
  const k=mass*profile.massKg.corner/remainder
  const m=d.map((v,i)=>d.map((_,j)=>
    (i===j?v-radial-k*dot(r,r):0)+k*p[i]*p[j]-(axial-radial)*a[i]*a[j]))
  let q=identity
  for(let sweep=0;sweep<7;sweep++)for(const [i,j] of [[0,1],[0,2],[1,2]]){
    if(Math.abs(m[i][j])<1e-12)continue
    const angle=.5*Math.atan2(2*m[i][j],m[i][i]-m[j][j])
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let h=0;h<3;h++){
      const x=m[h][i],y=m[h][j]
      m[h][i]=c*x+s*y
      m[h][j]=-s*x+c*y
    }
    for(let h=0;h<3;h++){
      const x=m[i][h],y=m[j][h]
      m[i][h]=c*x+s*y
      m[j][h]=-s*x+c*y
    }
    q=mul(q,rotation(cross([X,Y,Z][i],[X,Y,Z][j]),angle))
  }
  const values=vec(m[0][0],m[1][1],m[2][2])
  if(Math.min(values.x,values.y,values.z)<=0)throw Error('Invalid residual carrier inertia')
  return {q,values}
}

export function detach(world:R.World,r:Rail,tick:number,substep:number,epoch:number,
  radius:number=profile.spring.radius,width:number=profile.wheel.width){
  const axial=.5*mass*radius**2,radial=mass*(3*radius**2+width**2)/12
  const b=r.body,q=b.rotation(),w=b.angvel(),v=b.linvel(),origin=b.worldCom()
  const initialL=moment(b)
  const local=sub(r.socket,scale(Y,r.length))
  const p=sum(origin,rotate(q,local))
  const turn=rotation(Y,r.wheel.steer),axle=rotate(turn,X)
  const orientation=mul(mul(q,turn),rotation(X,r.wheel.spin))
  const residual=remainingInertia(b.principalInertia(),local,axle,axial,radial)
  const com=scale(local,-mass/remainder)
  const config=profile.wheel

  // Release is internal to the old assembly. Cap positive kinetic work by
  // the rail's measured irreversible spring work. Wheel spin gets an equal
  // counter-impulse on the remaining carrier, as does the lateral separation.
  const j=scale(unit(vec(r.side,.22,-.14*r.end)),config.maxSeparationNs)
  const spin=scale(axle,r.spinRate)
  const torque=scale(sum(cross(sub(local,com),j),scale(spin,axial)),-1)
  const principalTorque=rotate(invert(residual.q),torque)
  const cost=.5*(dot(j,j)*(1/mass+1/remainder)+axial*dot(spin,spin)+
    dot(principalTorque,divide(principalTorque,residual.values)))
  const fraction=Math.sqrt(Math.min(1,config.releaseWorkFraction*r.plasticWork/cost))
  const impulse=rotate(q,scale(j,fraction))
  const angular=rotate(q,scale(spin,fraction))
  const shape=R.ColliderDesc.roundCylinder(width/2-config.bevel,radius-config.bevel,config.bevel)
    .setRotation(rotation(Z,-Math.PI/2)).setDensity(0).setFriction(.9).setRestitution(.35)
    // The carrier's simplified collision box overlaps the wheel at release.
    // Collide with roads, traffic and other debris immediately. Reenable
    // player contact once the entire wheel is clear of the vehicle hull.
    .setCollisionGroups(0x00020002)
  const body=dynamic(world,p,orientation,mass,vec(axial,radial,radial))
  const collider=world.createCollider(shape,body)
  body.recomputeMassPropertiesFromColliders()
  b.setAdditionalMassProperties(remainder,com,residual.values,residual.q,true)
  b.recomputeMassPropertiesFromColliders()
  b.setLinvel(sub(sum(v,cross(w,rotate(q,com))),scale(impulse,1/remainder)),true)
  body.setLinvel(sum(sum(v,cross(w,rotate(q,local))),scale(impulse,1/mass)),true)
  body.setAngvel(sum(w,angular),true)
  // Solve for the residual carrier's spin from the conserved momentum
  // about the original COM. Read back actual WASM mass properties, including
  // any canonicalization of the axes, before inverting the new tensor.
  const orbital=[b,body].reduce((total,obj)=>sum(total,
    cross(sub(obj.worldCom(),origin),scale(obj.linvel(),obj.mass()))),vec())
  const remainingL=sub(sub(initialL,orbital),moment(body))
  const axes=mul(b.rotation(),b.principalInertiaLocalFrame())
  b.setAngvel(rotate(axes,divide(rotate(invert(axes),remainingL),b.principalInertia())),true)
  const afterP=sum(scale(b.linvel(),b.mass()),scale(body.linvel(),body.mass()))
  const afterL=sum(sum(moment(b),moment(body)),orbital)
  const release={p,impulse,workJ:cost*fraction**2,plasticJ:r.plasticWork,
    momentumError:sub(afterP,scale(v,profile.massKg.corner)),angularError:sub(afterL,initialL)}
  return {index:r.index,tick,substep,epoch,body,collider,release,clear:false}
}

export type Debris=ReturnType<typeof detach>
export function wheelPose({index,tick,epoch,body}:Debris):DetachedWheel{
  return {index,tick,epoch,p:body.translation(),q:body.rotation(),v:body.linvel(),omega:body.angvel()}
}
