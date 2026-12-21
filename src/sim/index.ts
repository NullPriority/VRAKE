import R from '@dimforge/rapier3d-deterministic-compat'
import type {Actions,Car,CreatePhysics,Impact,Physics,POSE,Solid,Tool,Track,V} from '../contracts'
import { HZ } from '../contracts'
import {vec,clamp,cross,dot,identity,invert,limit,mul,norm,rotate,scale,sub,sum,unit} from './math'
import {SpinStop} from './spin'
import {profile,dt} from './profile'
import {edgeSpring,type SpringState} from './bump'
import {Rail,dynamic,coreOffset,environment,group,shell} from './rail'
import {Contacts} from './contacts'
import {snapshot} from './snapshot'
import {detach,wheelPose,type Debris} from './detach'
import {Rally} from './rally'
import {powerOversteer,roadForces} from './drive'
import {BodyDamage} from './damage'
import {Flight,flushAngle} from './flight'
import {mountCarrier} from '../urban/carrierSim'
import {normalizeTune,isStockTune,type Tune} from '../garage/build'
export {profile}

const zero=vec(), UP=vec(0,1,0), forward=vec(0,0,-1)
const inventory=()=>({kick:true,clamp:true,trim:true})
const pose=(b:R.RigidBody)=>({p:b.translation(),q:b.rotation()})
const state=(b:R.RigidBody)=>({p:b.worldCom(),v:b.linvel(),w:b.angvel()})
function velocity(s:ReturnType<typeof state>,point:V){return sum(s.v,cross(s.w,sub(point,s.p)))}
type Traffic={body:R.RigidBody; target:Solid}
type Part={id:string; shape:R.Collider;body:R.RigidBody}
type BreakFact=Impact & {tick:number;substep:number;part:string;epoch:number}
type Strike={body:R.RigidBody;normal:V;event:BreakFact}
let init:Promise<void>|undefined

function staticShape(s:Solid,offset?:V){
  const {points:p,size}=s
  if(!p)return R.ColliderDesc.cuboid(size.x*.5,size.y*.5,size.z*.5)
  if(s.kind!=='road'||!p.length||p.length%3!==0)throw Error('Invalid deck triangles for '+s.id)
  const vertices=new Float32Array(p.length*3)
  const indices=new Uint32Array(p.length)
  p.forEach(({x,y,z},i)=>{
    if(!Number.isFinite(x+y+z))throw Error('Non-finite deck vertex for '+s.id)
    // Subtract in JS doubles before conversion to the WASM vertex format.
    const j=3*i
    vertices[j]=offset?x-offset.x:x
    vertices[j+1]=offset?y-offset.y:y
    vertices[j+2]=offset?z-offset.z:z
    indices[i]=i
  })
  return R.ColliderDesc.trimesh(vertices,indices,R.TriMeshFlags.MERGE_DUPLICATE_VERTICES|R.TriMeshFlags.FIX_INTERNAL_EDGES)
}

export class Simulation implements Physics {
  readonly skin=new BodyDamage()
  readonly flight=new Flight()
  readonly righting={hold:0,direction:0,remaining:0,cooldown:0}
  readonly boxed={age:999,hold:0,normal:vec()}
  readonly origin?:{stage:number;anchor?:V;pending:boolean}
  readonly world=new R.World(vec(0,-9.81,0))
  readonly cell:R.RigidBody
  readonly rails:Rail[]
  readonly rally?:Rally
  readonly debris:Debris[]=[]
  epoch=0
  readonly parts:Part[]=[]
  readonly solids=new Map<number,Solid>()
  readonly handles=new Map<string,number>()
  readonly actors=new Map<string,Traffic>()
  readonly props=new Map<string,R.Collider>()
  readonly broken=new Set<string>()
  readonly breaks:BreakFact[]=[]
  readonly pendingRemoval:string[]=[]
  readonly contacts=new Contacts()
  private carrier?:ReturnType<typeof mountCarrier>
  readonly tune:Tune
  readonly tire:R.Ball
  readonly tread:number
  readonly lift:number
  readonly rideOffset:number
  readonly timer={kick:0,trim:0,clamp:0}
  readonly air={work:0,impulse:0}
  readonly spin=new SpinStop()
  readonly trail={braking:0,reserve:0,weight:0}
  readonly response={throttle:0,brake:0,yawWait:0,rearTicks:0,catchGrip:0,slideTap:0,edges:undefined as SpringState['edges']}
  tools=inventory()
  impacts:Impact[]=[]
  loss=0
  grounded=0
  hull=false
  roof=false
  blocked?:Car['blocked']
  rebound?:Car['rebound']
  reverse=false
  qualification=0
  steer=0
  wreck=false
  tick=0
  constructor(readonly track:Track){
    const w=this.world
    this.tune=Object.freeze(normalizeTune(track.tune))
    this.tire=new R.Ball(profile.spring.radius+.02*this.tune.tires)
    this.tread=profile.wheel.width+.02*this.tune.tires
    this.lift=.04*this.tune.height
    this.rideOffset=this.lift+.02*this.tune.tires
    if(track.endless){
      const stage=(track as Track&{startStage?:number}).startStage??0
      this.origin={stage,pending:false}
      if(stage>=8)this.origin.anchor=rounded(track.spawn.p)
    }
    if(track.mode==='descent'||track.mode==='fare'&&track.endless){
      this.rally=new Rally()
      this.tools={kick:true,clamp:false,trim:false}
    }
    w.timestep=dt
    w.numSolverIterations=profile.iterations
    w.numInternalPgsIterations=profile.pgs
    for(const s of track.solids)this.insert(s)
    const {q}=track.spawn,p=this.atRideHeight(track.spawn)
    const b=this.cell=dynamic(w,sum(this.local(p),rotate(q,coreOffset)),q,profile.massKg.cell,vec(710,920,296))
    this.parts.push(
      {id:'cell',shape:w.createCollider(shell(.87,.315,1.12),b),body:b},
      {id:'roof',shape:w.createCollider(shell(.69,.315,1.04).setTranslation(0,.595,.1),b),body:b})
    this.rails=[0,1,2,3].map(i=>new Rail(i,w,b))
    for(const r of this.rails)this.setRest(r)
    for(const r of this.rails)this.parts.push({id:'mount'+r.index,shape:r.shape,body:r.body})
    if(track.endless)this.carrier=mountCarrier(track,w,this.solids,p=>this.local(p),environment)
  }

  private atRideHeight({p,q}:POSE){
    return this.rideOffset?sum(p,rotate(q,vec(0,this.rideOffset))):p
  }
  private setRest(r:Rail){
    r.length=profile.spring.rideLength+this.lift
    r.wheel.center=vec(.78*r.side,profile.spring.radius-this.lift,1.35*r.end)
  }

  // Track/rule coordinates and emitted positions stay absolute. Only
  // Rapier bodies and shapes are shifted, once per eight streamed stages.
  private local(p:V){return this.origin?.anchor?sub(p,this.origin.anchor):p}
  private absolute(p:V){return this.origin?.anchor?sum(p,this.origin.anchor):p}

