import {smooth} from '../art/vehicles/forge'
import type {Dent,V} from '../contracts'

// These offsets are cosmetic responses to the nineteen retained damage
// channels. All patches evaluate in the same ground frame, including trim,
// lettering and inside returns. Only the solver positions tires and hubs.
export const sections=19
const ridge=(d:number,width:number)=>1-smooth(0,width,Math.abs(d))
const pulse=(d:number,width:number)=>ridge(d,width)-.46*ridge(Math.abs(d)-1.08*width,.84*width)

type Stamp=(section:number,dx:number,dy:number,dz:number,wear:number)=>void

/** Bind the secondary folds and contact-free preview once per vertex. */
export function stamp(x:number,y:number,z:number,add:Stamp){
 const side=x<0?-1:1,end=z<0?-1:1,fore=end<0
 const a=Math.abs(x),q=Math.abs(z)
 const corner=(fore?0:2)+(side>0?1:0)
 if(q>.78&&y<1.15){
  const rip=.013*Math.sin(32*y+11*x-7*z)+.009*Math.sin(22*z-15*x+3*y)
  // Local side blow. Crush below the shoulder, then fold the arch outwards
  // along the oblique ridge where thin sheet meets the headlight flange.
  const flank=smooth(.29,.83,a)*smooth(.78,1.31,q)*(1-smooth(1.01,1.15,y))
  if(flank>0){
   const line=q+.28*(y-.63)-.16*a+rip
   const crease=pulse(line-(fore?1.523:1.477),.096)
   const curl=pulse(q-.42*y-1.022-rip,.1)
   const edge=smooth(1.31,1.95,q)
   const dent=ridge(y-.585+rip,.412)*ridge(q-1.693,.62)
   add(corner,side*flank*(-.056*edge-.105*dent+.037*crease-.026*curl),
    flank*(.044*crease-.026*curl+.027*edge+.078*ridge(y-.29,.36)*edge),
    -end*flank*(.073*edge+.021*crease-.026*curl),
    flank*(.3+.42*edge+.43*Math.abs(crease)+.42*dent))
  }
  // Accordion fold between the upper crash rail and splitter. The bottom
  // peels down on one side, while the opposite recovery loop rolls upward.
  const fascia=smooth(1.765,2.21,q)*(1-smooth(.677,.982,y))
  if(fascia>0){
   const offset=fore?-.117:.19
   const shoulder=a+.21*y+rip-.02*end
   const arch=pulse(shoulder-.59,.113)
   const center=ridge(x-offset-.12*(y-.4),.657)
   const crimp=pulse(y-.46+.13*x+rip,.097)
   const lower=1-smooth(.21,.488,y)
   add(fore?4:5,-side*fascia*(.035*arch+.015*a),
    fascia*(lower*(.111*x*end-.046)+.048*arch-.018*crimp),
    -end*fascia*(.08+.102*center+.04*arch+.042*crimp),
    fascia*(.56+.41*center+.23*Math.abs(arch)+.39*lower))
  }
  // Hood / boot skin rolls over the latch and kinks transversely. Reduce
  // lateral displacement along the rolled quarters to keep them seated.
  const lid=smooth(fore?.975:1.46,fore?1.409:1.804,q)*smooth(.605,.893,y)*
   (1-smooth(.554,.885,a))*(1-smooth(1.08,1.15,y))
  if(lid>0){
   const t=q+(fore?.185:-.122)*x+rip
   const hinge=ridge(t-(fore?1.569:1.849),.384)
   const fold=pulse(t-(fore?1.686:1.961)+.032*Math.sin(11*x),.109)
   const hit=ridge(x-(fore?-.229:.264),.74)
   const endLip=smooth(1.902,2.267,q)
   add(fore?6:7,lid*(-.028*x+.017*fold),
    lid*(hinge*(.109+.067*hit)+.084*fold+endLip*(.048*hit-.074)),
    -end*lid*(.107*endLip+.036*hinge+.014*fold),
    lid*(.24+.51*hit+.42*Math.abs(fold)+.11*endLip))
  }
 }
 // Door pockets fit within the fixed sill and hinge lines. Keep a thinner
 // load path up to the frame, so the glass and sash bend together.
 if(z>-.766&&z<.826&&a>.504&&y>.238){
  const front=z<.175,which=(front?8:10)+(x>0?1:0)
  const f=(z-(front?-.766:.175))/(front?.941:.651)
  const rim=smooth(0,.213,f)*(1-smooth(.774,1,f))
  const base=smooth(front?.238:.302,front?.389:.43,y)*(1-smooth(1.165,1.365,y))*smooth(.504,.738,a)*rim
  const u=f-.468+.082*side*(front?1:-1),v=y-(front?.64:.712)
  const r=Math.hypot(u*1.57,v*2.64)
  const wrinkle=pulse(v+u*.327+.017*Math.sin(17*f),.075)
  const welt=pulse(u-.41*v-.147,.132)
  const crush=ridge(r,.78)
  const stress=base*(.61+.63*crush+.4*Math.abs(wrinkle))
  add(which,-side*base*(.024+.128*crush+.029*wrinkle-.021*welt),base*(.019*welt+.024*crush),
   base*(-.035*u+.012*wrinkle),stress)
 }
 // The thin rocker folds up from the lower lip. Keep each side on its
 // own damage channel so a kerb strike cannot crush the opposite sill.
 if(a>.42&&q<1.17&&y<.55){
  const sill=smooth(.42,.774,a)*(1-smooth(.18,.55,y))*(1-smooth(.83,1.17,q))
  const kink=pulse(z-.14*side+.35*y,.178)
  add(x<0?15:16,-side*sill*(.069+.03*kink),sill*(.091+.059*kink),sill*.015*kink,sill)
 }
 // Roof pillars, header, socket pads and taxi lamp follow the same caving
 // sheet. Keep headrests below the compressed canopy at maximum collapse.
 if(y>.955&&z>-.995&&z<1.51){
  const cabin=smooth(-.995,-.786,z)*(1-smooth(1.24,1.51,z))
  const top=smooth(.955,1.425,y)*cabin
  const crease=pulse(z-.146-.27*x+.032*Math.cos(12*x),.168)
  const diagonal=pulse(x+.34-.35*z,.145)
  const bowl=ridge(Math.hypot(x+.247,z+.051),.824)
  const upper=smooth(1.38,1.475,y)
  const knuckle=top*(1-.71*upper)
  add(12,top*(.065-.025*x)+knuckle*.029*diagonal,
   -top*(.153+.046*bowl)+knuckle*(.045*crease-.066*diagonal),
   top*.057+knuckle*.031*crease,top*(.3+.5*bowl+.45*Math.abs(diagonal)))
  const rail=top*smooth(.25,.568,a)
  const elbow=pulse(z+.04*x-.167,.23)
  if(rail>0)add(x<0?17:18,-side*rail*(.086+.044*elbow),-rail*(.138+.037*elbow),
   rail*.045*elbow,rail)
  if(z>.79&&a<.68){
   const sag=smooth(.79,.98,z)*(1-smooth(1.31,1.51,z))*(1-smooth(.43,.68,a))
   const d=sag*(.048+.037*ridge(x-.203,.4))
   if(d>0)add(14,0,-d*.79,-d*.64,sag)
  }
  if(z<-.291&&z>-.99&&a<.68){
   const hit=ridge(Math.hypot(x+.278,(z+.605)*1.36),.421)
   const rim=smooth(-.99,-.781,z)*(1-smooth(-.48,-.291,z))*(1-smooth(.426,.644,a))
   const sag=rim*(.017+.052*hit+.006*Math.sin(19*x+31*y))
   if(rim>0)add(13,0,-.66*sag,.74*sag,rim*(.51+.56*hit))
  }
 }
}

