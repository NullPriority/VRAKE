import * as T from 'three/webgpu'
import {District} from '../../../scenery/mesh'
import {streetPoint,type EndlessPiece,type EndlessStage} from '../../../world/endless'

const enamel=0x163346,brass=0xb58a50,iron=0x414950
const route={shared:0xffc95c,fast:0xff474c,safe:0x48bfff,stunt:0xffcc2c}

/** Curb furniture is cosmetic. Only the narrow drain plates, studs and
 * approach paint touch the road. Keep luminous surfaces in one unlit
 * batch so neither signs nor glass need a dynamic light or a shadow. */
export function paceFurniture(leg:EndlessStage,district:T.Group){
 const metal=new District(),glass=new District()
 const jumps=new Map<string,number[]>()
 const rows=new Map<number,EndlessPiece[]>()
 for(const m of leg.pieces){
  if(!rows.has(m.station))rows.set(m.station,[])
  rows.get(m.station)!.push(m)
  if(m.kind==='launch'){
   if(!jumps.has(m.branch))jumps.set(m.branch,[])
   jumps.get(m.branch)!.push(m.station)
  }
 }
 for(const m of leg.pieces){
  if(m.shortcut||m.kind==='launch'||m.crossing)continue
  const ramps=jumps.get(m.branch)
  if(ramps?.includes(m.station)||Math.min(m.widthA,m.widthB)<3)continue
  const n=m.station/6
  const next=ramps?.find(s=>s>m.station&&s<=m.station+36)
  const approach=next===undefined||m.plaza?0:(next-m.station)/6
  for(const side of [-1,1]){
   if(m.plaza&&m.plaza!==side)continue
   const wall=side<0?m.leftWall:m.rightWall
   if(m.plaza&&!wall)continue
   const width=(t:number)=>m.widthA+(m.widthB-m.widthA)*t
   const ledge=(t:number)=>m.plaza?Math.min(width(t)*.31,1.85):0
   const edge=(t:number,x:number,h:number)=>streetPoint(m,t,side*(width(t)/2-ledge(t)-x),h)
   const patch=(d:District,a:number,b:number,x:number,w:number,h:number,c:number)=>{
    d.quad(edge(a,x,h),edge(a,x+w,h),edge(b,x+w,h),edge(b,x,h),c)
   }
   // Small retroreflective edge studs. On the last 36 m, groups
   // compress from one to four beats per cut leading into the lip.
   const beats=approach?Math.max(1,5-approach):1
   for(let i=0;i<beats;i++){
    const a=(i+.37)/beats,b=a+(approach?.072:.043)
    const x=m.plaza?.32:wall?.28:.12
    const w=approach?Math.min(1.32,m.width*.11):.23
    patch(metal,a,b,x,w,.036,enamel)
    patch(glass,a+.004,b-.007,x+.022,w-.044,.042,approach?route[m.branch]:0xffe0a4)
    if(approach)patch(glass,a+.004,b-.007,x+w+.045,.167,.042,0xfff8d9)
   }
   // Slotted bronze grates at staggered intervals along the curb.
   if(wall&&!approach&&(n+(side<0?2:0))%4===0){
    const x=m.plaza?.035:.22
    patch(metal,.53,.82,x,.398,.031,iron)
    patch(metal,.541,.809,x+.029,.34,.035,0x121d25)
    for(let j=0;j<10;j++){
     const t=.548+j*.026
     patch(metal,t,t+.009,x+.024,.35,.039,0x8e8680)
    }
    patch(metal,.53,.82,x,.031,.042,brass)
   }
   if(m.branch==='fast'&&side===1&&m.station>=114&&m.station<138)continue
   if(m.plaza||!wall||m.station<6||Math.abs(m.bankA)>.075)continue
   if((n+(side<0?2:0))%4!==1)continue
   const p=edge(.5,-.88,0)
   // A 0.55 m radius lantern on the far side of the guard.
   // Check both ends against every adjacent lane and flaring plaza.
   const clear=rows.get(m.station)!.every(other=>[.37,.63].every(t=>{
    const center=other.a.x+(other.b.x-other.a.x)*t
    const w=other.widthA+(other.widthB-other.widthA)*t
    return Math.abs(p.x-center)>w*.5+.55
   }))
   if(!clear)continue
   const at=(x:number,y:number,z:number)=>({x:p.x+x,y:p.y+y,z:p.z+z})
   metal.cylinder(at,0,-.39,0,.237,.179,1.37,enamel,6)
   metal.cylinder(at,0,.98,0,.195,.102,.18,brass,6)
   metal.cylinder(at,0,1.16,0,.105,.068,3.44,enamel,6)
   metal.cylinder(at,0,3.91,0,.118,.118,.16,brass,6)
   metal.cylinder(at,0,4.46,0,.092,.33,.26,enamel,6)
   glass.cylinder(at,0,4.72,0,.275,.364,.69,0xffe9ac,6)
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    const bar=(x:number,y:number,z:number)=>at(x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a))
    metal.quad(bar(.29,4.72,-.023),bar(.38,5.41,-.023),bar(.38,5.41,.023),bar(.29,4.72,.023),enamel)
   }
   metal.cylinder(at,0,5.41,0,.451,.451,.086,brass,6)
   metal.cylinder(at,0,5.496,0,.47,.06,.31,enamel,6)
   metal.cylinder(at,0,5.806,0,.069,0,.184,brass,6)
  }
 }
 metal.add(district,new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.67,metalness:.19,side:T.DoubleSide}),'curb castings')
 glass.add(district,new T.MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide}),'lanterns and reflectors')
}
