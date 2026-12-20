import { type Add,type P,type UV,type Finish,rect,rounded,samples,scale,tau } from './forge'
import {strake} from './spec'

/**
 * The center spine, armored pans and mechanically separate exhaust do not
 * contribute mass. Structural and tire loads belong to the physics worker.
 */
export function floor(add:Add){
 const pan=add('underbody',[0,.2,0],'trim')
 const slice=(pts:UV[],h:number):P[]=>pts.map(([x,z])=>[x,h,z])
 function shield(f:Finish,contour:UV[],y:number,depth:number,bevel=.942){
  const lip=slice(scale(contour,bevel),y),back=slice(contour,y+depth)
  pan.loft(f,lip,back)
  pan.face(f,lip)
  pan.face('graphite',back.reverse())
 }
 function bolt(x:number,z:number,y:number){
  const head=samples(6,t=>[x+.014*Math.cos(t*tau),y,z+.014*Math.sin(t*tau)] as P)
  pan.face('steel',head)
  pan.loft('graphite',head,head.map(([x,y,z])=>[x,y+.009,z]),false)
 }
 // Wall clearance is limited to |x|<.465 at the axle. The wings start
 // 440 mm from each wheel center, beyond the swept tire radius.
 // Keep the engine and trunk volumes. The rear footwell must be hollow.
 for(const [a,b] of [[-1.975,-.07],[.885,1.975]]){
  pan.box('black',[0,.475,(a+b)/2],[.898,.54,b-a])
  pan.box('graphite',[0,.765,(a+b)/2],[.88,.17,b-a])
 }
 // Keep the shear tunnel inboard of the collapsing front door. A full
 // width solid here pierces the outer door skin under a lateral blow.
 pan.box('graphite',[0,.559,-.447],[1.079,.614,.898])
 pan.box('trim',[0,.227,0],[1.139,.078,1.808])
 for(const k of [-1,1]){
  // Leave crush space between the bumper and rigid crossmember. Its
  // outer ends stay behind the wheelhouse.
  pan.box('black',[0,.466,k*1.824],[1.196,.514,.064])
  pan.box('graphite',[0,.171,k*1.892],[1.54,.046,.204])
  // Fold the visible floor edge down so the tire no longer exposes a raw slab.
  for(const side of [-1,1]){
   const skin:P[]=[[.46,.16,.899],[.765,.16,.898],[.821,.231,.902],[.812,.485,.902],[.621,.724,.906],[.46,.771,.906]]
   const edge=skin.map(([x,y,z])=>[side*x,y,k*z] as P)
   pan.solid('black',edge,edge.map(([x,y,z])=>[x*.938,y+.001,z*.963]))
  }
  const corner=(x:number,y:number,z:number):P=>[x,y,k*z]
  // Double transverse subframe and safe spring silhouettes, tucked behind the wheels.
  for(const station of [1.222,1.44]){
   pan.tube('graphite',[-.441,-.376,0,.376,.441].map(x=>corner(x,.202+.128*Math.abs(x),station)),.036,6)
  }
  for(const side of [-1,1]){
   const c=(x:number,y:number,z:number)=>corner(side*x,y,z)
   const hub=strake.tireRadius
   const arm=[c(.338,.246,1.165),c(.491,.254,1.194),c(.658,hub-.061,1.342),c(.378,.227,1.48)]
   pan.tube('steel',arm,.029,6)
   pan.tube('graphite',[c(.329,.238,1.332),c(.677,hub-.011,1.35)],.037,7)
   pan.tube('steel',[c(.605,hub,1.35),c(.526,.737,1.35)],.03,7)
   pan.tube('tangerine',samples(25,t=>c(.59-.051*t+.056*Math.cos(t*tau*4),hub+.068+.21*t,1.35+.056*Math.sin(t*tau*4))),.009,4)
  }
 }
 // Ribbed floor trays and carrier rails leave a narrow tunnel for the shaft.
 for(const s of [-1,1]){
  // Inboard tray edges leave room for a buckled rocker. The additional
  // stations on the long side follow a localized blow below the doors.
  const tray:UV[]=[[.225,-.751],[.321,-.918],[.58,-.91],[.68,-.757],[.68,-.5],[.68,-.25],
   [.68,0],[.68,.25],[.68,.5],[.68,.753],[.58,.891],[.316,.891],[.225,.736]]
  shield('graphite',tray.map(([x,z])=>[s*x,z]),.145,.058)
  for(const a of [-1,1]){
   const inset:UV[]=[[.46,.025],[.648,.053],[.648,.627],[.592,.772],[.46,.647]]
   shield('trim',inset.map(([x,z])=>[x*s,z*a]),.131,.017)
   for(let n=0;n<3;n++)pan.tube('graphite',[[s*.528,.131,(.2+n*.05)*a],[s*.626,.131,(.304+n*.05)*a]],.008,4)
  }
  shield('steel',rect(.346*s,0,.085,1.983,.031),.136,.028,.96)
  for(const z of [-.91,-.61,-.305,0,.305,.61,.91])bolt(.346*s,z,.132)
 }
 // Separate central shaft, differential and exhaust silencer. The skid
 // shield sits behind the lower splitter, with louver slots and fasteners.
 pan.tube('graphite',[[0,.183,-1.239],[0,.183,1.34]],.044,9)
 pan.tube('steel',[[.15,.162,-1.188],[.159,.162,.929],[.164,.193,1.634],[0,.187,1.713]],.03,8)
 shield('steel',rect(.163,.541,.116,.377,.034),.132,.07)
 shield('trim',rounded([[-.177,1.198],[-.091,1.109],[.09,1.109],[.177,1.198],[.15,1.453],[0,1.516],[-.15,1.453]],.027,1),.124,.134,.754)
 for(const s of [-1,1]){
  const pipe:P[]=[[0,.187,1.714],[s*.387,.182,1.728],[s*.518,.17,1.832],[s*.588,.176,1.953],[s*.604,.213,2.102]]
  pan.tube('steel',pipe,.039,8)
 }
 const shieldOutline:UV[]=[[-.292,-1.981],[.292,-1.981],[.357,-1.806],[.324,-1.478],[.235,-1.277],[-.235,-1.277],[-.324,-1.478],[-.357,-1.806]]
 shield('trim',scale(shieldOutline,1.18),.139,.097)
 shield('steel',shieldOutline,.133,.019)
 for(const z of [-1.651,-1.602,-1.553]){
  pan.face('graphite',slice(rect(0,z,.268,.024,.011),.132))
 }
 for(const s of [-1,1])for(const [x,z] of [[.237,-1.892],[.279,-1.641],[.2,-1.387]])bolt(x*s,z,.13)
 shield('trim',rect(0,1.897,.701,.221,.076),.13,.058)
}