type Hit=Dent & {along:V;across:V;slip:number}
const equal=(a:V,b:V)=>a.x===b.x&&a.y===b.y&&a.z===b.z
function prepare(d:Dent):Hit{
 const {n,shear}=d
 const dot=n.x*shear.x+n.y*shear.y+n.z*shear.z
 let x=shear.x-dot*n.x,y=shear.y-dot*n.y,z=shear.z-dot*n.z
 let length=Math.hypot(x,y,z)
 const slip=Math.min(1,length)
 if(length<.06){
  // Stable horizontal axis for head-on and vertical impacts.
  if(Math.abs(n.y)<.85){x=n.z;y=0;z=-n.x}
  else{x=n.y;y=-n.x;z=0}
  length=Math.hypot(x,y,z)||1
 }
 x/=length;y/=length;z/=length
 return {...d,slip,along:{x,y,z},across:{x:n.y*z-n.z*y,y:n.z*x-n.x*z,z:n.x*y-n.y*x}}
}

/** The Worker serializes complete state every tick. Compare contact values
 * so a fresh clone of a retained dent never triggers another vertex upload.
 * Changing only the normal, location or slip must still invalidate it. */
export class Contacts{
 readonly hits=Array.from({length:sections},()=>[] as Hit[])
 private counts=new Uint8Array(sections)
 active=0
 set(dents?:Dent[]){
  this.counts.fill(0)
  let dirty=0
  this.active=0
  if(dents)for(const d of dents){
   const i=d.section,list=this.hits[i]
   if(!list||d.depth<=0||d.radius<=0)continue
   const j=this.counts[i]++,last=list[j]
   this.active|=1<<(i+4)
   if(last&&last.depth===d.depth&&last.radius===d.radius&&equal(last.p,d.p)&&
     equal(last.n,d.n)&&equal(last.shear,d.shear))continue
   dirty|=1<<(i+4)
   list[j]=prepare(d)
  }
  for(let i=0;i<sections;i++){
   if(this.hits[i].length===this.counts[i])continue
   dirty|=1<<(i+4)
   this.hits[i].length=this.counts[i]
  }
  return dirty
 }
}