  private shift(){
    if(!this.origin?.pending)return
    const next=rounded(this.absolute(this.cell.translation()))
    const delta=this.local(next)
    this.world.forEachRigidBody(body=>body.setTranslation(sub(body.translation(),delta),true))
    this.origin.anchor=next
    this.origin.pending=false
    for(const [handle,s] of this.solids){
      if(s.kind==='traffic'||s.family==='carrier')continue
      const c=this.world.getCollider(handle)
      if(s.points)c.setShape(staticShape(s,next).shape)
      else c.setTranslation(this.local(s.p))
    }
    this.world.propagateModifiedBodyPositionsToColliders()
  }

  // Build each expensive triangle acceleration structure on its own
  // service tick. Disabled shapes cannot touch tires or participate in
  // the current district. Enable only at the normal stream boundary.
  private primed=new Map<string,R.Collider>()
  primeStatic(s:Solid){
    if(s.kind==='traffic'||s.family==='carrier'||this.primed.has(s.id)||this.handles.has(s.id))return
    const shape=staticShape(s,this.origin?.anchor).setCollisionGroups(environment).setEnabled(false)
    if(s.family==='facade'||s.family==='cross-wall')shape.setFriction(.09).setRestitution(.08)
    if(!s.points){
      const p=this.local(s.p)
      shape.setTranslation(p.x,p.y,p.z).setRotation(s.q)
    }
    if(s.kind==='prop')shape.setSensor(true)
    this.primed.set(s.id,this.world.createCollider(shape))
  }
  private insert(s:Solid){
      const ready=this.primed.get(s.id)
      if(ready){
        ready.setEnabled(true)
        this.primed.delete(s.id)
        this.solids.set(ready.handle,s)
        this.handles.set(s.id,ready.handle)
        if(s.kind==='prop')this.props.set(s.id,ready)
        return
      }
      const w=this.world
      const p=this.local(s.p),q=s.q
      const shape=staticShape(s,this.origin?.anchor).setCollisionGroups(environment)
      if(s.family==='facade'||s.family==='cross-wall')shape.setFriction(.09).setRestitution(.08)
      let body:R.RigidBody|undefined
      if(s.kind==='traffic'){
        body=dynamic(w,p,q,1450,vec(2200,2470,680))
        body.setGravityScale(0,true)
        if(s.velocity)body.setLinvel(s.velocity,true)
        shape.setDensity(0)
        this.actors.set(s.id,{body,target:s})
      } else {
        if(!s.points)shape.setTranslation(p.x,p.y,p.z).setRotation(q)
        if(s.kind==='prop')shape.setSensor(true)
      }
      const c=w.createCollider(shape,body)
      this.solids.set(c.handle,s)
      this.handles.set(s.id,c.handle)
      if(s.kind==='prop')this.props.set(s.id,c)
  }

  /** Between outer ticks only. The route owner keeps the current and both
   * adjacent stages, with stage-qualified IDs that are never recycled.
   * Existing contacts, cell, loose wheels and loaded rails remain live. */
  stream(removeIds:string[],add:Solid[]){
    const retired=new Set(removeIds)
    const incoming=add.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
    for(let i=0;i<incoming.length;i++){
      const id=incoming[i].id
      if(!id||this.handles.has(id)||id===incoming[i-1]?.id)throw Error('Duplicate stream ID '+id)
    }
    for(const id of [...retired].sort()){
      const h=this.handles.get(id)
      if(h===undefined)continue
      const actor=this.actors.get(id)
      if(actor)this.world.removeRigidBody(actor.body)
      else this.world.removeCollider(this.world.getCollider(h),true)
      this.handles.delete(id)
      this.solids.delete(h)
      this.props.delete(id)
      this.actors.delete(id)
      this.broken.delete(id)
    }
    if(retired.size){
      for(const key of this.contacts.pairs.keys()){
        const id=key.slice(key.indexOf('/')+1)
        if(retired.has(id))this.contacts.pairs.delete(key)
      }
      for(let i=this.breaks.length-1;i>=0;i--)if(retired.has(this.breaks[i].id))this.breaks.splice(i,1)
      for(let i=this.pendingRemoval.length-1;i>=0;i--)if(retired.has(this.pendingRemoval[i]))this.pendingRemoval.splice(i,1)
      if(this.blocked&&retired.has(this.blocked.id))this.blocked=undefined
    }
    for(const solid of incoming)this.insert(solid)
    this.carrier?.stream(add,this.tick)
    if(this.origin&&++this.origin.stage%8===0)this.origin.pending=true
  }

  get airborne(){return this.loss>=2}
  snapshot(){return snapshot(this)}
  traffic(){return Array.from(this.actors.values(),({target,body})=>({...target,q:body.rotation(),p:this.absolute(body.translation()),velocity:body.linvel()}))}

  private moveTraffic(plans:Solid[],step:number){
    this.carrier?.move(this.tick,step)
    for(const plan of plans){
      const a=this.actors.get(plan.id)
      if(!a) continue
      const b=a.body
      // A released vehicle keeps the solved momentum and road contacts.
      // This latch is stored in Rapier's own checkpoint, including rebases.
      if(b.gravityScale()!==0)continue
      const targetV=scale(sub(plan.p,a.target.p),HZ)
      const targetW=scale(mul(plan.q,invert(a.target.q)),2*HZ)
      const delta=mul(plan.q,invert(b.rotation()))
      const direction=delta.w<0?-1:1
      const accel=sum(scale(sub(targetV,b.linvel()),plan.family?13:8),scale(sub(this.local(plan.p),b.translation()),plan.family?44:8))
      const alpha=sum(scale(sub(targetW,b.angvel()),plan.family?16:10),scale(delta,direction*(plan.family?58:24)))
      // Explicit external trajectory drive, finite mass with capped response.
      b.applyImpulse(scale(limit(accel,plan.family?14:8),1450*dt),true)
      b.applyTorqueImpulse(scale(limit(alpha,12),950*dt),true)
      if(step===profile.substeps-1)a.target=plan
    }
  }

  private releaseTraffic(before:Map<R.RigidBody,ReturnType<typeof state>>){
    const tune=profile.trafficCrash
    for(const {body} of this.actors.values()){
      if(body.gravityScale()!==0)continue
      const prior=before.get(body)!
      // Only a solved hit counts. A speculative contact or overlap with
      // street furniture cannot switch the driver off. Include a side clip
      // carrying mostly angular impulse, and car-to-car chain reactions.
      if(norm(sub(body.linvel(),prior.v))<tune.linearDelta&&norm(sub(body.angvel(),prior.w))<tune.angularDelta)continue
      let hit=false
      const shape=body.collider(0)
      this.world.contactPairsWith(shape,other=>{
        if(!other.parent()?.isDynamic())return
        this.world.contactPair(shape,other,m=>{
          for(let i=0;i<m.numContacts();i++)if(m.contactImpulse(i)>0)hit=true
        })
      })
      if(!hit)continue
      body.setGravityScale(1,true)
      body.setAngularDamping(tune.angularDamping)
      shape.setFriction(tune.friction)
    }
  }

