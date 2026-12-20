import {deck,skin} from '../body'
import {lerp,rect,rounded,samples,scale,type Part,type P,type UV,type Finish} from '../forge'

/** Return folds join the painted exterior to the upholstered door card.
 * All vertices share the original panel's pivot and deformation weights. */
export function doorCard(panel:Part,core:Part,s:number){
 const inner=(z:number,y:number,x=.729):P=>[s*(x+.016*Math.cos((y-.25)*4.35)),y,z]
 const edge=(z:number,v:number):P=>skin(s,z,lerp(.238,deck(z),v))
 for(const z of [.175,.826]){
  const inset=z<.5?.011:-.011
  panel.grid('petrol',2,36,(u,v)=>{
   const [x,y]=edge(z,v)
   return [lerp(x,s*.762,u),y,z+u*inset]
  })
  panel.grid('graphite',2,20,(u,v)=>inner(z+inset*(1+u),lerp(.239,deck(z)-.011*u,v),lerp(.761,.729,u)))
 }
 panel.grid('graphite',14,1,(u,v)=>{
  const z=lerp(.175,.826,u)
  return [s*lerp(.74,.846,v),.239,z]
 })
 panel.grid('trim',12,15,(u,v)=>{
  const z=lerp(.19,.811,u)
  return inner(z,lerp(.252,deck(z)-.009,v))
 })
 const inset=(f:Finish,ps:UV[],x:number,depth:number)=>{
  const layer=(k:number,a:number)=>scale(ps,a).map(([z,y])=>inner(z,y,x-depth*k))
  panel.loft(f,layer(0,1),layer(1,.945))
  panel.face(f,layer(1,.945))
 }
 const pad=rounded([[.213,.789],[.214,.54],[.44,.495],[.775,.52],[.789,.88],[.31,.87]],.047)
 inset('seat',pad,.739,.024)
 panel.tube('belt',samples(12,u=>inner(lerp(.245,.762,u),.838+.012*Math.sin(u*Math.PI),.709)),.004,5)
 // Armrest, release lever, stitched pocket and amber courtesy reflector.
 inset('soft',rect(.54,.646,.432,.081,.02),.728,.068)
 inset('graphite',rect(.351,.78,.187,.078,.026),.719,.02)
 inset('aluminum',rect(.363,.781,.125,.023,.007),.7,.016)
 inset('graphite',rect(.527,.393,.47,.111,.026),.737,.033)
 inset('ruby',rect(.755,.324,.071,.028,.012),.73,.012)
 panel.tube('steel',[inner(.38,.69,.693),inner(.415,.678,.67),inner(.527,.679,.67),inner(.55,.69,.694)],.011,7)
 // Fixed threshold, striker, rubber seal and exposed brass hinge knuckles.
 core.box('petrol',[s*.748,.268,.502],[.15,.077,.656])
 core.box('graphite',[s*.752,.308,.502],[.116,.014,.582])
 core.box('steel',[s*.746,.317,.5],[.074,.006,.339])
 for(const x of [.732,.751,.77])core.box('trim',[s*x,.3205,.5],[.003,.002,.296])
 for(const z of [.17,.84]){
  core.box('petrol',[s*.739,.60,z],[.168,.664,.047])
  core.box('graphite',[s*.657,.63,z],[.037,.687,.065])
  core.box('black',[s*.711,.951,z],[.119,.045,.045])
 }
 core.tube('black',[[.775*s,.968,.2],[.775*s,.376,.2],[.775*s,.326,.236],
   [.775*s,.326,.739],[.775*s,.366,.811],[.775*s,.968,.811]],.012,7)
 core.tube('steel',[[.786*s,.622,.825],[.786*s,.622,.796],[.755*s,.622,.796],[.755*s,.622,.825]],.009,7)
 for(const y of [.439,.805]){
  core.box('graphite',[s*.794,y,.204],[.067,.088,.052])
  core.tube('steel',[[s*.805,y-.057,.213],[s*.805,y+.057,.213]],.015,7)
 }
}

/** Formed seat bottom and floor. The rider datum is the anatomical hip,
 * 76 mm above the central pad, not the pad's geometric center. */
export function bench(trim:Part){
 trim.box('graphite',[0,.262,.369],[1.37,.018,1.06])
 trim.box('trim',[0,.347,.28],[.154,.16,.42])
 trim.box('seat',[0,.347,.665],[1.288,.153,.431])
 for(const side of [-1,1]){
  const x=.388*side
  // Recessed floor mat, ribbed heel pad and the rear of the front buckets.
  const mat=rect(x,.237,.515,.34,.042)
  trim.face('rubber',mat.map(([a,b])=>[a,.272,b]))
  trim.tube('black',[...mat,mat[0]].map(([a,b])=>[a,.273,b]),.003)
  for(let i=0;i<8;i++)trim.box('tread',[x,.274,.144+i*.024],[.429,.003,.009])
  trim.box('seat',[side*.34,.431,.046],[.451,.267,.125])
  trim.box('graphite',[side*.34,.347,.069],[.461,.102,.075])
  trim.tube('trim',[[side*.527,.707,.186],[side*.338,.693,.195],[side*.157,.707,.186]],.006)
  const pad=rect(x,.633,.533,.463,.082)
  const row=(k:number,y:number):P[]=>scale(pad,k).map(([u,v])=>[u,y+.046*(.64-v),v])
  trim.loft('graphite',row(.92,.323),row(1,.389))
  trim.loft('seat',row(1,.389),row(.96,.439))
  trim.loft('soft',row(.96,.439),row(.82,.447))
  trim.face('seat',row(.82,.447))
  for(const edge of [-1,1]){
   const xx=x+edge*.186
   trim.tube('belt',samples(8,t=>[xx,.449+.007*Math.cos(t*Math.PI),.454+.362*t]),.003,4)
   trim.tube('soft',samples(8,t=>[xx+edge*.03,.432+.018*Math.sin(t*Math.PI),.469+.359*t]),.026,7)
  }
  trim.box('graphite',[side*.155,.457,.757],[.067,.082,.064])
  trim.box('ruby',[side*.155,.501,.756],[.046,.01,.044])
  trim.tube('black',[[side*.568,.583,.816],[side*.594,.826,.935],[side*.628,1.13,.963]],.011,6)
 }
 trim.box('seat',[0,.393,.633],[.28,.114,.41])
}