/** Sparse deformation targets. Per-section arrays only contain affected
 * vertices. Update them on section changes independently of elastic travel. */
export function targets(rest:Float32Array,datum:{x:number;y:number;z:number}){
 const rows=new Map<number,number[]>()
 let index=0,mask=0
 const add:Stamp=(section,x,y,z,wear)=>{
  if(!wear)return
  mask|=1<<(section+4)
  let data=rows.get(section)
  if(!data)rows.set(section,data=[])
  data.push(index,x,y,z,wear)
 }
 for(;index<rest.length;index+=3){
  stamp(rest[index]+datum.x,rest[index+1]+datum.y,rest[index+2]+datum.z,add)
 }
 const parts=Array.from(rows,([i,data])=>({i,values:Float32Array.from(data)}))
 const offset=new Float32Array(rest.length)
 const stress=new Float32Array(rest.length/3)
 // The projection basis of the strongest scratch at each vertex. A zero
 // scratch weight restores the original paint UVs in bindWear.
 const rub=new Float32Array(rest.length)
 const peak=new Float32Array(stress.length)
 const sum=new Float32Array(stress.length)
 function press(hit:Hit,values:Float32Array,depth:number){
  const {n,p,along:t,across:b,slip,depth:h}=hit
  const inv=1/hit.radius
  const length=.79*slip,width=1-.36*slip
  // Slightly different ridge orientation per strike. This stays fixed
  // when a later snapshot deepens the same impression.
  const bias=.26*Math.sin(p.x*4.77+p.z*6.19+3.02*p.y)
  for(let j=0;j<values.length;j+=5){
   const k=values[j],i=k/3
   const x=rest[k]+datum.x-p.x,y=rest[k+1]+datum.y-p.y,z=rest[k+2]+datum.z-p.z
   const normal=x*n.x+y*n.y+z*n.z
   // The collision proxy can lie just under the visual shell. A short
   // plateau keeps decal, lens, return and skin in register through depth.
   const thickness=1-smooth(.095,.16+.62*hit.radius,Math.abs(normal))
   if(thickness===0)continue
   const along=x*t.x+y*t.y+z*t.z,across=x*b.x+y*b.y+z*b.z
   const u=along*inv,v=across*inv/width
   const trail=Math.min(length,Math.max(0,u))
   const d=u-trail
   const r2=d*d+v*v
   if(r2>=1)continue
   // The folded shoulders flank the pressure trough. Slip pulls its
   // leading edge with the contact and leaves a narrowing rubbed path.
   const support=thickness*smooth(0,.41,values[j+4])
   const r=Math.sqrt(r2)
   const margin=1-smooth(.72,1,r)
   const contact=(1-smooth(.04,.81,r))*(1-.52*trail)
   const line=v+bias*u+.044*Math.sin(9*u+1.7*p.z)
   const flute=pulse(line-.39,.169)-.68*pulse(line+.443,.146)
   const lip=ridge(r-.715,.166)
   const crease=margin*(.182*flute+.075*pulse(u+.31*v-.61,.144))
   const push=h*support*(.945*contact+crease-.132*lip)
   const drag=h*support*slip*(.43*contact+.108*margin*flute)
   const buckle=h*support*margin*(.06*flute-.112*v*contact)
   // Retain some panel-specific latch, sill and hinge response, strictly
   // inside the impact footprint. Nominal preview folds never dictate
   // the location or direction of the actual impact.
   const fold=support*contact*Math.min(.176*depth,.67*h)
   offset[k]+=n.x*push+t.x*drag+b.x*buckle+fold*values[j+1]
   offset[k+1]+=n.y*push+t.y*drag+b.y*buckle+fold*values[j+2]
   offset[k+2]+=n.z*push+t.z*drag+b.z*buckle+fold*values[j+3]
   const load=h*support*margin
   peak[i]=Math.max(peak[i],load)
   sum[i]+=load
   const abrasion=ridge(line,.253)*slip*(1-smooth(.19,.57,Math.abs(d)))
   const wear=support*margin*Math.min(1,.1+5.32*h+.29*depth)*
    (.91*contact+.22*lip+.24*Math.abs(flute)+.86*abrasion)
   if(wear>stress[i]){
    stress[i]=wear
    // A square compression buckles paint but leaves few long gouges.
    // The scratches deepen as the contact slides over the surface.
    rub[k]=.35+.65*smooth(.065,.72,slip)
    rub[k+1]=along*(1.23-.52*slip)+.41
    rub[k+2]=across*1.92+.52+.028*along
   }
  }
 }
 function update(damage:number[],contacts?:Contacts){
  offset.fill(0)
  stress.fill(0)
  peak.fill(0)
  sum.fill(0)
  rub.fill(0)
  for(const {i,values} of parts){
   const depth=damage[i]??0
   const hits=contacts?.hits[i]
   if(hits?.length){
    for(const hit of hits)press(hit,values,depth)
    continue
   }
   if(!depth)continue
   const crush=depth*(.77+.23*depth)
   for(let j=0;j<values.length;j+=5){
    const k=values[j]
    offset[k]+=crush*values[j+1]
    offset[k+1]+=crush*values[j+2]
    offset[k+2]+=crush*values[j+3]
    stress[k/3]=Math.max(stress[k/3],values[j+4]*depth)
   }
  }
  // Shared bumper/fender points often represent one physical event.
  // Blend competing axes, allowing limited extra collapse at intersections
  // without adding a full-depth crater for each adjacent section.
  if(contacts?.active)for(let i=0;i<sum.length;i++){
   if(sum[i]<=peak[i])continue
   const s=Math.min(peak[i]+.18*(sum[i]-peak[i]),.29)/sum[i]
   const k=i*3
   offset[k]*=s;offset[k+1]*=s;offset[k+2]*=s
  }
 }
 return {mask,update,offset,stress,rub}
}
