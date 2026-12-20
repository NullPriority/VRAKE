import R from '@dimforge/rapier3d-deterministic-compat'
import type {V,Wheel} from '../contracts'
import { dt, profile } from './profile'
import {dot,identity,invert,rotate,sub,sum,unit,vec} from './math'

const material=profile.rail
// Vehicle colliders share no self contacts. All mass is assigned explicitly at body creation.
export const group=0x00010002
export const environment=0x00020003
export const coreOffset=vec(0,.53,0)
export const dynamic=(world:R.World,p:V,q:R.Rotation,mass:number,inertia:V)=>world.createRigidBody(
  R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q)
   .setAdditionalMassProperties(mass,vec(),inertia,identity)
   .setCanSleep(false).setCcdEnabled(true).setAngularDamping(.09))
export const shell=(x:number,y:number,z:number)=>R.ColliderDesc.roundCuboid(x-.065,y-.065,z-.065,.065)
  .setDensity(0).setCollisionGroups(group).setFriction(.34).setRestitution(.06)

/** Each carrier is a real moving rigid module. The irreversible state is
 * the zero-force length of its non-linear rail. No collision lookup or
 * impact score drives it. It yields only under solved local compression. */
export class Rail {
  readonly anchor:V
  readonly axis:V
  readonly socket:V
  readonly body:R.RigidBody
  readonly joint:R.PrismaticImpulseJoint
  readonly shape:R.Collider
  readonly wheel:Wheel
  readonly side:number
  readonly end:number
  rest=0
  compression=0
  length:number=profile.spring.rideLength
  spinRate=0
  plasticWork=0
  constructor(public index:number,world:R.World,private cell:R.RigidBody){
    const x=this.side=index%2?1:-1, z=this.end=index<2?-1:1
    this.axis=unit(vec(-.30*x,.085,-z))
    this.anchor=vec(.445*x,.02,1.67*z)
    // Move the top socket with tire radius to preserve the nominal wheel
    // travel and chassis ride height at the unchanged ground-plane datum.
    const {radius,rideLength}=profile.spring
    this.socket=vec(.335*x,radius+rideLength-coreOffset.y-this.anchor.y,-.32*z)
    const q=cell.rotation()
    this.body=dynamic(world,sum(cell.translation(),rotate(q,this.anchor)),q,profile.massKg.corner,vec(23,27,14))
    this.shape=world.createCollider(shell(.444,.31,.58),this.body)
    this.joint=world.createImpulseJoint(R.JointData.prismatic(this.anchor,vec(),this.axis),cell,this.body,true) as R.PrismaticImpulseJoint
    this.joint.configureMotorModel(R.MotorModel.ForceBased)
    this.joint.setLimits(-.014,material.travel)
    this.joint.configureMotorPosition(0,material.stiffness,material.damping)
    this.wheel={center:vec(.78*x,radius,1.35*z),steer:0,spin:0,contact:false,failed:false,load:0}
  }
  position(){
    return rotate(invert(this.cell.rotation()),sub(this.body.translation(),this.cell.translation()))
  }
  integrate(){
    this.compression=dot(this.axis,sub(this.position(),this.anchor))
    const over=this.compression-this.rest-material.yield
    if(over<=0 ||this.rest>=material.travel) return
    const before=this.compression-this.rest
    this.rest=Math.min(material.travel,this.rest+dt*material.flow*over)
    const after=this.compression-this.rest
    this.plasticWork+=.5*material.stiffness*(before*before-after*after)
    this.joint.configureMotorPosition(this.rest,material.stiffness,material.damping)
    if(this.rest>=material.failed){
      this.wheel.failed=true;this.wheel.contact=false;this.wheel.load=0
    }
  }
}