  private startTick(a:Actions){
    for(const key of ['throttle','brake','pitch','steer','roll'] as const){
      if(!Number.isFinite(a[key])||Math.abs(a[key])>1||((key==='brake'||key==='throttle')&&a[key]<0))throw Error('Bad input '+key)
    }
    const speed=norm(this.cell.linvel())
    if(this.track.endless)this.spin.prepare(this,a,speed)
    // A tap locks the rear contact patches. On release, a rolling rear
    // tire can take lateral load again. Only reserve that grip if the
    // driver unwinds the steering or countersteers while easing off.
    const pedal=this.response
    const supported=this.rails[2].wheel.contact&&this.rails[3].wheel.contact&&!this.airborne
    if(!supported||this.reverse||this.roof||this.hull||speed<6||this.spin.phase==='catch'){
      pedal.rearTicks=pedal.catchGrip=pedal.slideTap=0
    }else if(a.handbrake){
      // Only an established slide can use the extra countersteer range.
      // Pulling the lever on entry must still rotate the car normally.
      if(!pedal.rearTicks)pedal.slideTap=this.track.drivetrain==='rwd'&&this.rally&&Math.abs(this.rally.slip)>9?Math.sign(this.rally.slip):0
      pedal.rearTicks=Math.min(50,pedal.rearTicks+1)
      if(pedal.rearTicks>26)pedal.slideTap=0
      pedal.catchGrip=0
    }else{
      if(pedal.rearTicks){
        const held=pedal.rearTicks
        pedal.catchGrip=Math.min(1,held/9,Math.max(0,(46-held)/18))
        if(pedal.slideTap)pedal.catchGrip*=Math.min(1,(27-held)/8)
        pedal.rearTicks=0
      }else pedal.catchGrip=Math.max(0,pedal.catchGrip-1/(pedal.slideTap?52:34))
      if(!pedal.catchGrip||pedal.slideTap*(this.rally?.slip??0)<2)pedal.slideTap=0
    }
    const rescue=this.righting,localUp=rotate(invert(this.cell.rotation()),UP)
    if(rescue.cooldown>0)rescue.cooldown--
    const tipped=localUp.y<.44&&speed<7.5&&(this.hull||this.roof||this.rails.some(r=>r.wheel.contact))
    if(this.rally){
      const k=this.boxed
      if(this.blocked&&Math.abs(this.blocked.normal.y)<.24){
        k.age=0;k.normal=unit(vec(this.blocked.normal.x,0,this.blocked.normal.z))
      }else k.age=Math.min(999,k.age+1)
      if(k.age<54&&a.recover&&!rescue.cooldown&&!tipped&&speed<2.8&&localUp.y>.62&&this.grounded){
        // A low-speed shunt, in the contact normal only. Use the existing
        // recovery hold so it cannot be used as acceleration on clear roads.
        if(++k.hold>=32){
          for(const b of [this.cell,...this.rails.map(r=>r.body)])b.applyImpulse(scale(k.normal,4.25*b.mass()),true)
          k.hold=0;rescue.cooldown=2*HZ
        }
      }else k.hold=0
    }
    if(a.recover&&tipped&&!rescue.cooldown&&!rescue.remaining){
      if(++rescue.hold>=24){
        rescue.direction=Math.abs(localUp.x)>.16?-Math.sign(localUp.x):a.steer>0?-1:1
        rescue.remaining=100;rescue.cooldown=172;rescue.hold=0
      }
    }else rescue.hold=0
    if(rescue.remaining>0)rescue.remaining--
    const turn=this.track.mode==='descent'?-a.steer*this.rally!.prepare(a,this.rails,speed):-a.steer*.58/(1+.0058*speed*speed)
    const yard=this.track.mode==='yard'
    let target=this.airborne?0:turn
    if(!this.airborne&&this.rally&&this.track.drivetrain==='rwd'&&!a.handbrake&&a.steer*this.rally.slip<0){
      // The steering lock normally tapers with speed. Return some rack
      // travel for a driver's actual countersteer during a powered slide.
      const slide=Math.min(1,Math.max(0,(Math.abs(this.rally.slip)-6)/16))
      target=clamp(target*(1+.62*slide),.58)
    }
    const catching=pedal.slideTap*a.steer<0&&this.rally&&this.rally.slip*pedal.slideTap>0
    if(catching){
      // Recover some steering travel lost to high-speed rack reduction.
      // Use only the player's opposite input. Return it as sideslip settles.
      const angle=Math.abs(this.rally!.slip)
      const weight=Math.min(1,a.handbrake?(27-pedal.rearTicks)/8:pedal.catchGrip*2)*Math.min(1,angle/15)
      const lock=-a.steer*Math.min(.58,.22+angle*.019)
      if(Math.abs(lock)>Math.abs(target))target+=weight*(lock-target)
    }
    if(this.track.plateau&&this.track.endless){
      // Set up before steering. Once speed is reduced, limit only excess
      // rack travel beyond the tire's useful slip range. No path following.
      const m=this.trail,amount=Math.abs(a.steer)
      if(this.airborne||this.reverse||a.handbrake||this.hull||this.roof||speed<6){
        m.braking=m.reserve=m.weight=0
      }else{
        m.braking=a.brake>.65&&amount<.4&&speed>11?Math.min(24,m.braking+1):0
        m.reserve=m.braking>=18?60:Math.max(0,m.reserve-1)
        if(m.reserve&&a.brake<.6&&amount>.74&&speed<22)m.weight=Math.min(1,m.weight+.12)
        else m.weight=Math.max(0,m.weight-.016)
        if(m.weight){
          const bound=Math.atan(30.5/(speed*speed))+.048
          target+=(clamp(target,bound)-target)*m.weight
        }
      }
    }
    this.steer+=yard?clamp(turn-this.steer,2.4/HZ):clamp((target-this.steer)*.185,(catching?4.25:2.8)/HZ)
    // Pressure and torque rise/fall in physical time. The raw controls
    // remain authoritative for edges, qualification and neutralization.
    const r=this.response
    r.throttle=yard?a.throttle:r.throttle+.145*(a.throttle-r.throttle)
    r.brake=yard?a.brake:r.brake+.21*(a.brake-r.brake)
    if(!this.airborne)r.yawWait=3
    else if(r.yawWait)r.yawWait--
    if(this.track.mode!=='descent'&&a.brake>0&&!a.throttle&&this.rails.some(r=>r.wheel.contact)){
      if(!this.reverse) this.qualification=speed<=.5?this.qualification+1:0
      this.reverse=this.qualification>=42
    } else { this.reverse=false; this.qualification=0 }
    if(this.rally){
      if(this.airborne&&this.flight.free===1){
        const launch=rotate(invert(this.cell.rotation()),this.cell.angvel())
        this.flight.launchRoll=Math.abs(launch.z)>1.4?launch.z:0
        this.flight.launchPitch=Math.abs(launch.x)>1.35?launch.x:0
      }
      this.flight.controls(a,this.airborne)
      if(a.kick&&this.tools.kick&&!a.handbrake&&a.brake<.1&&this.rails.some(r=>r.wheel.contact)){
        this.flight.charge=0
        this.timer.kick=profile.tools.kick
        this.tools.kick=false
      }
      return
    }
    for(const key of Object.keys(this.tools) as Tool[]){
      if(!a[key]||!this.tools[key])continue
      if(key==='clamp'&&!this.rails.some(r=>r.wheel.contact))continue
      if(key==='trim'&&!this.airborne)continue
      this.timer[key]=profile.tools[key];this.tools[key]=false
    }
  }

