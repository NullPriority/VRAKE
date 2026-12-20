import * as T from 'three/webgpu'
import {mix,TAU,type P} from '../builder'
import {Head,sides,ease,clamp,gaussian} from './shape'

/** A swept, tapered lock with a broad crest, darker roots, and a tiny
 * secondary ridge. Transport the section normal on the curl as it turns. */
export function lock(h:Head,points:P[],radii:number[],tint=h.hair,shine=.83,fine=false){
 const n=fine?6:9,m=(points.length-1)*(fine?3:4)
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
 let side=new T.Vector3(0,0,1)
 const rows:P[][]=[]
 for(let j=0;j<=m;j++){
  const u=j/m,center=curve.getPoint(u),t=curve.getTangent(u)
  if(Math.abs(side.dot(t))>.98)side.set(0,1,0)
  if(Math.abs(side.dot(t))>.98)side.set(1,0,0)
  const cross=t.clone().cross(side).normalize()
  side=cross.clone().cross(t).normalize()
  const p=u*(radii.length-1),k=Math.min(radii.length-2,Math.floor(p)),r=mix(radii[k],radii[k+1],p-k)
  rows.push(Array.from({length:n},(_,i)=>{
   const theta=TAU*i/n+.72*Math.sin(u*2.8)
   return center.clone().addScaledVector(cross,r*Math.cos(theta)).addScaledVector(side,r*.77*Math.sin(theta)).toArray() as P
  }))
 }
 h.grid(tint,n,m,(u,v)=>rows[Math.round(v*m)][Math.round(u*n)],(u,v)=>
  (.65+.58*Math.sin(Math.PI*v))*(1+shine*(gaussian((u-.375)/.077)+.63*gaussian((u-.78)/.087))),true)
}
function scalp(h:Head){
 const w=[103,108,108,99][h.i]
 h.grid(h.hair,33,13,(u,v)=>{
  const a=TAU*u,c=Math.cos(a)
  const low=44+115*ease((c+.67)/1.51)+5*Math.cos(a*4+.6)
  const top=h.i===1?216:232
  const y=mix(low,top,1-Math.cos(v*Math.PI*.5))
  const r=.022+.99*Math.sqrt(Math.max(0,1-clamp((y-134)/(top-134))**2))*(.83+.17*ease((y-43)/61))
  return [Math.sin(a)*w*r,y,9-c*r*113]
 },(u,v)=>.78+.14*Math.sin(TAU*u*7+3*v)+.24*v,true)
}

function Nori(h:Head){
 const dark=h.hair
 // A lifted curly ponytail gathers above a folded orange tie.
 h.ball(dark,[9,179,131],[82,61,68],16,10)
 for(let i=0;i<10;i++){
  const a=i*2.4,c=Math.cos(a),s=Math.sin(a)
  lock(h,[[4,181,92],[52*c,190+32*s,117],[83*c,182+64*s,142],[76*c+26*s,166+60*s,183],[46*c+34*s,148+43*s,199],[37*c+24*s,141+38*s,190]],
   [11,27,24,18,9,.71],i%4===1?0x44271e:dark,1.4,true)
 }
 // Loose spiral ends break up the mass of the ponytail from behind and
 // carry the silhouette out over one ear from the front.
 for(let i=0;i<11;i++){
  const a=TAU*i/11,c=Math.cos(a),s=Math.sin(a),fall=i%3*9
  const point=(across:number,up:number,z:number):P=>[17+across*c-up*s,163+across*s*.81+up*c-fall,z]
  lock(h,[point(46,-9,109),point(92,-11,105),point(118,8,114),point(119,21,142),
    point(101,26,169),point(96,12,186),point(117,8,198),point(129,13,199)],
   [5,16,13,11,8,5,2,.21],i%3?dark:0x503025,1.98,true)
  lock(h,[point(71,4,144),point(108,3,124),point(129,21,131),point(119,46,152),point(108,43,164)],
   [2,3.2,2.3,1.6,.05],0x512e23,2.3,true)
 }
 for(const s of sides){
  for(let i=0;i<3;i++){
   const x=95-13*i,y=151+i*16
   lock(h,[[s*x,y,-36],[s*(x+6),y+15,-6],[s*(x+1),y+20,48],[s*x*.6,y+12,91],[7,176,123]],
    [5,17,19,15,9],i===1?0x341f1e:dark,1.61,true)
  }
  lock(h,[[s*69,174,-59],[s*87,137,-62],[s*95,109,-50],[s*88,84,-48],[s*79,77,-49]],[14,14,9,4,.37])
  lock(h,[[s*93,116,-43],[s*99,90,-40],[s*93,63,-38],[s*107,40,-30],[s*91,22,-23],[s*100,13,-14]],
   [5,5.5,4,3.6,1.84,.32],0x39221c)
 }
 lock(h,[[14,202,-47],[-46,196,-72],[-81,174,-82],[-100,151,-61],[-103,111,-80],[-92,75,-63],[-113,48,-52],[-108,31,-49],[-102,26,-46]],
  [15,23,17,14,8.5,6,4.5,1.6,.14],0x301d1b,1.84)
 lock(h,[[-11,215,-25],[33,216,-55],[67,191,-72],[82,157,-63],[86,131,-80],[69,121,-84]],
  [15,22,21,12,6.4,.38],dark)
}

