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
}

/** Same parts feed both the intact batch and impact spray. Only pieces
 * marked fly detach. Small hardware and paint stay out of the particle pool. */
export function streetArt(kind:PropKind){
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
  put(0,1.261,.122,.159,.047,.026,ink)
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
 case 'tree':
  put(0,.048,0,.85,.096,.85,metal)
  for(const s of ends)for(let i=1;i<5;i++)put(.089*s*i,.099,0,.047,.012,.698,ink)
  post(0,.573,0,.266,1.122,dark,true)
  post(0,1.625,0,.21,1.078,wood,true)
  for(let k=0;k<7;k++){
   const a=k*tau/7,x=.515*Math.cos(a),z=.515*Math.sin(a)
   put(x*.5,1.63,z*.5,.112,1.02,.111,dark,'box',true,.58,0,Math.PI/2-a)
   ball(x,2.27+.23*(k%3),z,1.43,1.48,1.34,[pine,leaf,0x79bf43][k%3])
  }
  ball(0,3.17,0,1.602,1.52,1.64,0x8dc73d)
  break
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
  for(const s of ends)ball(s*.094,.902,-.075,.185,.126,.143,s>0?cream:orange)
  break
 case 'planter':
  put(0,.238,0,1.125,.441,.52,0xba5332)
  plank(0,.449,0,1.211,.138,.59,orange)
  put(0,.521,0,1.121,.026,.51,dark)
  for(let k=0;k<7;k++){
   const x=(k-3)*.157,h=.8+.103*Math.cos(k*3)
   ball(x,.64,.094*Math.sin(k*4),.354,.413,.349,k%2?leaf:pine)
   put(x,(h+.55)/2,.15,.024,h-.55,.024,pine)
   put(x,(h+.63)/2,-.063,.024,h-.47,.024,pine)
   ball(x,h,.15,.135,.135,.125,k%2?yellow:red)
   ball(x,h+.08,-.063,.147,.142,.154,k%2?red:cream)
  }
 }
 return parts
}

export function bake(parts:Part[],shapes:Shapes){
 const pos:number[]=[],color:number[]=[],normal:number[]=[],indices:number[]=[]
 const m=new T.Matrix4(),n=new T.Matrix3(),v=new T.Vector3(),q=new T.Quaternion()
 const tint=new T.Color(),rgb=new T.Color()
 for(const part of parts){
  const g=shapes[part.shape],a=g.attributes,base=pos.length/3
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
   const gain=.87+.13*v.y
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