  private tireContact(r:Rail,q:R.Rotation){
    const {wheel,body}=r, spring=profile.spring
    const active=this.track.mode!=='yard', ride=profile.suspension
    const extension=(active?ride.extension:spring.extension)+this.lift
    const rotation=body.rotation(), mount=sum(body.translation(),rotate(rotation,r.socket))
    const up=rotate(rotation,UP)
    // Fixed inboard steering rack. The rod changes angle as the outer socket moves.
    const shift=dot(sub(r.position(),r.anchor),r.axis)
    const toe=r.side*Math.atan2(.12*shift,.44)
    const steer=wheel.steer=(r.index<2?this.steer:0)+toe
    const steerAxis=rotate(rotation,vec(-Math.sin(steer),0,-Math.cos(steer)))
    const cast=!wheel.failed&&up.y>.25&&this.world.castShape(mount,identity,scale(up,-1),
      this.tire,0,extension,true,R.QueryFilterFlags.EXCLUDE_SENSORS,group)
    const valid=cast&&cast.normal1.y>.35&&dot(up,cast.normal1)>.42&&this.solids.has(cast.collider.handle)
    const length=valid?cast.time_of_impact:extension
    r.length=Math.max(spring.maxBump,length)
    const center=sub(mount,scale(up,r.length))
    wheel.center=sum(coreOffset,rotate(invert(q),sub(center,this.cell.translation())))
    wheel.contact=false; wheel.load=0
    wheel.surface=undefined;wheel.contactPoint=undefined;wheel.lateralSlip=wheel.slipSpeed=0;wheel.locked=false
    if(!valid||!cast)return
    const surface=this.solids.get(cast.collider.handle)!
    if(surface.kind==='road')this.flight.normal={...cast.normal1}
    const n=cast.normal1
    const point=sub(sub(mount,scale(up,length)),scale(n,this.tire.radius))
    const support=cast.collider.parent()
    const v=sub(body.velocityAtPoint(point),support?.velocityAtPoint(point)??zero)
    const approach=-dot(v,n)
    // Asymmetric damping, progressive end travel and a separate bump stop.
    const elastic=active?(extension-length)*ride.k+ride.progressive*Math.max(0,.27-length)**2
      :(extension-length)*spring.k
    const landing=this.rally&&(this.flight.free>=36||this.flight.first>=0||this.tick-(this.flight.landing?.tick??-1000)<24)
    const rebound=landing?9300:ride.reboundDamping
    const damping=active?(approach<0?rebound:ride.bumpDamping):spring.c
    const edge=this.track.plateau&&surface.family==='ribbon'&&!landing&&up.y>.76?
      edgeSpring(this.response,r.index,this.tick,dot(up,n),approach,length-this.lift,dot(v,v)):0
    const baseLoad=Math.min(37000,Math.max(0,elastic+edge+approach*damping+Math.max(0,spring.maxBump-length)*spring.bumpStop))
    // Hydraulic end stroke: absorb excess normal kinetic energy over the
    // remaining compression distance. No rebound energy from this damper.
    // Limit impulse to a fraction of one corner's approaching momentum.
    // Open the high-speed compression circuit at touchdown. The whole
    // suspension stroke can absorb a long drop before the hull bottoms.
    const threshold=landing?1.5:11
    const overspeed=Math.max(0,approach-threshold)
    const capture=up.y>.55&&n.y>.75&&length>0?
      Math.min(overspeed*250/dt,(landing?420:270)*overspeed*(approach+threshold)/(2*Math.max(.075,length-.16))):0
    return {surface,point,n,v,approach,steerAxis,support,load:baseLoad+capture}
  }

  private tireForces(r:Rail,a:Actions,c:NonNullable<ReturnType<Simulation['tireContact']>>){
    const {wheel,body}=r
    const {surface,point,n,v,approach,steerAxis,support,load}=c
    this.contacts.observe('wheel'+r.index,surface.id,approach,this.absolute(point),load*dt,true,n,v)
    wheel.contact=load>0
    wheel.load=load
    if(!load)return false
    const right=unit(cross(steerAxis,n)), heading=cross(n,right)
    const long=dot(v,heading), lateral=dot(v,right)
    const rear=r.index>=2,lock=rear&&a.handbrake
    const rwd=this.track.drivetrain==='rwd'
    wheel.surface=surface.surface??'asphalt'
    wheel.contactPoint=this.absolute(point)
    wheel.lateralSlip=lateral
    wheel.locked=lock
    wheel.slipSpeed=Math.sqrt(lateral*lateral+(lock?long*long:0))
    r.spinRate=lock?0:-long/this.tire.radius
    wheel.spin=(wheel.spin+r.spinRate*dt)%(2*Math.PI)
    const tire=this.track.mode==='descent'
      ?this.rally!.forces(wheel,wheel.surface,rear,this.response,long,lateral,lock,rwd)
      :roadForces(load,long,lateral,rear,rwd,lock,this.reverse,a,this.track.mode==='fare'?this.response:undefined,
        this.track.endless?wheel.surface:undefined)
    if(this.trail.weight&&rear&&!lock&&wheel.surface!=='grass'){
      // A small rear brake bias correction saves part of the rear friction
      // circle for catching a slide after the driver eases off the pedal.
      if(long>0&&tire.longitudinal<0)tire.longitudinal*=1-.29*this.trail.weight
      tire.side*=1+.14*this.trail.weight
    }
    // The last part of the pedal requests the performance map. Reserve
    // grip for the turn, and do not amplify reverse, braking or a slide.
    if(this.rally&&!lock&&!a.handbrake&&!this.reverse&&tire.longitudinal>0&&long>=0&&wheel.surface!=='grass'){
      const pedal=Math.max(0,(this.response.throttle-.55)/.45)
      const grip=1/(1+lateral*lateral*.21)
      const loose=wheel.surface==='dirt'||wheel.surface==='snow'
      // Make a full-pedal restart quicker after a stop without raising terminal speed.
      const restart=Math.max(0,Math.min(1,(24-long)/12))
      const extra=this.track.mode==='descent'?.12:loose?.15+.09*restart:.28+.27*restart
      tire.longitudinal*=1+extra*pedal*pedal*grip
    }
    if(rwd&&rear&&!lock&&!this.reverse&&wheel.surface!=='grass'){
      const slip=this.rally?.slip??Math.atan2(-lateral,Math.max(.1,long))*180/Math.PI
      powerOversteer(tire,long,this.response.throttle,a.steer,slip,this.response.brake)
    }
    if(wheel.surface==='grass'&&this.rally&&!lock){
      if(this.track.mode==='fare')tire.grip=load*.82
      // Rolling resistance rises with speed on soft ground. A timed
      // boost can push through, but it cannot restore lateral grip.
      tire.longitudinal-=clamp(long*190,3700)*(this.timer.kick?.2:1)
    }
    if(rear&&!lock&&this.response.catchGrip&&long>4&&wheel.surface!=='grass'){
      const angle=this.rally?.slip??Math.atan2(-lateral,long)*180/Math.PI
      const unwind=1-Math.min(1,Math.max(0,(a.steer*Math.sign(angle)-.06)/.35))
      const reserve=this.response.catchGrip*unwind*Math.min(1,Math.abs(angle)/9)*
        Math.max(0,1-this.response.throttle**2)*Math.max(0,1-this.response.brake*2)
      // Change the slip stiffness and drive demand, still limited by
      // the same contact patch. No artificial restoring yaw or pose snap.
      tire.side*=1+.42*reserve
      if(tire.longitudinal>0)tire.longitudinal*=1-.48*reserve
    }
    if(this.tune.tires){
      // Taller gearing trades pull for tread grip. The locked wheel and
      // soft turf keep their existing drag laws, regardless of wheel size.
      const compound=1+(this.tread/profile.wheel.width-1)*.52
      tire.grip*=compound
      tire.side*=compound
      if(!lock&&wheel.surface!=='grass'&&a.throttle>0&&a.brake===0&&tire.longitudinal>0){
        tire.longitudinal*=profile.spring.radius/this.tire.radius
      }
    }
    const f=sum(scale(heading,clamp(tire.longitudinal,tire.grip)),scale(right,tire.side))
    const impulse=scale(sum(scale(n,load),limit(f,tire.grip)),dt)
    body.applyImpulseAtPoint(impulse,point,true)
    if(support?.isDynamic())support.applyImpulseAtPoint(scale(impulse,-1),point,true)
    if(this.timer.clamp)this.cell.applyImpulse(scale(n,-2000*dt),true)
    return true
  }

