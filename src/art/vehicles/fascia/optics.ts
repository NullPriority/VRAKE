import {rect,rounded,samples,scale,smooth,type Add,type Finish,type Part,type UV} from '../forge'
import {cap,darkMetal,loop,mirrored,subdivide,type Wrap} from './shell'

/** The front eyebrow climbs outboard. Rear lamp split sits at the trunk seam. */
export function aperture(front:boolean){
 const corners:UV[]=front?
  [[.329,.797],[.91,.824],[.864,.674],[.425,.644]]:
  [[.272,.848],[.332,.931],[.916,.917],[.89,.755],[.347,.739]]
 return subdivide(rounded(corners,.045,4)).map(([a,y]):UV=>[a,y-.017*smooth(.739,.91,a)*smooth(.77,.82,y)])
}
export function optics(add:Add,face:Part,front:boolean,k:number,p:Wrap,outline:UV[]){
 const side=k<0?'left':'right'
 const base=front?.74:.84
 const lamp=add('lamp_'+(front?'front_':'rear_')+side,[k*.66,base,(front?-1:1)*2.13],'lamp')
 const inner=front?lamp:add('lamp_trunk_'+side,[k*.438,base,2.20],'lamp')
 const at=(a:number,y:number,d=0)=>p(a*k,y,d)
 // True recess, rolled painted opening, dark shadow groove and stepped frame.
 const path=(w:number,h:number,d:number)=>loop(p,scale(outline,w,h),d)
 const lip=path(1,1,0),edge=path(.982,.957,.002),lining=path(.95,.86,-.018)
 face.loft('petrol',lip,edge)
 face.loft('petrol',edge,lining)
 lamp.loft('black',lining,path(.93,.8,-.018))
 lamp.loft('graphite',path(.93,.8,-.018),path(.911,.755,-.012))
 lamp.loft('trim',path(.911,.755,-.012),path(.902,.738,-.012))
 lamp.loft('lens',path(.902,.738,-.012),path(.878,.673,-.032))
 cap(lamp,p,'lens',scale(outline,.878,.673),-.032)
 // The reflector dish under the bar, mirrored from driver space.
 const y=front?.738:.843,start=front?.414:.345,end=front?.65:.586,rise=front?.014:0
 const blade:UV[]=[[start,y+.012],[end,y+.012+rise],[end-.016,y-.009+rise],[start+.021,y-.011]]
 const lower=rect((start+end)*.5,y-.029,end-start-.061,.022,.008)
 inner.loft('black',loop(at,lower,-.031),loop(at,scale(lower,.91,.72),-.025))
 cap(inner,at,'graphite',subdivide(scale(lower,.91,.72)),-.025)
 const optic=(piece:Part,f:Finish,shape:UV[])=>{
  const pts=subdivide(shape,.048)
  const frame=loop(at,scale(pts,1.018,1.06),-.028)
  const base=loop(at,shape===blade?scale(pts,1.02,1.05):pts,-.019)
  const outer=loop(at,scale(pts,shape===blade?1.09:1.23,shape===blade?2:1.26),-.03)
  const glow=piece.colors.length
  piece.loft('lens',outer,frame)
  for(let j=glow;j<piece.colors.length;j+=3){
   if((j-glow)%12<6)continue
   piece.colors[j]=.138
   piece.colors[j+1]=f==='ruby'?.002:f==='white'?.089:.028
   piece.colors[j+2]=f==='white'?.052:0
   piece.finish[j+2]=1.2
  }
  const sides=piece.colors.length
  piece.loft(f,frame,base)
  piece.loft(f,base,loop(at,scale(pts,.966,.92),-.016))
  for(let j=sides;j<piece.colors.length;j+=3){
   piece.colors[j]=.35
   piece.colors[j+1]=f==='ruby'?.002:f==='white'?.254:.075
   piece.colors[j+2]=f==='white'?.171:0
   piece.finish[j+2]=1.0
  }
  const begin=piece.colors.length
  cap(piece,at,f,scale(pts,.966,.92),-.016)
  // Concentrate the high-radiance portion inside the light pipe.
  for(let j=begin;j<piece.colors.length;j+=3){
   piece.finish[j+2]=f==='ruby'?1.33:f==='white'?3.2:1.42
   if(f==='ruby'){piece.colors[j]=.66;piece.colors[j+1]=.012;piece.colors[j+2]=.002}
   if(f==='amber'){piece.colors[j]=.66;piece.colors[j+1]=.272;piece.colors[j+2]=.001}
  }
 }
 optic(inner,front?'white':'ruby',blade)
 // Prismatic facets in the dipped-beam reflector, underneath the light pipe.
 for(let j=0;j<11;j++){
  const x=start+.042+j*.014
  inner.grid('trim',1,1,(u,v)=>at(x+u*.006+.004*v,y-.035+.012*v,-.023))
 }
 for(let i=0;i<3;i++){
  const x=(front?.652:.617)+i*(front?.052:.054)
  const h=(front?.751:.84)-.003*i
  optic(lamp,'amber',[[x,h-.033],[x+.024,h-.033],[x+.072,h+.026],[x+.048,h+.026]])
 }
 if(!front){
  // Parting line continues around the corner from the lid to lower lamp edge.
  lamp.tube('black',[[.576,.743],[.591,.782],[.607,.86],[.618,.932]].map(([a,b])=>at(a,b,-.005)),.0034,4)
  const reflector=rounded([[.804,.796],[.854,.797],[.867,.865],[.821,.865]],.011)
  cap(lamp,at,'seat',subdivide(reflector),-.025)
 }
}

