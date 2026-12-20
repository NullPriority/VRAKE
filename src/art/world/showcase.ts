import * as T from 'three/webgpu'
import {assemble,extendStreet,moduleAt,type StreetModule,type Socket} from '../../world/kit'
import {point,direction,distance,v} from '../../world/streets'
import {Batch} from './kit'
import {sampleBlock} from './harbor'
import {batches,deck,grouped,markings,routeTint} from './modules/piece'
import {surfaces} from './modules/surfacing'

/** A second district assembled entirely by snapping to outward-facing ports.
 * The five road builders are shared with the live Lowerworks district. */
export function sampleDistrict(){
 const hub=moduleAt('central',v(0,4,10),0,{kind:'junction',length:20,width:19,zone:'market'})
 const list=[hub]
 const stamp=(p:Socket,id:string,kind:StreetModule['kind'],zone:StreetModule['zone'],risk:StreetModule['risk'],length:number,rise=0)=>{
  const m=extendStreet(p,id,{kind,zone,risk,width:p.width,length,rise})
  list.push(m)
  return m
 }
 const west=stamp(hub.ports[2],'tram-line','straight','canal','fast',24)
 const east=stamp(hub.ports[3],'harbor-grade','grade','harbor','safe',24,-4)
 const market=stamp(west.ports[1],'west-court','junction','canal','safe',20)
 const pier=stamp(east.ports[1],'east-court','junction','harbor','safe',20)
 stamp(market.ports[3],'mill-street','straight','canal','fast',21)
 stamp(pier.ports[2],'pier-avenue','straight','harbor','safe',21)
 stamp(hub.ports[1],'quay','straight','market','safe',21)
 const ramp=stamp(hub.ports[0],'kiln-jump','launch','market','stunt',10,1.98)
 stamp(ramp.ports[1],'landing','receiver','harbor','stunt',12,-4.2)
 stamp(market.ports[2],'old-town','grade','canal','safe',22,-2.22)
 stamp(pier.ports[3],'breakwater','grade','harbor','safe',22,1.78)
 return assemble(list)
}
const titles:Record<string,string>={
 central:'Market crossing','tram-line':'Canal express','harbor-grade':'Harbor descent',
 'west-court':'Mill junction','east-court':'Pier junction','mill-street':'Tramway',
 'pier-avenue':'Pier avenue',quay:'Upper quay','kiln-jump':'Kiln launch',landing:'Landing deck',
 'old-town':'Old town grade',breakwater:'Breakwater climb'
}

export function createModuleShowcase():T.Group{
 const root=new T.Group()
 root.name='Tidebreak · street kit'
 const district=sampleDistrict(),palette=surfaces()
 const connected=new Set(district.connections.flatMap(c=>[c.from,c.to]))
 for(const m of district.pieces){
  const out=batches()
  deck(m,out);markings(m,out);markings(m,out,true)
  const h=direction(m.a,m.b), length=distance(m.a,m.b)
  const rail=out.fixtures
  const slope=Math.atan2(m.b.y-m.a.y,length)
  const plate=point(m.a,h,0,length*.5,(m.b.y-m.a.y)*.5-.646)
  rail.piece(plate,m.width-.036,1.239,length/Math.cos(slope)-.036,0x29434b,h,slope)
  rail.piece(point(plate,h,0,0,-.617),m.width-.14,.146,length/Math.cos(slope)-.211,routeTint[m.risk],h,slope)
  if(m.kind!=='junction')for(const s of [-1,1]){
   const a=point(m.a,h,s*(m.width*.5-.296),0,.161)
   const b=point(m.b,h,s*(m.width*.5-.296),0,.161)
   rail.beam(a,b,.417,0x9eacaa,.317)
   const n=Math.max(3,Math.round(length/3))
   for(let j=0;j<=n;j++){
    const p=point(m.a,h,s*(m.width*.5-.296),j*length/n,.58+(m.b.y-m.a.y)*j/n)
    rail.piece(p,.113,.9,.136,0x19465c,h)
   }
   rail.beam(point(a,h,0,0,.86),point(b,h,0,0,.86),.146,0x619193)
  }
  // Copper end caps denote open sockets. A cool, paired seal denotes
  // two geometrically matching sockets.
  for(const port of m.ports){
   const h=port.heading,fixed=connected.has(port.id)
   const p=point(port.p,h,0,-.244,.086)
   rail.piece(p,port.width-.068,.09,.325,fixed?0x26cfbf:0xf37830,h)
   for(const k of [-1,1]){
    const q=point(p,h,k*(port.width*.5-.52))
    rail.piece(q,.694,.207,.473,0x26353c,h)
    rail.piece(point(q,h,0,0,.126),.316,.041,.243,0xffda83,h)
   }
  }
  const group=grouped(out,palette,m.id)
  group.userData.kit={id:m.id,label:titles[m.id],ports:m.ports.length,kind:m.kind,zone:m.zone,risk:m.risk}
  root.add(group)
 }
 const footing=new Batch()
 for(const [i,x] of [-21.5,21.5].entries()){
  for(const side of [-1,1]){
   const level=i?0:4
   const p=v(x,level,side*20.1)
   footing.piece(point(p,0,0,0,-.84),20.72,1.615,15.91,0x1a4051)
   footing.piece(point(p,0,0,0,-.087),21.13,.26,16.23,0xcab896)
   sampleBlock(root,p,Math.PI,2*i+(side===1?1:0))
   // Capped promenade walls, alternating plane-tree planters and cast
   // lamps keep the display furnished without moving its connectors.
   for(const end of [-1,1]){
    const x=end*8.88
    const at=(u:number,y:number,z:number)=>point(p,0,x+u,-z,y)
    footing.piece(at(0,.31,0),1.372,.61,12.354,0x985343)
    footing.piece(at(0,.64,0),1.563,.16,12.602,0xffd79b)
    footing.piece(at(0,.722,0),1.243,.054,12.18,0x614334)
    for(let j=-2;j<=2;j++){
     const z=j*2.173
     footing.piece(at(0,1.3,z),.195,1.253,.192,0x725541,0,0,0,'barrel')
     for(let k=0;k<4;k++)footing.piece(at(.38*Math.sin(k*2),1.773+k*.242,z+.36*Math.cos(k*2)),1.49-.12*k,1.78,1.59,[0x375436,0x44825c,0x709946,0xa3ac5a][k],k,0,.09*k,'geo')
    }
    footing.piece(at(.15,2.4,6.78),.18,4.78,.18,0x294659,0,0,0,'barrel')
    footing.piece(at(.15,4.96,6.78),.56,.74,.56,0xffdb91,0,0,0,'lamp')
    footing.piece(at(.15,5.382,6.78),.78,.36,.78,0x31495a,0,0,0,'cone')
   }
   for(let j=-3;j<=3;j++)footing.piece(point(p,0,j*2.24,-6.1,.073),2.17,.092,1.62,0xd9b484)
  }
 }
 root.add(footing.mesh('Promenade foundations',palette.fixtures))
 root.userData.connections=district.connections
 return root
}