  private drive(a:Actions){
    const b=this.cell,q=b.rotation(),v=b.linvel()
    let support=false
    if(!this.tune.roll){
      // Preserve the stock order, including responses from dynamic supports.
      for(const r of this.rails){
        const c=this.tireContact(r,q)
        if(c&&this.tireForces(r,a,c))support=true
      }
    }else for(const i of [0,2]){
      const l=this.rails[i],r=this.rails[i+1]
      const left=this.tireContact(l,q),right=this.tireContact(r,q)
      if(left&&right&&dot(left.n,right.n)>.9){
        // Couple only the difference in suspension travel. Equal and opposite
        // corrections retain axle heave. Soft removes a fraction of the stock
        // wheel rate in roll; neither setting can pull a wheel into the road.
        const rate=this.track.mode==='yard'?profile.spring.k:profile.suspension.k
        const bar=this.tune.roll<0?.49:-.225
        const delta=clamp((r.length-l.length)*rate*bar,.66*Math.min(left.load,right.load))
        left.load+=delta;right.load-=delta
      }
      if(left&&this.tireForces(l,a,left))support=true
      if(right&&this.tireForces(r,a,right))support=true
    }
    if(this.track.endless&&support)this.spin.drive(this)
    const help=this.righting
    if(help.remaining>0){
      const y=rotate(q,UP).y
      if(y>.94)help.remaining=0
      else{
        const rate=rotate(invert(q),b.angvel()).z
        const target=help.direction*(y<.1?3.7:2.1)
        // A limited self-righting winch action: rock about the body axis
        // with counter-torque as it approaches its wheels. No pose writes.
        const turn=clamp((target-rate)*7200,15400)
        b.applyTorqueImpulse(rotate(q,vec(0,0,turn*dt)),true)
      }
    }
    const speed=norm(v)
    const pull=this.rally&&support&&!a.handbrake&&!this.reverse?
      Math.max(0,(this.response.throttle-.5)*2)*Math.max(0,Math.min(1,(speed-12)/15)):0
    b.applyImpulse(scale(v,-dt*(9+(5.35-1.84*pull)*speed)),true)
    if(this.timer.kick&&(!this.rally||support))b.applyImpulse(scale(rotate(q,forward),dt*21600),true)
    const boost=this.rally?.boost
    if(boost&&support&&!a.handbrake&&a.brake<.1&&!this.rails.some(r=>r.wheel.surface==='grass')){
      const extra=this.track.plateau&&!this.timer.kick&&!this.flight.surge?this.rally!.extraThrust(speed):0
      b.applyImpulse(scale(rotate(q,forward),dt*(profile.rally.boostN+extra)*(.55+.45*boost)*a.throttle),true)
    }
    const flight=this.flight,tune=profile.course
    if(this.track.endless){
      // Crossing soft ground on the power stroke carries the wheels over
      // the turf. Once they dig in, turf drag acts in the ground plane
      // in addition to the reduced grip available to steer or accelerate.
      const turf=this.rails.filter(r=>r.wheel.contact&&r.wheel.surface==='grass').length
      flight.skim=Math.max(0,flight.skim-dt)
      if(turf&&this.timer.kick>0&&flight.turfTime<.36&&norm(v)>14)flight.skim=1.85
      flight.turfTime=turf>=2?flight.turfTime+dt:Math.max(0,flight.turfTime-4*dt)
      if(!turf&&!flight.turfTime)flight.skim=0
      if(turf>=2&&flight.normal&&flight.turfTime>.22&&!flight.skim){
        const n=unit(flight.normal),plane=sub(v,scale(n,dot(n,v)))
        const drag=Math.min(1,(flight.turfTime-.22)*4)*turf/4
        b.applyImpulse(scale(limit(plane,7),-dt*2450*drag),true)
      }
    }
    if(support&&flight.normal&&(flight.surge||flight.scrub)){
      const n=unit(flight.normal)
      const plane=(v:V)=>sub(v,scale(n,dot(v,n)))
      if(flight.surge&&!a.handbrake&&a.brake<.1&&!this.rails.some(r=>r.wheel.surface==='grass')){
        const strength=.45+.55*flight.surge/tune.landingTicks
        const extra=this.track.plateau&&!this.timer.kick&&flight.landing&&flushAngle(flight.landing.angle)?
          profile.precision.flushExtraN*a.throttle:0
        b.applyImpulse(scale(unit(plane(rotate(q,forward))),dt*(tune.landingN+extra)*strength),true)
      }
      if(flight.scrub){
        const drag=flight.landing?.grade==='Hard'?1620:800
        b.applyImpulse(scale(plane(v),-dt*drag*flight.scrub/tune.dragTicks),true)
      }
    }
    const budget=this.rally?tune:profile.air
    if(this.airborne&&!support&&!this.hull&&!help.remaining&&this.air.impulse<budget.maxImpulse){
      const w=rotate(invert(q),b.angvel())
      const trim=this.rally?flight.free<=profile.tools.trim:this.timer.trim>0
      // Torque only, directed by local angular velocity, with no orientation target.
      function control(rate:number,input:number,limit:number,torque:number){
        if(!input&&Math.abs(rate)>limit*1.4)return 0
        const correction=clamp((limit*input-rate)*1.6,1)
        if(correction*rate>0 && Math.abs(rate)>limit)return 0
        return torque*dt*correction
      }
      const yaw=this.response.yawWait?0:-a.steer
      const rollLimit=trim?profile.air.trimRate:profile.air.rollRate
      const rollTorque=trim?profile.air.trimRoll:profile.air.roll
      let roll=control(w.z,-a.roll,rollLimit,rollTorque)
      let pitch=flight.flip?control(w.x,a.pitch,tune.flipRate,tune.flipTorque):control(w.x,a.pitch,1.75,trim?6050:4250)
      if(this.rally){
        // A bank or a single-wheel launch can start the rotation. Preserve
        // that momentum until the driver opposes it. From a level lip the
        // stick first trims the bank; a long hold commits to a barrel roll.
        const assist=flight.launchRoll
        if(assist&&Math.abs(a.roll)<.04&&w.z*assist>0)roll*=.09
        else if(Math.abs(a.roll)>.32&&w.z*a.roll<=0){
          const buildup=Math.min(1,Math.max(0,(flight.rollHeld-26)/48))
          const carry=Math.max(0,Math.min(1,-a.roll*assist/2))
          const authority=Math.max(carry,buildup)
          const travel=(Math.abs(a.roll)-.32)/.68
          const target=.32*rollLimit+travel*(1.6+authority*2.65-.32*rollLimit)
          roll=control(w.z,-Math.sign(a.roll),target,rollTorque*(1-.48*travel*(1-authority)))
        }
        if(flight.launchPitch*w.x>0){
          if(Math.abs(a.pitch)<.04)pitch*=.14
          else if(a.pitch*w.x>0&&!flight.flip){
            // A nose kick from the lip contributes the first part of a flip.
            // Preserve inertia on a light touch, add energy only with intent.
            pitch=control(w.x,a.pitch,Math.min(tune.flipRate,Math.abs(flight.launchPitch)+1.2),7450)
          }
        }
      }
      const angularImpulse=vec(pitch,
        flight.yawControl?control(w.y,yaw*flight.yawRate/tune.yawRate,tune.yawRate,tune.yawTorque):control(w.y,yaw,1.35,trim?4720:3120),
        roll)
      const work=Math.max(0,dot(w,angularImpulse))
      if(this.air.work+work<=budget.maxWork&&this.air.impulse+norm(angularImpulse)<=budget.maxImpulse){
        b.applyTorqueImpulse(rotate(q,angularImpulse),true)
        this.air.work+=work;this.air.impulse+=norm(angularImpulse)
      }
    }
    return support
  }

