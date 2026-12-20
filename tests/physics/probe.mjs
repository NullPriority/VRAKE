// Run in a fresh Node process. The benchmark world is never loaded in the player.
import initJolt from 'jolt-physics'
import R from '@dimforge/rapier3d-deterministic-compat'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const identity = name=>createHash('sha256').update(readFileSync(new URL(import.meta.resolve(name)))).digest('hex')
const J=await initJolt()
const settings=new J.JoltSettings()
settings.mMaxWorkerThreads=0
const pair=new J.ObjectLayerPairFilterTable(2)
pair.EnableCollision(0,1)
pair.EnableCollision(1,1)
const bp=new J.BroadPhaseLayerInterfaceTable(2,2)
bp.MapObjectToBroadPhaseLayer(0,new J.BroadPhaseLayer(0))
bp.MapObjectToBroadPhaseLayer(1,new J.BroadPhaseLayer(1))
settings.mBroadPhaseLayerInterface=bp
settings.mObjectLayerPairFilter=pair
settings.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(bp,2,pair,2)
const jolt=new J.JoltInterface(settings)
const system=jolt.GetPhysicsSystem(), bodies=system.GetBodyInterface()
function box(x,y,z,height,moving){
  const desc=new J.BodyCreationSettings(new J.BoxShape(new J.Vec3(x,y,z)),new J.RVec3(0,height,0),
    new J.Quat(0,0,0,1),moving?J.EMotionType_Dynamic:J.EMotionType_Static,+moving)
  if(moving){
    desc.mOverrideMassProperties=J.EOverrideMassProperties_CalculateInertia
    desc.mMassPropertiesOverride.mMass=1250
    desc.mAllowSleeping=false
  }
  const b=bodies.CreateBody(desc)
  bodies.AddBody(b.GetID(),moving?J.EActivation_Activate:J.EActivation_DontActivate)
  return b
}
box(25,.5,200,-.5,false)
const b=box(.88,.34,2.2,.8,true)
const car=new J.VehicleConstraintSettings()
car.mMaxPitchRollAngle=Math.PI
car.mForward=new J.Vec3(0,0,-1)
for(let i=0;i<4;i++){
  const w=new J.WheelSettingsWV()
  w.mWheelForward=car.mForward
  w.mPosition=new J.Vec3(i%2?.78:-.78,.04,i<2?-1.35:1.35)
  w.mSuspensionMinLength=.215; w.mSuspensionMaxLength=.455
  w.mRadius=.325; w.mWidth=.225
  w.mMaxSteerAngle=i<2?.58:0
  car.mWheels.push_back(w)
}
const drive=new J.WheeledVehicleControllerSettings()
const diff=new J.VehicleDifferentialSettings()
diff.mLeftWheel=2; diff.mRightWheel=3
drive.mDifferentials.push_back(diff)
car.mController=drive
const vehicle=new J.VehicleConstraint(b,car)
vehicle.SetVehicleCollisionTester(new J.VehicleCollisionTesterCastCylinder(1))
system.AddConstraint(vehicle)
const listener=new J.VehicleConstraintStepListener(vehicle)
system.AddStepListener(listener)
const ctrl=J.castObject(vehicle.GetController(),J.WheeledVehicleController)
const reference = []
for(let i=0;i<600;i++){
  ctrl.SetDriverInput(+(i>=120 && i<420), i>=320&&i<360?.15:0, +(i>=420),0)
  jolt.Step(1/120,1)
  if([119,319,419,599].includes(i)){
    const p=b.GetPosition()
    reference.push({tick:i+1,x:p.GetX(),y:p.GetY(),z:p.GetZ(),speed:b.GetLinearVelocity().Length(),
      sag:vehicle.GetWheel(0).GetSuspensionLength(),support:vehicle.GetWheel(0).HasContact()})
  }
}
assert(reference[0].support && reference[1].z < -1)
await R.init()
const p=(x,y,z)=>({x,y,z})
const world=new R.World(p(0,-9.81,0))
world.timestep=1/240
const floor=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,-.1,0))
world.createCollider(R.ColliderDesc.cuboid(3,.1,3).setMass(1000),floor)
const material=R.SoftBodyMaterial.uniform(42,.7)
material.edgePlasticYield=.04
material.edgePlasticCreep=40
material.edgePlasticMax=.4
const beam=world.createSoftBody(R.SoftBodyDesc.cuboid(p(0,.8,0),p(.35,.25,.5),1,1,1)
  .setMaterial(material).setMass(100).setShapeMatching(false).setCanSleep(false))
const cluster=world.addSoftBodyCluster(beam,[0,1,2,4])
assert.notEqual(cluster,null)
const frame=beam.clusterProxy(cluster)
const load=beam.particlePosition(0)
beam.applyParticleImpulse(0,p(0,-500,0),true)
let reaction=0
for(let i=0;i<200;i++){
  world.step()
  reaction=Math.max(reaction,-floor.linvel().y-9.81*(i+1)/240)
}
const probe={particles:beam.numParticles(),edges:beam.numEdges(),clusters:beam.numClusters(),mass:beam.mass(),
  reaction,meshes:beam.numMeshes(),clusterPose:frame.translation(),mountBefore:load,mountAfter:beam.particlePosition(0),
  plasticMax:Math.max(...Array.from({length:beam.numEdges()},(_,i)=>Math.abs(beam.edgePlasticStrain(i))))}
console.log(JSON.stringify({Jolt:{fileSha256:identity('jolt-physics'),reference},Rapier:{version:R.version(),fileSha256:identity('@dimforge/rapier3d-deterministic-compat'),probe}},null,2))
assert(reaction>0.01)
world.free()