function Kei(h:Head){
 const {hair,light}=h
 // Exposed coils under the fisherman's cap.
 for(let i=0;i<25;i++){
  const t=1.28+i*(TAU-2.56)/24
  const x=Math.sin(t)*92,z=9-103*Math.cos(t)
  h.ball(i%4===1?0x342727:hair,[x,103+21*Math.cos(t)+11*Math.sin(i*4.53),z],[16,21+3*Math.cos(i*7),17],6,4)
 }
 // Squared jaw with a fuller chin and a carved upper beard boundary.
 const shape=(x:number,u:number):P=>{
  const a=x*Math.PI*.5,c=Math.cos(a),s=Math.sin(a)
  const y=mix(-16+51*(1-c)**1.44,21+8*gaussian(x/.121)+33*Math.abs(x)**1.65+32*Math.abs(x)**7,u)
  const w=80+16*u+9*Math.sin(Math.PI*u)
  const z=-10-97*c**.78-7*Math.sin(Math.PI*u)+30*(1-Math.sin(Math.PI*u*.5))**2
  return [s*w,y,z]
 }
 h.grid(hair,30,8,(u,v)=>shape(u*2-1,v),(u,v)=>.68+.44*v+.18*Math.cos(u*133))
 h.grid(hair,30,3,(u,v)=>{
  const p=shape(u*2-1,0)
  return [p[0]*(1-.23*v),p[1]+28*v*v,mix(p[2],-8,v)]
 },(_,v)=>.58+.28*v)
 for(let i=0;i<20;i++){
  const x=(i+.47)/10-1
  const a=shape(x,1),b=shape(x,.53),c=shape(.97*x,.04)
  const col=i%5===1?0x413031:i%3===0?0x302426:hair
  const dx=2.1*Math.cos(2.413*i),drop=5*Math.sin(i*3.871)
  lock(h,[[a[0],a[1]+drop,a[2]],[b[0]+dx,b[1]+1,b[2]-2],[c[0],c[1]+drop,c[2]+4],[c[0]+dx,c[1]+6+drop,c[2]+25]],[1.3,6.7,3.6,.2],col,1,true)
  if(i%2===1)lock(h,[[a[0],a[1],a[2]],[b[0]+dx-4,b[1]+3,b[2]-9],[b[0]+3,b[1]-9,b[2]-6],[c[0]+dx,c[1],c[2]]],[.5,1.4,1,.12],0x76564a,.8,true)
 }
 for(const s of sides){
  lock(h,[[s*96,105,-27],[s*96,78,-24],[s*94,57,-31],[s*87,39,-60],[s*69,24,-88],[s*48,17,-97]],
   [7,9,14,17,12,2],hair)
  lock(h,[[0,59,-111],[s*12,60,-112],[s*31,57,-106],[s*42,51,-99],[s*49,42,-94],[s*55,33,-92]],
   [3.1,7.61,6.81,5.98,4.7,1.94],hair)
  lock(h,[[s*44,53,-99],[s*49,48,-99],[s*53,45,-99],[s*57,50,-98]],[3.71,4,2.4,.12],light,.5,true)
 }
}