  private breakProps(before:Map<R.RigidBody,ReturnType<typeof state>>){
    if(!this.props.size)return
    const policy=profile.props
    const strikes:Strike[]=[]
    const test=(part:string,shape:R.Collider,body:R.RigidBody,direct:boolean)=>{
      const motion=before.get(body)!
      this.world.intersectionPairsWith(shape,other=>{
        const s=this.solids.get(other.handle)
        if(!s||s.kind!=='prop'||this.broken.has(s.id))return
        // Sensor pairs do not have solver manifolds. Ask the same shapes
        // for a witness and project pre-solve relative point motion on it.
        const hit=shape.contactCollider(other,.015)
        if(!hit)return
        const normal=hit.normal2,point=hit.point1
        const closing=-dot(velocity(motion,point),normal)
        const mmps=Math.floor(Math.max(0,closing)*1000+.5)
        if(mmps<policy.breakMmps)return
        const speed=mmps/1000
        const impulse=Math.min(policy.capNs,speed*(s.family==='sign'?policy.signImpulseKg:policy.crateImpulseKg))
        strikes.push({body,normal,event:{part,id:s.id,speed,point:this.absolute(point),direct,impulse,normal,relative:velocity(motion,point),
          tick:this.tick,substep:this.contacts.substep,epoch:this.epoch}})
      })
    }
    for(const part of this.parts)test(part.id,part.shape,part.body,true)
    for(const [id,a] of this.actors)test(id,a.body.collider(0),a.body,false)
    for(const d of this.debris)test('detached'+d.index,d.collider,d.body,false)
    // Earliest substep wins. Ties within a substep use stable parent and
    // part IDs. Capture credit before the substep's separation boundary.
    const cmp=(a:string,b:string)=>a===b?0:a<b?-1:1
    strikes.sort(({event:a},{event:b})=>cmp(a.id,b.id)||cmp(a.part,b.part))
    for(const {body,normal,event} of strikes){
      const {part,id,speed,point,impulse,direct}=event
      if(this.broken.has(id))continue
      this.broken.add(id)
      this.breaks.push(event)
      this.pendingRemoval.push(id)
      if(direct)this.contacts.observe(part,id,speed,point,impulse,true,normal,event.relative,true)
      body.applyImpulseAtPoint(scale(normal,impulse),this.local(point),true)
    }
  }

  /** A glancing masonry strike spends some speed along the wall, reflecting
   * part of the normal velocity. Only a real contact can trigger it. Work
   * in the horizontal plane so a falling car keeps falling. The translating
   * impulse is shared by mass, leaving the solved carrier offsets intact. */
  private reboundFrom(id:string,n:V,velocity:V){
    const tune=profile.masonry
    const prior=this.rebound
    if(prior&&this.tick+1-prior.tick<tune.quietTicks&&dot(n,prior.normal)>.35)return
    const start=vec(velocity.x,0,velocity.z),incoming=-dot(n,start)
    if(incoming<tune.minimum)return
    const bodies=[this.cell,...this.rails.map(r=>r.body)]
    let momentum=zero,mass=0
    for(const b of bodies){
      mass+=b.mass()
      momentum=sum(momentum,scale(b.linvel(),b.mass()))
    }
    const current=vec(momentum.x/mass,0,momentum.z/mass)
    const tangent=unit(vec(-n.z,0,n.x))
    const before=norm(start),along=dot(start,tangent)
    const scrape=.93-.22*incoming/before
    // Never amplify a skid or inject tangential speed lost in the solver.
    const carry=Math.sign(along)*Math.min(Math.abs(along)*scrape,Math.max(0,Math.sign(along)*dot(current,tangent)))
    const outgoing=Math.min(tune.cap,incoming*tune.rest+.4)
    const result=sum(scale(n,outgoing),scale(tangent,carry))
    const delta=sub(result,current)
    for(const b of bodies)b.applyImpulse(scale(delta,b.mass()),true)
    const q=this.cell.rotation(),spin=rotate(invert(q),this.cell.angvel())
    // A rear corner strike can spin the nose *into* the same wall on
    // touchdown. Bias the one contact impulse toward the leading axle.
    // This has no feedback loop, road target or continuing steering force.
    const brake=(rate:number,free:number)=>rate-clamp(rate,free)
    const nose=rotate(q,forward)
    const lever=cross(nose,n).y
    const deflect=dot(nose,n)<.13&&dot(nose,start)>before*.5&&rotate(q,UP).y>.6?
      clamp(lever*Math.min(.99,incoming*.086)-spin.y,1.42):-brake(spin.y,1.55)
    this.cell.applyTorqueImpulse(rotate(q,vec(-590*brake(spin.x,1.25),1360*deflect,-270*brake(spin.z,1.35))),true)
    this.timer.kick=0
    this.flight.surge=0
    this.rebound={tick:this.tick+1,id,normal:n,incoming,outgoing,before,after:norm(result)}
  }

