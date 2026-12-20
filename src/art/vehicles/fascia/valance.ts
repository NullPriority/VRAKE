import {lerp,rect,rounded,scale,smooth,type Part,type UV} from '../forge'
import {across,cap,loop,strip,subdivide,darkMetal,type Wrap} from './shell'

export function valance(face:Part,p:Wrap,front:boolean,ledge:(a:number)=>number){
 // Two different radii along the orange blade, so it rolls out like a
 // pressed air dam, broad at the shoulders and thin under the radiator.
 const heel=(a:number)=>front?lerp(.339,.245,smooth(.479,.727,a)):lerp(.378,.245,smooth(.688,.904,a))
 const crest=(a:number)=>front?lerp(.398,.309,smooth(.613,.872,a)):lerp(.464,.309,smooth(.725,.964,a))
 const blade=(a:number)=>heel(a)+.019*(1-smooth(.722,.961,a))
 const ridge=(a:number)=>.016*smooth(.378,.676,a)
 const mass=(a:number)=>.014+.017*smooth(.396,.71,a)
 const swept=(a:number)=>ledge(a)-.042-.038*smooth(.4,.666,a)
 const parting=(a:number)=>crest(a)+.006
 const groove=(a:number)=>parting(a)+.42*(swept(a)-parting(a))
 const backing=(a:number)=>-.006-.012*smooth(.466,.79,a)
 strip(face,p,'petrol',
   a=>[parting(a),backing(a)],a=>[groove(a)-.012,backing(a)+.014],a=>[groove(a),mass(a)-.007])
 strip(face,p,'petrol',
   a=>[groove(a),mass(a)-.007],a=>[groove(a)+.015,mass(a)-.001],
   a=>[swept(a)-.009,mass(a)],a=>[swept(a),mass(a)-.001])
 strip(face,p,'petrol',
   a=>[swept(a),mass(a)-.001],a=>[swept(a)+.008,mass(a)-.004],
   a=>[ledge(a)-.013,-.009],a=>[ledge(a),-.013])
 strip(face,p,'graphite',a=>[crest(a),backing(a)],a=>[parting(a),backing(a)])
 strip(face,p,'tangerine',a=>[blade(a),.031+ridge(a)],a=>[blade(a)+.006,.028+ridge(a)],
  a=>[lerp(blade(a),crest(a),.86),backing(a)+.007],a=>[crest(a),backing(a)])
 strip(face,p,'tangerine',a=>[heel(a),.026+ridge(a)],a=>[heel(a)+.004,.032+ridge(a)],a=>[blade(a),.031+ridge(a)])
 strip(face,p,'tangerine',a=>[heel(a)+.002,-.034],a=>[heel(a),.026+ridge(a)])
 const lower=(a:number)=>.15+.006*(1-smooth(.3,.338,a))+.011*smooth(.653,.829,a)*(1-smooth(.831,1,a))
 const channel=(a:number)=>smooth(.288,.341,a)*(1-smooth(.447,.502,a))
 const lip=(a:number)=>.222-.019*channel(a)+.016*smooth(.57,.815,a)
 const frontEdge=(a:number)=>.032+.009*channel(a)+.006*smooth(.574,.775,a)
 // Chamfered crash protector and wear restricted to its upper edge.
 strip(face,p,'trim',a=>[lower(a),.004],a=>[lower(a)+.012,frontEdge(a)-.003],a=>[lower(a)+.016,frontEdge(a)])
 strip(face,p,'trim',a=>[lower(a)+.016,frontEdge(a)],a=>[lip(a)-.006,frontEdge(a)],a=>[lip(a),frontEdge(a)-.003])
 strip(face,p,'graphite',a=>[lip(a),frontEdge(a)-.003],a=>[lip(a)+.017*(1-smooth(.494,.652,a)),-.015])
 strip(face,p,'black',a=>[lip(a)+.017*(1-smooth(.494,.652,a)),-.015],a=>[lip(a)+.011,-.064],a=>[heel(a)+.002,-.064],a=>[heel(a)+.002,-.034])
 face.grid('graphite',across.length-1,1,(u,v)=>{
  const t=across[Math.round(u*(across.length-1))],a=Math.abs(t)
  const [x,y,z]=p(t,lower(a),.004)
  return [x,lerp(y,.15,v),lerp(z,Math.sign(z)*1.994,v)]
 })
 // A secondary intake and recessed towing loops. Each eye returns into a
 // rectangular rubber boot inside its tapered pocket.
 const intake=(x:number,y:number,d=0)=>p(x,y,d-.031)
 const slats=face.finish.length
 const offset=front?0:.038
 const duct=subdivide(rounded([[-.345,.345+offset],[.345,.345+offset],[.308,.234],[-.308,.234]],.012))
 face.loft('graphite',loop(intake,duct,.027),loop(intake,scale(duct,.969,.847),-.012))
 cap(face,intake,'black',scale(duct,.969,.847),-.012)
 for(let i=0;i<(front?3:4);i++){
  const y=.255+i*.023
  face.grid('graphite',10,1,(u,v)=>intake((u-.5)*.598,y+.004*v,-.002-.003*v))
 }
 darkMetal(face,slats)
 for(const k of [-1,1]){
  const q:Wrap=(a,y,d)=>p(k*a,y,d)
  const well=rounded([[.299,.227],[.485,.227],[.475,.347+offset],[.348,.347+offset]],.017)
  const mouth=loop(q,well,.004),inner=loop(q,scale(well,.819,.694),-.048)
  face.loft('trim',loop(q,scale(well,1.05,1.05),-.006),mouth)
  face.loft('graphite',mouth,inner)
  cap(face,q,'black',subdivide(scale(well,.819,.694)),-.048)
  const y=front?.308:.331
  const boot=rect(.406,y,.067,.043,.008)
  face.solid('trim',loop(q,boot,-.049),loop(q,boot,-.015))
  const eye=[
   q(.365,y,-.027),q(.365,y,.001),q(.365,y-.012,.013),
   q(.365,y-.031,.019),q(.369,y-.041,.022),q(.379,y-.046,.023),
   q(.435,y-.046,.023),q(.445,y-.041,.022),q(.449,y-.031,.019),
   q(.449,y-.012,.013),q(.449,y,.001),q(.449,y,-.027)
  ]
  face.tube('tangerine',eye,.011,7)
  if(!front) exhaust(face,q)
  else {
   // Closed end of the opening under the flared nose.
   face.grid('graphite',12,1,(u,v)=>{
    const a=.487+.51*u
    return q(a,lerp(lip(a),heel(a),v),-.002)
   })
  }
  for(let i=0;i<15;i++){
   const a=.143+.72*Math.abs(Math.sin(16.41*i+2.7*k))
   const b=a+.006+.02*(.5+.5*Math.cos(3.72*i))
   const nick=(u:number,h:number)=>q(u,lip(u)-h,frontEdge(u)+.00074)
   face.face('steel',[nick(a,.008),nick(b,.009),nick(a+.004,.009+(i%4)*.0016)])
  }
 }
}
function exhaust(part:Part,p:Wrap){
 // A dark, beveled surround carries one inset exhaust and a narrow reflector.
 const housing=subdivide(rounded([[.46,.153],[.766,.153],[.765,.287],[.687,.366],[.522,.366],[.46,.268]],.028))
 const layer=(outline:UV[],d:number)=>loop(p,outline,d)
 const bezel=scale(housing,.947,.914)
 part.loft('trim',layer(housing,-.008),layer(bezel,.037))
 cap(part,p,'trim',bezel,.037)
 const reflector=subdivide(rounded([[.514,.315],[.678,.315],[.702,.344],[.529,.344]],.007))
 part.loft('graphite',layer(reflector,.037),layer(scale(reflector,.947,.86),.041))
 const start=part.colors.length
 cap(part,p,'seat',scale(reflector,.947,.86),.042)
 for(let j=start;j<part.colors.length;j+=3){
  part.colors[j]=.098
  part.colors[j+1]=.005
  part.colors[j+2]=.005
 }
 const recess=subdivide(rounded([[.484,.163],[.743,.163],[.7,.306],[.532,.306]],.036))
 part.loft('graphite',layer(recess,.046),layer(scale(recess,.937,.883),.04))
 cap(part,p,'black',scale(recess,.937,.883),.04)
 const pipe=subdivide(rounded([[.518,.192],[.71,.192],[.689,.280],[.551,.280]],.035,5))
 const edge=scale(pipe,.942,.876),bore=scale(pipe,.875,.765)
 part.loft('steel',layer(pipe,.042),layer(pipe,.061))
 part.loft('aluminum',layer(pipe,.061),layer(edge,.064))
 part.loft('steel',layer(edge,.064),layer(bore,.045))
 cap(part,p,'black',bore,.045)
}