/** Hex apertures have independent deep walls and a lighter upper edge. */
export function radiator(face:Part,p:Wrap){
 const opening=subdivide(rounded([[-.317,.795],[.317,.795],[.422,.677],[.335,.542],[-.335,.542],[-.422,.677]],.032))
 const ring=(w:number,h:number,d:number)=>loop(p,scale(opening,w,h),d)
 face.loft('petrol',ring(1,1,0),ring(.99,.976,.003))
 face.loft('petrol',ring(.99,.976,.003),ring(.964,.919,-.016))
 face.loft('graphite',ring(.964,.919,-.016),ring(.95,.878,-.011))
 face.loft('black',ring(.95,.878,-.011),ring(.934,.831,-.027))
 face.loft('graphite',ring(.934,.831,-.027),ring(.931,.826,-.058))
 cap(face,p,'black',scale(opening,.931,.826),-.058)
 for(let j=-2;j<=2;j++)for(let i=-6;i<=6;i++){
  const x=i*.066,y=.6685+(j+Math.abs(i%2)*.5)*.038
  if(Math.abs(x)>.348-.68*Math.abs(y-.6685)||y>.754)continue
  const hex:UV[]=[[-.022,0],[-.011,-.019],[.011,-.019],[.022,0],[.011,.019],[-.011,.019]]
  const cells=hex.map(([dx,dy]):UV=>[x+dx*1.98,y+dy])
  const rim=loop(p,scale(cells,.925,.855),-.032)
  face.loft('graphite',loop(p,cells,-.035),rim)
  face.face('trim',[rim[4],rim[5],p(x-.02,y+.019,-.036),p(x+.02,y+.019,-.036)])
  const inside=face.finish.length
  face.loft('black',rim,loop(p,scale(cells,.902,.821),-.055))
  darkMetal(face,inside)
 }
 return opening
}

export function boot(face:Part,p:Wrap){
 const well=subdivide(rounded([[-.324,.797],[.324,.797],[.269,.609],[-.269,.609]],.036))
 const ring=(w:number,h:number,d:number)=>loop(p,scale(well,w,h),d)
 face.loft('petrol',ring(1,1,0),ring(.984,.957,.002))
 face.loft('petrol',ring(.984,.957,.002),ring(.889,.83,-.039))
 cap(face,p,'petrol',scale(well,.889,.83),-.039)
 const plate=subdivide(rect(0,.702,.432,.133,.013))
 face.loft('black',loop(p,plate,-.038),loop(p,plate,-.028))
 face.loft('trim',loop(p,plate,-.028),loop(p,scale(plate,.976,.938),-.027))
 cap(face,p,'graphite',scale(plate,.976,.938),-.027)
 // Recessed enamel S4 plate, rolled edge, screw heads and registration.
 face.loft('steel',loop(p,scale(plate,.935,.816),-.025),loop(p,scale(plate,.913,.782),-.025))
 for(const x of [-.186,.186])for(const y of [.742,.662])
  face.face('steel',samples(6,t=>p(x+.0045*Math.sin(t*Math.PI*2),y+.0045*Math.cos(t*Math.PI*2),-.023)))
 const digits=[
  ['11111','10000','11111','00001','11111'],
  ['10010','10010','11111','00010','00010'],
  ['01110','10001','10001','10001','01110'],
  ['10010','10010','11111','00010','00010']
 ]
 for(const [n,glyph] of digits.entries())for(const [row,pattern] of glyph.entries()){
  for(let i=0;i<5;i++)if(pattern[i]==='1'){
   const x=[-.151,-.082,.022,.091][n]+.012*i
   face.grid('cream',1,1,(u,v)=>atPlate(x+.0121*u,.667+.014*(4-row+v)))
  }
 }
 function atPlate(x:number,y:number){return p(x+(y-.70)*.11,y,-.023)}
 for(const x of [-.016,-.003,.01])face.grid('tangerine',1,1,(u,v)=>atPlate(x+u*.008+(v-.5)*.01,.687+v*.03))
 const lip=subdivide(rect(0,.799,.191,.017,.005))
 face.loft('black',loop(p,lip,.001),loop(p,scale(lip,.928,.681),.013))
 cap(face,p,'graphite',scale(lip,.928,.681),.013)
 const bridge=subdivide(rounded([[-.305,.884],[.305,.884],[.285,.838],[-.285,.838]],.01))
 face.loft('black',loop(p,bridge,.001),loop(p,scale(bridge,.992,.886),.01))
 cap(face,p,'trim',scale(bridge,.992,.886),.01)
 const seam:UV[]=[[.616,.963],[.615,.934]]
 const gate:UV[]=[[.576,.744],[.558,.688],[.523,.612],[.503,.588],[.482,.579],[.457,.577],[.38,.577],[.30,.577],[.22,.577],[.14,.577],[.07,.577],[0,.577]]
 for(const k of [-1,1])for(const path of [seam,gate]){
  face.tube('black',loop(p,mirrored(path,k),.001),.004,4)
 }
 return well
}