  private solve(){
    const before=new Map<R.RigidBody,ReturnType<typeof state>>()
    for(const {body} of this.parts)before.set(body,state(body))
    for(const a of this.actors.values())before.set(a.body,state(a.body))
    for(const d of this.debris)before.set(d.body,state(d.body))
    const start=before.get(this.cell)!.v
    let strike:{id:string;n:V;closing:number}|undefined
    this.world.step()
    this.releaseTraffic(before)
    this.hull=this.roof=false; this.blocked=undefined
    for(const r of this.rails)r.integrate()
    for(const part of this.parts){
      const origin=before.get(part.body)!
      this.world.contactPairsWith(part.shape,other=>{
        const s=this.solids.get(other.handle)
        if(!s||s.kind==='prop')return
        const obj=other.parent()
        const moving=obj&&before.get(obj)
        this.world.contactPair(part.shape,other,(m,flipped)=>{
          const n=scale(m.normal(),flipped?1:-1)
          // One contact patch can have four equally fast corner witnesses.
          // Their centroid gives a broadside its true centre of pressure.
          let peak=-Infinity,center=zero,count=0,impulse=0
          for(let i=0;i<m.numSolverContacts();i++){
            if(m.solverContactDist(i)>.015)continue
            const p=m.solverContactPoint(i)
            if(!p)continue
            const v=sub(velocity(origin,p),moving?velocity(moving,p):zero)
            const approach=-dot(n,v)
            if(approach>peak+.3){center=zero;count=0}
            if(approach>=peak-.3){center=sum(center,p);count++}
            peak=Math.max(approach,peak)
            if(i<m.numContacts())impulse+=m.contactImpulse(i)
            if(n.y>=.2&&approach>=-.25){
              this.hull=true
              if(part.id==='roof')this.roof=true
            }
            if(s.kind==='wall'&&Math.abs(n.y)<.5)this.blocked={id:s.id,normal:n}
          }
          if(count){
            const p=scale(center,1/count)
            const v=sub(velocity(origin,p),moving?velocity(moving,p):zero)
            this.contacts.observe(part.id,s.id,peak,this.absolute(p),impulse,true,n,v)
            if((s.family==='facade'||s.family==='cross-wall')&&Math.abs(n.y)<.3&&peak>0){
              const normal=unit(vec(n.x,0,n.z)),closing=-dot(start,normal)
              if(!strike||closing>strike.closing)strike={id:s.id,n:normal,closing}
            }
          }
        })
      })
    }
    if(strike)this.reboundFrom(strike.id,strike.n,start)
    this.breakProps(before)
    for(const d of this.debris){
      if(d.clear)continue
      const local=rotate(invert(this.cell.rotation()),sub(d.body.translation(),this.cell.translation()))
      if(Math.abs(local.x)>1.36||Math.abs(local.z)>2.74||Math.abs(local.y)>1.4){
        d.collider.setCollisionGroups(environment)
        d.clear=true
      }
    }
    for(const r of this.rails){
      if(!r.wheel.failed||this.debris.some(d=>d.index===r.index))continue
      const d=detach(this.world,r,this.tick,this.contacts.substep,++this.epoch,this.tire.radius,this.tread)
      d.release.p=this.absolute(d.release.p)
      this.debris.push(d)
      r.wheel.contactPoint=undefined;r.wheel.locked=false
      r.wheel.slipSpeed=r.wheel.lateralSlip=r.spinRate=0
    }
  }

  step(a:Actions,traffic:Solid[]){
    if(this.wreck)return this.read()
    this.startTick(a)
    this.flight.normal=undefined
    for(const id of this.pendingRemoval){
      this.props.get(id)!.setEnabled(false)
      this.props.delete(id)
    }
    this.pendingRemoval.length=0
    let supported=false
    for(let i=0;i<profile.substeps;i++){
      this.contacts.substep=i
      this.moveTraffic(traffic,i)
      const wheelSupport=this.drive(a)
      // Current wheel queries still use the old broad phase. The following
      // solve updates all AABBs before queries run again. No extra step.
      if(this.origin?.pending)this.shift()
      this.solve()
      supported=wheelSupport||this.hull
    }
    this.grounded=supported?Math.min(12,this.grounded+1):0
    if(this.grounded>=12)this.air.impulse=this.air.work=0
    this.loss=supported?0:Math.min(2,this.loss+1)
    this.impacts=this.contacts.reduce(this.tick)
    const q=this.cell.rotation(),p=sub(this.cell.translation(),rotate(q,coreOffset))
    this.skin.update(this.impacts,{p:this.absolute(p),q},this.rails,this.tick+1)
    this.syncShell()
    this.wreck=this.skin.fatal
    if(this.rebound?.tick===this.tick+1)this.flight.interrupted=true
    this.flight.update(this.world,p,q,this.cell.linvel(),this.rails,this.airborne,this.hull,this.tick+1,
      this.impacts.reduce((hi,e)=>Math.max(hi,e.speed),0),!!this.rally,!!this.track.plateau)
    this.rally?.finish(a,this.track.plateau?this.absolute(this.cell.translation()):this.cell.translation(),this.cell.rotation(),this.cell.linvel(),this.cell.angvel(),
      this.rails,this.wreck||this.rebound?.tick===this.tick+1||this.impacts.some(e=>e.speed>=profile.heavyThresholdMmps/1000||!!this.track.plateau&&e.direct&&!e.breakaway&&e.speed>=4),!!this.track.plateau)
    if(this.rally){
      const road=this.grounded>0&&!this.hull&&!this.wreck&&!this.rails.some(r=>r.wheel.surface==='grass')
      this.flight.finish(a,this.tick+1,this.timer.kick,this.rally.boost,norm(this.cell.linvel()),road,!!this.track.plateau,this.rally.perfect)
      this.tools.kick=this.flight.charge===1
    }
    for(const key of Object.keys(this.timer) as Tool[]) if(this.timer[key])this.timer[key]--
    if(this.track.endless)this.spin.finish(this)
    this.tick++
    return this.read()
  }

