import {MathUtils,PerspectiveCamera,Vector3} from 'three/webgpu'
import type {Car,Track} from '../contracts'
import type {Settings} from '../dev/graphics/settings'

const {lerp,smoothstep}=MathUtils

/** A single tracking shot along the yard's -Z launch lane. The camera path is
 * measured against the deck and catch, never a replay clock or authored car pose. */
export class Showcase {
 private readonly catchAt:number
 private readonly side:number
 readonly look=new Vector3()
 private settled=0
 private recovered=false
 constructor(track:Track){
  const block=track.solids.find(s=>s.id==='catch')
  this.catchAt=block?-block.p.z:225
  this.side=(block?.p.x??1)<0?-1:1
 }
 show(camera:PerspectiveCamera,actor:Vector3,car:Car,upright:number,s:Settings,dt:number,snap:boolean,impact:number){
  if(snap){this.settled=0;this.recovered=false}
  const station=-actor.z
  const approach=smoothstep(station,0,51)
  const climb=smoothstep(station,63,147)
  const flight=smoothstep(station,117,163)
  const descend=smoothstep(station,155,this.catchAt-6)
  const sky=smoothstep(station,134,167)*(1-smoothstep(station,167,this.catchAt-12))
  const contact=smoothstep(station,this.catchAt-22,this.catchAt+5)
  // Hold the broadside view through every bounce. Only draw in to the damaged
  // quarter once there is sustained support beneath a nearly level body.
  if(!this.recovered){
   const supported=station>this.catchAt&&!car.airborne&&!car.hull&&upright>.86&&
    Math.hypot(car.omega.x,car.omega.z)<1.4&&car.wheels.filter(w=>w.contact).length>=2
   this.settled=supported?this.settled+dt:0
   if(this.settled>=.28)this.recovered=true
  }else this.settled+=dt
  const exit=smoothstep(this.settled,.28,2.35)

  // Low rear quarter → reveal the slope → pace the flight and look down into
  // the landing. The eye stays on the struck side of the car, with world Y up.
  const angle=.76-.68*approach+1.42*climb+.13*flight-.29*descend-.67*exit+.22*sky
  const distance=6.95+1.55*approach+3.8*climb+2.2*flight-4.35*descend-3.28*exit
  const lift=1.38+1.85*approach-.86*climb-2.55*flight+4.1*descend-1.54*contact-.88*exit-3.65*sky
  const focus=.22+2.45*approach-1.39*climb+.26*descend-1.1*contact+.22*exit
  const pitch=.72-.09*climb-.91*flight+.99*contact+.17*exit+.85*sky
  const range=distance+(s.distance-5.9)*.85
  const height=lift+(s.height-2.12)*.75+impact*s.shake*.13
  camera.position.set(Math.sin(angle)*range*this.side,height,Math.cos(angle)*range).add(actor)
  this.look.set(0,pitch,-focus).add(actor)
  camera.lookAt(this.look)
  // Keep the sedan in frame even when the phone is narrower than the roof-to-road arc.
  const vertical=(37+(s.fov-60)*.58)+3*(approach-climb)*Math.min(1,1.8*s.shake)
  const fit=Math.max(1,1.61/Math.max(.38,camera.aspect))
  camera.fov=MathUtils.radToDeg(2*Math.atan(Math.tan(MathUtils.degToRad(vertical*.5))*fit))
  // A side dolly has little radial flow. Fade speed streaks before the airborne profile.
  return lerp(.9,.08,climb)*(1-contact)
 }
}
