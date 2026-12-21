import * as T from 'three/webgpu'
import type {PropKind} from './layout'

const ink=0x18344b,metal=0x416677,steel=0x99b6b6,cream=0xffefc6,orange=0xfa7731,
 red=0xe33235,yellow=0xffc528,wood=0xb86029,honey=0xe89e44,dark=0x713b2c,
 teal=0x008c96,lime=0xa6cd37,leaf=0x4eac54,pine=0x19695b,berry=0x912660
const tau=2*Math.PI,ends=[-1,1]
type P=[number,number,number]

/** Twelve taut umbrella gores sharing a scalloped valance. The underside
 * has its own winding and a cooler lining visible below the eaves. */
function parasol(){
 const xyz:number[]=[],rgb:number[]=[]
 const tri=(a:P,b:P,c:P,tint:number)=>{
  xyz.push(...a,...b,...c,...a,...c,...b)
  const col=new T.Color(tint).toArray()
  const lining=new T.Color(tint).multiplyScalar(.64).toArray()
  rgb.push(...col,...col,...col,...lining,...lining,...lining)
 }
 const point=(k:number,r:number,h:number):P=>[r*Math.cos(k*tau/12),h,r*Math.sin(k*tau/12)]
 for(let k=0;k<12;k++){
  const col=k%2?red:yellow
  const a=point(k,.56,.145),b=point(k+1,.56,.145)
  tri([0,.26,0],b,a,col)
  const c=point(k,1.12,-.12),d=point(k+1,1.12,-.12)
  tri(a,b,c,col);tri(b,d,c,col)
  const l=point(k,1.12,-.17),r=point(k+1,1.12,-.17),m=point(k+.5,1.082,-.26)
  tri(c,d,l,col);tri(l,d,r,col);tri(l,r,m,col)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.computeVertexNormals()
 return g
}
export function makeShapes(){
 return {
  box:new T.BoxGeometry(),rod:new T.CylinderGeometry(.5,.5,1,10),
  orb:new T.IcosahedronGeometry(.55,0),
  parasol:parasol()
 }
}
export type Shapes=ReturnType<typeof makeShapes>
export interface Part{
 shape:keyof Shapes
 p:P
 size:P
 rotation:P
 color:number
 fly:boolean
 foliage?:boolean
}

/** Same parts feed both the intact batch and impact spray. Only pieces
 * marked fly detach. Small hardware and paint stay out of the particle pool. */
export function streetArt(kind:PropKind,variant=0){
 const parts:Part[]=[]
 function put(x:number,y:number,z:number,w:number,h:number,d:number,color:number,shape:keyof Shapes='box',fly=false,pitch=0,roll=0,yaw=0){
  parts.push({p:[x,y,z],size:[w,h,d],rotation:[pitch,yaw,roll],color,shape,fly})
 }
 const post=(x:number,y:number,z:number,w:number,h:number,col:number,fly=false)=>put(x,y,z,w,h,w,col,'rod',fly)
 const plank=(x:number,y:number,z:number,w:number,h:number,d:number,col:number)=>put(x,y,z,w,h,d,col,'box',true)
 const ball=(x:number,y:number,z:number,w:number,h:number,d:number,col:number,fly=true)=>put(x,y,z,w,h,d,col,'orb',fly)
 const board=(y:number,z:number,width:number,height:number,col:number)=>{
  put(0,y,z,width,height,.04,col)
  for(const s of ends)put(0,y+s*height*.36,z+.026,width*.92,.018,.016,cream)
 }
 // Stencilled lettering extruded directly on the vendor boards.
 const glyphs:Record<string,number[]>={
  D:[30,17,17,17,17,17,30],O:[14,17,17,17,17,17,14],G:[15,16,16,23,17,17,15],
  S:[15,16,16,14,1,1,30],N:[17,25,25,21,19,19,17],E:[31,16,16,30,16,16,31],
  W:[17,17,17,21,21,21,10],'1':[4,12,4,4,4,4,14],'2':[30,1,1,14,16,16,31],'3':[30,1,1,14,1,1,30]
 }
 function stencil(word:string,y:number,z:number,u:number,col:number){
  for(let k=0;k<word.length;k++)glyphs[word[k]].forEach((bits,j)=>{
   for(let x=0;x<5;x++)if(bits&(16>>x)){
    const start=x
    while(x<4&&(bits&(8>>x)))x++
    put((k*6+(start+x)*.5-word.length*3+1)*u,y+(3-j)*u,z,u*(x-start+1.01),u*1.01,.012,col)
   }
  })
 }
 switch(kind){
 case 'fence':
  // Individual cedar pickets, chamfered caps and a single old waymark.
  for(let j=0;j<7;j++){
   const x=(j-3)*.197,h=1.025+.059*Math.sin(j*3.74+variant*1.84)
   const tint=[0xad5726,0xce7c36,0xc27333,0xb26228,0xb96732][(j+variant*3)%5]
   plank(x,h/2-.04,0,.174,h+.08,.065,tint)
   put(x,h-.055,.036,.175,.102,.013,variant===1?0xffd38e:cream)
   put(x,h+.015,0,.121,.121,.065,variant===1?0xffd38e:cream,'box',false,0,.785)
   for(const y of [.23,.78])put(x,y,.035,.027,.016,.027,metal,'rod',false,Math.PI/2)
   for(const k of ends)put(x+k*.054,.43+.065*Math.cos(j+k),.034,.007,.15+.095*Math.cos(j),.006,dark)
  }
  for(const y of [.24,.77])plank(0,y,-.068,1.39,.115,.069,dark)
  if(variant===2){
   put(0,.54,.086,.44,.44,.048,ink,'box',true,0,.785)
   put(0,.54,.114,.398,.398,.024,yellow,'box',false,0,.785)
   for(const k of ends)put(.094*k,.545,.135,.254,.078,.017,ink,'box',false,0,-k*.64)
  }
  break
 case 'hedge':
  // Waist-height modular planter boxes screen the paved garden cut.
  plank(0,.157,0,1.365,.24,.65,0xaa593f)
  plank(0,.284,0,1.395,.077,.716,0xe89461)
  put(0,.321,0,1.28,.038,.56,dark)
  for(const x of ends){
   put(.547*x,.052,0,.16,.118,.58,metal)
   put(.638*x,.167,.335,.038,.175,.032,honey)
  }
  for(const x of [-.4,0,.4]){
   put(x,.167,.33,.086,.086,.036,cream,'box',false,0,.785)
   put(x,.167,.354,.044,.044,.022,teal,'box',false,0,.785)
  }
  for(const k of ends)put(0,.32,k*.345,1.354,.052,.054,0xfabc77,'box',false,-.45*k)
  for(let j=0;j<5;j++){
   const seed=(j+variant*6)*2.37,x=(j-2)*.283,h=.991+.103*Math.cos(seed)+.064*Math.sin(seed*1.25+variant*1.9)
   const tint=[0x3f8427,0x5e9c39,0x307937,0x7ea72b,0x418c42][(j+variant*3)%5]
   ball(x,.54,.06*Math.sin(seed),.58,.612,.69,pine)
   ball(x,h-.17,.082,.57,.66,.71,tint)
   ball(x+.04*Math.sin(seed),h+.013,-.083,.47,.319,.52,j%2?leaf:tint)
   for(let m=0;m<4;m++){
    const px=x+.11*Math.cos(seed+1.57*m),py=h-.24+.195*Math.sin(1.4*m+seed)
    ball(px,py,.336,.21,.23,.19,m%2?tint:leaf,false)
    if((m+j+variant)%3!==0)continue
    const petal=[0xf95370,0xffeadc,0xef9234][(variant+j)%3]
    for(let k=0;k<5;k++){
     const a=tau*k/5
     ball(px+.033*Math.sin(a),py+.033*Math.cos(a),.423,.058,.058,.055,petal,k===0)
    }
    ball(px,py,.451,.05,.046,.033,yellow,false)
   }
  }
  break
 case 'shutter':
  // Breakaway garage grille. Slots at eye level show the exit behind it.
  for(const x of [-.66,.66]){
   plank(x,2.2,0,.068,4.44,.09,metal)
   put(x,4.56,0,.069,.39,.096,steel)
  }
  put(0,4.694,0,1.4,.22,.24,ink)
  put(0,4.559,0,1.4,.067,.133,steel)
  put(0,4.477,.12,.238,1.4,.238,steel,'rod',false,0,Math.PI/2)
  for(const x of [-.62,.62]){
   put(x,4.48,.14,.294,.069,.294,metal,'rod',false,0,Math.PI/2)
   put(x,4.48,.14,.274,.145,.274,teal,'rod',false,0,Math.PI/2)
   put(x,1.98,.052,.036,3.78,.038,steel)
  }
  for(let j=0;j<13;j++){
   const y=.087+j*.163+(j>=6?2.29:0)
   plank(0,y,0,1.393,.159,.065,j===5||j===6?yellow:j%2?teal:0x147986)
   put(0,y+.055,.036,1.38,.021,.016,j===5||j===6?cream:0x61bebd)
  }
  for(let j=0;j<5;j++)put(0,1.32+j*.382,0,1.34,.036,.047,steel,'box',j%2===0)
  for(let j=0;j<5;j++)put((j-2)*.265,.90,.051,.178,.135,.028,ink,'box',false,0,.56)
  for(const s of ends){
   if(variant!==2)continue
   put(.216*s,.456,.055,.65,.195,.041,ink,'box',false,0,-s*.59)
   put(.216*s,.456,.086,.57,.135,.031,cream,'box',true,0,-s*.59)
  }
  break
 case 'hotdog':
  for(const s of ends){
   for(const z of [-.4,.4]){
    put(s*.51,.239,z,.48,.085,.48,ink,'rod',true,Math.PI/2)
    put(s*.51,.239,z*1.11,.36,.022,.36,cream,'rod',false,Math.PI/2)
    put(s*.51,.239,z*1.16,.15,.025,.15,red,'rod',false,Math.PI/2)
   }
   plank(s*.77,.672,0,.066,.60,.8,red)
   put(s*.745,.73,0,.038,.5,.82,cream)
  }
  put(0,.65,0,1.5,.62,.75,yellow)
  plank(0,.965,0,1.71,.085,.93,steel)
  put(0,.91,0,1.63,.055,.86,ink)
  board(.664,.397,.93,.41,red);stencil('DOGS',.665,.426,.032,cream)
  for(const s of ends){
   for(let j=0;j<4;j++)put(s*(.52+.054*j),.84-j%2*.056,.39,.056,.056,.02,red)
   const x=s*.105-.54
   post(x,1.13,.2,.127,.25,s<0?red:yellow,true)
   post(x,1.294,.2,.05,.08,cream)
  }
  put(.27,1.034,.01,.81,.051,.68,ink)
  for(let k=0;k<5;k++){
   const x=-.025+k*.15
   put(x,1.114,0,.116,.44,.116,0xbc4324,'rod',true,Math.PI/2)
   ball(x,1.114,.219,.117,.115,.13,orange,false)
   put(x,1.171,0,.017,.008,.39,yellow)
  }
  post(-.23,1.564,-.15,.058,1.166,steel,true)
  put(-.117,2.251,-.076,.047,.375,.047,steel,'rod',false,.43,-.745)
  put(0,2.18,0,.81,1,.81,0xffffff,'parasol',true)
  post(0,2.48,0,.084,.11,red)
  break
 case 'fruit':
  for(const s of ends){
   for(const z of [-.356,.356])plank(s*.896,.433,z,.1,.866,.10,dark)
   plank(s*.9,1.47,-.364,.07,1.59,.07,wood)
   plank(0,.79,s*.448,2,.285,.05,honey)
  }
  plank(0,.335,0,1.96,.11,.84,honey)
  put(0,.72,0,1.96,.13,.87,dark)
  for(let k=0;k<4;k++)put((k-1.5)*.647,.896,0,.048,.22,.87,wood)
  for(let k=0;k<3;k++){
   const x=(k-1)*.648,col=[red,lime,orange][k]
   for(let row=0;row<3;row++)for(let j=0;j<3;j++)
    ball(x+(j-1)*.195,.956,(row-1)*.24,.203,.195,.212,col,row!==0)
   for(const s of ends){
    ball(x+s*.104,1.113,.073,.216,.207,.212,col)
    ball(x+s*.104,1.113,-.144,.21,.216,.2,col,false)
   }
   ball(x,1.269,0,.211,.205,.209,col)
   put(x+.037,1.374,.006,.106,.026,.056,pine,'box',false,0,.36)
   plank(x,.484,.4,.58,.278,.054,wood)
   put(x,.515,.433,.216,.062,.02,dark)
   put(x,.816,.487,.273,.156,.022,ink,'box',true)
   put(x-.043,.82,.503,.05,.05,.016,cream,'box',false,0,.785)
   const start=parts.length
   stencil(String(k+1),.82,.505,.015,cream)
   for(let j=start;j<parts.length;j++)parts[j].p[0]+=x+.042
  }
  for(let j=0;j<9;j++){
   const x=(j-4)*.239,col=j%2?cream:teal
   put(x,2.123,.052,.24,.061,1.136,col,'box',j%2===0,.24)
   put(x,1.915,.599,.24,.16,.048,col)
   put(x,1.836,.6,.233,.05,.106,col,'rod',false,Math.PI/2)
  }
  break
 case 'pole':
  post(0,.195,0,.36,.39,metal)
  for(let k=0;k<4;k++)post(0,.81+k*1.62,0,.24-k*.017,1.62,wood,true)
  for(let k=0;k<6;k++)post(0,.54+k*.17,0,.257,.17,k%2?yellow:ink)
  for(const h of [4.92,6.1]){
   plank(0,h,0,1.82,.136,.132,dark)
   for(const s of ends){
    put(s*.323,h-.209,0,.078,.75,.079,metal,'box',false,0,-s*.934)
    post(s*.76,h+.16,0,.129,.206,teal,true)
    post(s*.76,h+.231,0,.17,.048,steel)
   }
  }
  put(.08,1.762,.095,.205,.37,.055,cream,'box',true,0,.17)
  put(.08,1.811,.126,.172,.068,.015,red)
  break
 case 'meter':
  post(0,.058,0,.245,.116,ink)
  post(0,.663,0,.088,1.189,metal,true)
  post(0,.992,0,.124,.116,yellow)
  put(0,1.294,0,.333,.236,.223,teal,'box',true)
  put(0,1.415,0,.337,.226,.331,teal,'rod',true,Math.PI/2)
  put(0,1.416,.118,.257,.038,.246,cream,'rod',false,Math.PI/2)
  put(0,1.413,.14,.026,.153,.018,red,'box',false,0,-.56)
  put(0,1.261,.119,.201,.077,.031,steel)
  put(0,1.261,.138,.159,.035,.023,ink)
  for(let k=-4;k<=4;k++){
   const a=k*.423
   put(.098*Math.sin(a),1.416+.098*Math.cos(a),.139,.011,.029,.008,k>1?red:metal,'box',false,0,-a)
  }
  put(0,1.416,.147,.035,.019,.035,metal,'rod',false,Math.PI/2)
  put(0,1.416,.07,.293,.061,.293,metal,'rod',false,Math.PI/2)
  post(0,.138,0,.169,.038,steel)
  for(const s of ends)put(s*.177,1.29,0,.045,.18,.188,metal,'box',false,-.15)
  break
 case 'bench':
  for(const s of ends){
   for(const z of [-.19,.19])put(s*.659,.213,z,.097,.432,.099,pine,'box',true,-z)
   put(s*.659,.409,0,.122,.108,.576,pine)
   put(s*.659,.669,-.241,.092,.599,.064,pine,'box',true,-.159)
   put(s*.659,.583,.166,.071,.349,.07,pine)
   plank(s*.659,.747,-.014,.105,.052,.494,pine)
  }
  for(let j=0;j<4;j++)plank(0,.471,(j-1.5)*.144,1.845,.066,.128,j%2?wood:honey)
  for(let j=0;j<3;j++){
   plank(0,.64+j*.136,-.166-j*.023,1.845,.12,.072,j%2?wood:honey)
   for(const s of ends)put(s*.66,.64+j*.136,-.123-j*.023,.038,.038,.02,ink)
  }
  break
 case 'tree':{
   // Three reusable silhouettes. Tapered forks, irregular crowns and
   // individual clusters are baked into the same instanced street batch.
   const tall=variant===1,bloom=variant===2
   const bark=tall?0x665441:bloom?0x583737:0x664535
   const colors=tall?[0x1c5144,0x346b46,0x538355,0x84a959]:
    bloom?[0x5a4356,0xa7566a,0xdc7880,0xffb39c]:[0x255542,0x3a7642,0x679845,0x99b953]
   const branch=(a:P,b:P,r:number,fly:boolean)=>{
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    put(a[0]+x/2,a[1]+y/2,a[2]+z/2,r,Math.hypot(x,y,z)+.036,r,bark,'rod',fly,Math.atan2(Math.hypot(x,z),y),0,Math.atan2(x,z))
   }
   put(0,.025,0,.80,.055,.80,0x504e42)
   for(let j=-3;j<=3;j++)put(j*.107,.06,0,.042,.012,.71,ink)
   const joint:P=[.09,1.29,.035]
   branch([0,0,0],joint,.266,true)
   branch(joint,[-.105,2.49,.01],.172,true)
   for(let j=0;j<5;j++){
    const a=j*2.4
    branch([.3*Math.cos(a),.07,.3*Math.sin(a)],[0,.49,0],.094,false)
   }
   function crown(x:number,y:number,z:number,w:number,h:number,tint:number,fly=false){
    put(x,y,z,w,h,w*.86,tint,'orb',fly,.08*Math.sin(y),x*.23,y*2)
    parts.at(-1)!.foliage=true
   }
   for(let i=0;i<8;i++){
    const angle=i*2.399+variant*.87,dx=Math.cos(angle),dz=Math.sin(angle)
    const radius=(tall?.49:.84)*(.78+.18*Math.cos(i*4)+.19*Math.sin(i*2))
    const x=dx*radius,z=dz*radius,h=2.27+i*(tall?.318:.16)
    const mid:P=[x*.52,h-.49,z*.52]
    branch(i<3?joint:[-.05,2.03,0],mid,.118-i*.005,true)
    branch(mid,[x,h,z],.073,false)
    const w=(tall?.76:1.18)*(.94+.12*Math.sin(i*2.17))
    crown(x,h,z,w,tall?1.5:.93,colors[i%2],true)
    crown(x*.91,h+.31,z*.97,w*.96,tall?1.22:.76,colors[2],false)
    for(let j=-1;j<=1;j++){
     const t=angle+j*1.1
     ball(x+w*.34*Math.cos(t),h+.34+.165*Math.sin(i+j),z+w*.34*Math.sin(t),.37,.29,.46,colors[j===1?3:2],false)
    }
   }
   crown(-.075,tall?4.97:3.81,.02,tall?.81:1.29,tall?1.6:.89,colors[2],true)
   crown(.04,tall?5.28:4.05,.13,.76,.69,colors[3])
   break
  }
  case 'news':
  put(0,.539,0,1.535,1.078,.726,teal)
  plank(0,.104,0,1.62,.186,.784,ink)
  for(const s of ends)plank(s*.739,1.449,-.246,.075,1.536,.12,ink)
  plank(0,1.556,-.352,1.49,1.243,.052,metal)
  for(let j=0;j<3;j++){
   const y=.709+j*.422,z=.424-j*.129
   for(let k=0;k<5;k++){
    const x=(k-2)*.278
    put(x,y,z,.25,.358,.052,cream,'box',true,-.186)
    put(x,y+.09,z+.017,.214,.074,.014,[red,teal,berry,yellow,ink][(k+j)%5],'box',false,-.186)
    put(x-.053,y-.041,z+.046,.103,.112,.017,[orange,metal,pine][(k+j)%3],'box',false,-.186)
    for(let t=0;t<3;t++)put(x+.055,y-t*.04,z+.039+t*.008,.08,.017,.011,ink,'box',false,-.186)
   }
   plank(0,y-.146,z+.096,1.59,.079,.19,ink)
  }
  plank(0,2.152,0,1.756,.137,1.086,red)
  put(0,2.193,0,1.763,.038,1.094,yellow)
  board(1.904,.504,1.641,.451,red);stencil('NEWS',1.904,.533,.037,cream)
  break
 case 'sign':
  for(const s of ends){
   for(const t of ends)put(t*.304,.531,s*.152,.074,1.1,.067,honey,'box',true,-s*.265)
   put(0,.627,s*.133,.59,.801,.041,ink,'box',true,-s*.265)
   plank(0,1.062,s*.039,.706,.072,.064,wood)
   put(-.025,.772,s*.119,.363,.085,.02,yellow,'box',false,-s*.265)
   for(const k of ends)put(.134,.772+k*.057,s*(.119-k*.016),.231,.081,.024,yellow,'box',false,-s*.265,-k*.785)
   for(let k=0;k<3;k++)put(0,.56-k*.091,s*(.172+k*.025),.435-.056*k,.041,.024,k?cream:orange,'box',false,-s*.265)
  }
  break
 case 'bin':
  post(0,.396,0,.568,.792,pine,true)
  for(let k=0;k<12;k++){
   const a=k*tau/12
   put(.276*Math.cos(a),.39,.276*Math.sin(a),.045,.635,.041,teal,'box',k%2===0)
  }
  post(0,.81,0,.654,.11,yellow,true)
  post(0,.875,0,.47,.035,ink)
  put(0,.464,.302,.195,.173,.038,cream)
  for(const s of ends)put(.032*s,.447,.33,.102,.031,.023,pine,'box',false,0,s*.94)
  put(0,.495,.33,.115,.031,.022,pine)
  for(let k=0;k<12;k++){
   const a=tau*k/12
   put(.237*Math.cos(a),.857+.009*Math.sin(k*3),.237*Math.sin(a),.143,.052,.073,k%2?ink:metal,'box',false,.33*Math.sin(k),0,Math.PI/2-a)
  }
  put(-.063,.939,-.064,.139,.179,.137,cream,'rod',true,.14,.43)
  put(-.063,.936,-.064,.141,.081,.139,red,'rod',false,.14,.43)
  put(-.104,1.024,-.051,.158,.037,.155,ink,'rod',false,.14,.43)
  put(.093,.898,.065,.129,.118,.114,steel,'box',true,.261,.446)
  put(.151,.935,.029,.072,.103,.109,cream,'box',false,.35,.758)
  break
 case 'planter':
  put(0,.238,0,1.125,.441,.52,0xba5332)
  plank(0,.449,0,1.211,.138,.59,orange)
  put(0,.521,0,1.121,.026,.51,dark)
  for(const s of ends){
   put(.43*s,.044,0,.18,.086,.41,0x7e422f)
   put(0,.385,.25*s,1.165,.085,.046,0xd06230,'box',false,.63*s)
   put(0,.488,.29*s,1.184,.041,.041,0xffaf5c,'box',false,.58*s)
  }
  for(let k=0;k<8;k++){
   const x=(k-3.5)*.132,h=.838+.105*Math.cos(k*2.6),z=.107*(k%2?1:-1)
   ball(x,.63,z,.31,.259,.267,k%2?leaf:pine)
   put(x,(h+.516)/2,z,.021,h-.51,.022,pine,'rod')
   for(const s of ends)put(x+.048*s,h-.108,z+.02,.147,.042,.081,k%2?lime:leaf,'orb',false,0,.57*s)
   for(let a=0;a<6;a++){
    const u=a*tau/6
    ball(x+.052*Math.cos(u),h+.046*Math.sin(u),z,.079,.074,.096,[cream,0xfa6749,0xf5af22,0xdd4766][k%4],false)
   }
   ball(x,h,z+.031,.09,.084,.086,yellow)
  }
 }
 return parts
}

const crownShape=new T.IcosahedronGeometry(.54,1)
const leafPos=crownShape.getAttribute('position')
for(let i=0;i<leafPos.count;i++){
 const x=leafPos.getX(i),y=leafPos.getY(i),z=leafPos.getZ(i)
 const k=1+.135*Math.sin(12*x+6*y)*Math.cos(9*z-4*y)+.074*Math.sin(15*z+x)
 leafPos.setXYZ(i,x*k,y*k,z*k)
}
crownShape.computeVertexNormals()
export function bake(parts:Part[],shapes:Shapes){
 const pos:number[]=[],color:number[]=[],normal:number[]=[],indices:number[]=[]
 const m=new T.Matrix4(),n=new T.Matrix3(),v=new T.Vector3(),q=new T.Quaternion()
 const tint=new T.Color(),rgb=new T.Color()
 for(const part of parts){
  const g=part.foliage?crownShape:shapes[part.shape],a=g.attributes,base=pos.length/3
  m.compose(new T.Vector3(...part.p),q.setFromEuler(new T.Euler(...part.rotation,'YXZ')),v.set(...part.size))
  n.getNormalMatrix(m)
  tint.set(part.color)
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i).applyMatrix4(m)
   pos.push(v.x,v.y,v.z)
   v.fromBufferAttribute(a.normal,i).applyMatrix3(n).normalize()
   normal.push(v.x,v.y,v.z)
   if(a.color)rgb.fromBufferAttribute(a.color,i)
   else rgb.copy(tint)
   const gain=part.foliage?.84+.24*v.y+.17*a.position.getY(i):.87+.13*v.y
   color.push(rgb.r*gain,rgb.g*gain,rgb.b*gain)
  }
  if(g.index)for(const j of g.index.array)indices.push(j+base)
  else for(let j=0;j<a.position.count;j++)indices.push(j+base)
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(indices)
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.computeBoundingBox()
 geo.computeBoundingSphere()
 return geo
}