  private syncShell(){
    // Reduce only the struck side of a density-zero collision proxy. An
    // isolated door can cave in further than the stiff floor beneath it.
    // Quantization keeps small abrasions from rebuilding contact manifolds.
    const {sections:s,doorWidth:d,railWidth:r}=this.skin
    let lower=false,upper=false
    for(let i=0;i<2;i++){
      const dent=Math.max(s[15+i],.65*Math.max(s[8+i],s[10+i])+.35*Math.min(s[8+i],s[10+i]))
      const side=Math.max(0,Math.round((dent-.4)*12))*.009
      const top=Math.max(0,Math.round((s[17+i]-.3)*10))*.012
      if(d[i]!==side){d[i]=side;lower=true}
      if(r[i]!==top){r[i]=top;upper=true}
    }
    if(lower){
      const body=this.parts[0].shape
      body.setShape(shell(.87-(d[0]+d[1])/2,.315,1.12).shape)
      body.setTranslationWrtParent(vec((d[0]-d[1])/2,0,0))
    }
    const level=Math.round(s[12]*10)
    if(upper||level!==this.skin.roofLevel){
      this.skin.roofLevel=level
      const dh=.007*level
      const roof=this.parts[1].shape
      roof.setShape(shell(.69-(r[0]+r[1])/2,.315-dh,1.04).shape)
      roof.setTranslationWrtParent(vec((r[0]-r[1])/2,.595-dh,.1))
    }
  }

  repair(){
    if(this.wreck||norm(this.cell.linvel())>2.1)return
    for(const i of this.skin.select(this.rails,this.tick)){
      if(i>=4)continue
      const rail=this.rails[i]
      const dropped=this.debris.findIndex(d=>d.index===i)
      if(dropped>=0){
        const [debris]=this.debris.splice(dropped,1)
        this.world.removeRigidBody(debris.body)
        rail.body.setAdditionalMassProperties(profile.massKg.corner,zero,vec(23,27,14),identity,true)
        rail.body.recomputeMassPropertiesFromColliders()
        this.epoch++
      }
      // Parked workshop operation: rebuild only this support at its socket,
      // with no stored energy in the newly straightened spring.
      const q=this.cell.rotation(),p=sum(this.cell.translation(),rotate(q,rail.anchor))
      rail.rest=rail.compression=rail.plasticWork=0
      rail.body.setTranslation(p,true);rail.body.setRotation(q,true)
      rail.body.setLinvel(this.cell.velocityAtPoint(p),true)
      rail.body.setAngvel(this.cell.angvel(),true)
      rail.joint.configureMotorPosition(0,profile.rail.stiffness,profile.rail.damping)
      rail.wheel.failed=false;rail.wheel.spin=rail.spinRate=0
      this.setRest(rail)
    }
    this.skin.refresh(this.rails);this.syncShell()
    this.world.propagateModifiedBodyPositionsToColliders()
  }

  read():Car{
    const {p,q}=pose(this.cell),v=this.cell.linvel()
    const damage=this.rails.map(r=>Math.min(1,r.rest/profile.rail.intrusion))
    if(!Number.isFinite(p.x+p.y+p.z+q.w+norm(v)+damage.reduce((a,b)=>a+b)))throw Error('Non-finite simulation')
    return {plateau:this.track.plateau,spinStop:this.spin.read(),carrier:this.carrier?.pose(),p:this.absolute(sub(p,rotate(q,coreOffset))),q,v,omega:this.cell.angvel(),speed:norm(v),
      ...(!isStockTune(this.tune)?{tune:this.tune}:{}),
      seed:this.track.seed??42,drivetrain:this.track.drivetrain??'awd',theme:this.track.theme,sandbox:this.track.sandbox,showcase:!!this.track.showcase,
      sections:this.skin.sections.slice(),dents:this.skin.dents.slice(),repaired:this.skin.repaired.slice(),repairTick:this.skin.repairTick,
      recovery:this.righting.remaining>0?1:Math.max(this.righting.hold/24,this.boxed.hold/32),airAim:this.flight.airAim,landing:this.flight.landing,
      drift:this.rally?.read(),flowBoost:this.flight.flowBoost,boostCharge:this.rally?this.flight.charge:undefined,
      detached:this.debris.map(d=>{const wheel=wheelPose(d);wheel.p=this.absolute(wheel.p);return wheel}),
      rails:this.rails.map(r=>({center:sum(coreOffset,r.position()),rest:r.rest,compression:r.compression})),
      wheels:this.rails.map(r=>({...r.wheel})),damage,severity:this.wreck?1:Math.min(.99,Math.max(...damage,...this.skin.sections)),
      airborne:this.airborne,roof:this.roof,hull:this.hull,blocked:this.blocked,rebound:this.rebound,
      reverse:this.reverse,wreck:this.wreck,tools:{...this.tools},impacts:this.impacts,broken:[...this.broken]}
  }
  refill(){
    if(this.wreck)return
    if(this.rally){this.flight.charge=1;this.tools.kick=true}
    else this.tools=inventory()
  }
  recover({p,q}:POSE){
    if(this.wreck)return
    const old=this.read()
    const delta=mul(q,invert(old.q))
    // Recovery returns a measured chassis pose, already at its tuned height.
    p=this.local(p)
    const previous=this.local(old.p)
    for(const b of [this.cell,...this.rails.map(r=>r.body)]){
      b.setTranslation(sum(p,rotate(delta,sub(b.translation(),previous))),true)
      b.setRotation(mul(delta,b.rotation()),true)
      b.setLinvel(zero,true);b.setAngvel(zero,true)
    }
    this.qualification=0;this.reverse=false;this.steer=0
    Object.assign(this.spin,new SpinStop())
    this.trail.braking=this.trail.weight=this.trail.reserve=0
    this.response.throttle=this.response.brake=this.response.yawWait=0
    this.response.rearTicks=this.response.catchGrip=this.response.slideTap=0
    delete this.response.edges
    this.impacts=[];this.grounded=this.loss=0;this.hull=this.roof=false
    this.blocked=undefined
    if(this.track.endless){
      this.timer.kick=0
      this.rebound=undefined
      const charge=this.flight.charge
      Object.assign(this.flight,new Flight(),{charge,landing:undefined,airAim:undefined,flowBoost:undefined})
      Object.assign(this.righting,{hold:0,remaining:0})
      this.boxed.age=999;this.boxed.hold=0
      this.air.impulse=this.air.work=0
      if(this.rally)Object.assign(this.rally,new Rally())
    }
    for(const r of this.rails){
      r.wheel.load=0;r.wheel.spin=0;r.wheel.contact=false;r.spinRate=0
      r.wheel.surface=undefined;r.wheel.contactPoint=undefined;r.wheel.locked=false;r.wheel.slipSpeed=r.wheel.lateralSlip=0
    }
    this.world.propagateModifiedBodyPositionsToColliders()
  }
  dispose(){this.world.free()}
}

const rounded=(p:V)=>vec(Math.round(p.x),Math.round(p.y),Math.round(p.z))

export const createPhysics:CreatePhysics=async track=>{
  await (init??=R.init())
  return new Simulation(track)
}