function Mina(h:Head){
 h.ball(h.hair,[0,51,104],[72,38,41],12,8)
 for(let i=-3;i<=3;i++){
  const k=i/3
  lock(h,[[66*k,92,63],[74*k,78,89],[68*k,59+7*Math.cos(i),121],[77*k,34,113],[59*k,31,87]],[14,21,19,11,.4],i%2?h.hair:h.light,.77,true)
 }
 for(const s of sides){
  lock(h,[[s*53,172,-77],[s*81,149,-60],[s*95,115,-42],[s*86,102,-46],[s*82,87,-53],[s*88,77,-49]],[9,13,9,5,3,.39])
 }
 for(let i=0;i<4;i++){
  const a=5*i,t=i*6
  lock(h,[[16-a,192,0],[21-a,216,-41],[9-t,218,-78],[-42-t,195,-91+a],[-49-t,175,-76+a],[-73-t,168,-77+a],[-89-t,140,-73+a],[-69-t,122,-80+a],[-80-t,102,-80+a],[-99-t,92,-73+a],[-95-t,77,-76+a],[-83-t,71,-80+a]],
    [7,12,15,19,12,16,12,7.7,5.7,4,2.71,.19],i===1?h.light:h.hair,1.46)
 }
 for(let j=0;j<3;j++){
  const x=-j*15,z=16*j
  lock(h,[[-23,197,-82],[-56,224,-91+z],[-91+x,192,-77+z],[-98+x,166,-69+z],[-88+x,147,-65+z],
   [-101+x,123,-68+z],[-106+x,104,-63+z],[-93+x,89,-63+z],[-95+x,73-j*5,-54+z],[-109+x,76-j*8,-49+z]],
   [8,16,21,14,11,10,8,6,3.5,.35],j===0?h.hair:0x4b2b1d,1.83,true)
 }
 lock(h,[[32,199,-34],[41,220,-68],[15,204,-93],[22,179,-91],[43,175,-86],[62,156,-74],[57,145,-76]],
  [13,15,14,9,8,6,.29],0x603829)
 lock(h,[[28,183,-57],[22,226,-64],[-8,218,-86],[-27,185,-94],[-39,174,-83]],
  [6,11,16,13,.73],h.hair)
}

function Sato(h:Head){
 for(const s of sides){
  for(let j=0;j<5;j++){
   const y=178-j*13+4*s,z=j*22,q=Math.cos(j*2+s)
   const tip=s*(129+q*12)
   lock(h,[[s*71,y+24,-27+z],[s*106,y-5,-33+z],[s*121,y-26,-19+z],[tip,y-22+11*q,2+z],[tip+8*s,y-5+21*q,19+z]],
    [6,17,13,6,.19],j===1?0x422520:h.hair,1.97,true)
   lock(h,[[s*74,y+32,-32+z],[s*103,y+9,-34+z],[s*124,y-13,-24+z],[tip+13*s,y+15*q,-13+z]],
    [2,3,1.58,.11],0x47312c,2,true)
  }
  for(let j=0;j<5;j++){
   const y=118+j*19
   const offset=7*Math.sin(s+j*4.62)
   lock(h,[[s*73,y,-31],[s*102,y-.69*j,-13],[s*(111-j),y-31+offset,36],[s*99,y-24,71],[s*(107+offset),y-32,98],[s*(112+offset),y-13+offset,117]],
     [4,17,20,18,11,.21],j===1||j===4?0x382327:h.hair,1.31)
  }
  lock(h,[[s*83,129,-49],[s*93,100,-47],[s*89,78,-38],[s*77,66,-47]],[12,8,5,.42],h.hair)
 }
 for(let i=-3;i<=3;i++){
  const x=i*26
  lock(h,[[x,199,63],[x*.9,139,112],[x+5,99,112],[x-11,65,108],[x-8,50,83],[x+4,45,93]],
    [16,21,21,17,8,.29],i%3===0?h.light:h.hair,.72,true)
 }
 for(let j=0;j<4;j++){
  const y=222-j*12
  lock(h,[[-64,y-38,64],[-24,y,84+j*7],[5,y-5,91+j*8],[62,y-40,83+j*6],[83,y-31,78]], [2,13,17,13,.6],j%2?h.hair:0x392527,1.31,true)
 }
 // A high side part flows into one long wave, with deliberately broken tips.
 for(let j=0;j<4;j++){
  const y=j*3,z=17*j
  lock(h,[[-21,194,5],[-11,225-y,-37+z],[23,241-y,-65+z],[56+j*5,212-y,-76+z],[81+j*3,166-y,-83+z],[111+j*4,147-y,-69+z],[130+j*2,155-y,-58+z],[127+j,169-y,-52+z]],
   [15,22,18,21,19,13,6,.17],j===2?0x3f2828:h.hair,1.63)
 }
 lock(h,[[-16,184,-81],[3,212,-88],[38,211,-90],[55,172,-94],[72,152,-85],[92,157,-82],[93,170,-74]],
  [9,13,14,11,7,3,.2],h.hair)
 lock(h,[[-21,202,-44],[-53,225,-62],[-83,205,-57],[-96,173,-61],[-116,161,-52],[-124,178,-43]],
  [14,19,23,16,9,.21],0x352427)
 lock(h,[[-18,176,-85],[-38,198,-93],[-64,186,-86],[-84,150,-78],[-105,140,-67],[-115,151,-62]],
  [5,12,15,13,6,.12],h.hair)
}

export function locks(h:Head){
 h.b.finish(.585,.01,.074)
 scalp(h)
 ;[Nori,Kei,Mina,Sato][h.i](h)
 h.b.finish()
}
