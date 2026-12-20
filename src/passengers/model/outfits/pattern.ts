import { TAU, arc, mix, type P, type Builder } from '../builder'
import { palette, ink } from '../style'

export const sides=[-1,1]
export const stitch=0xf7c789, hide=0x53342b, wheat=0xffc35a, berry=0xa92332
export const soft=(v:number)=>Math.max(0,Math.min(1,v))
const power=(x:number,n:number)=>Math.sign(x)*Math.pow(Math.abs(x),n)
const bell=(v:number)=>1/(1+v*v)
type Pattern=[phase:number,y:number,offset:number]
type Edge=(q:number)=>Pattern

/** Measurements are in spine-local metres. Each garment has an individual
 * waist, bust or sternum, lumbar curve, shoulder pitch and collar opening. */
export class Form{
 readonly hem:number
 readonly top:number
 readonly waist:number
 readonly coat:number
 readonly rows:number[][]
 constructor(readonly b:Builder,readonly who:number){
  const i=who
  const hip=[.174,.192,.205,.16][i]
  const shirt=[.167,.209,.203,.181][i]
  const waist=this.waist=[.124,.181,.157,.13][i]
  const shoulder=[.179,.219,.185,.182][i]
  const chest=[.166,.213,.173,.172][i]
  const neck=this.top=[.05,.066,.055,.054][i]
  const depth=[.132,.147,.161,.116][i]
  const lower=[.092,.127,.127,.105][i]
  const bulk=[.003,.013,.008,.029][i]
  const offset=this.hem=[-.014,-.053,-.04,-.023][i]
  this.coat=palette[i].coat
  // Height, half width, front and back projections.
  this.rows=[
   [offset,shirt,.117+bulk,.113+bulk],
   [offset+.008,shirt+.003,.119+bulk,.117+bulk],
   [offset+.018,shirt+.004,.121+bulk,.12+bulk],
   [.024,(hip+waist)*.5+bulk,.106+bulk,.104+bulk],
   [.044,waist+.011+bulk,.097+bulk,.099+bulk],
   [.062,waist+.005+bulk,lower+.01,.098+bulk],
   [.079,waist+bulk,lower+.005,.096+bulk],
   [.105,waist+.001+bulk,lower+.004,.098+bulk],
   [.141,waist+.003+bulk*.92,lower+.005,.101+bulk*.87],
   [.173,(waist+chest)*.473+bulk,lower+.005,.106+bulk*.78],
   [.197,(waist+chest)*.486+bulk*.76,lower+.009,.112+bulk*.67],
   [.213,(waist+chest)*.51+bulk*.68,(lower+depth)*.52,.117+bulk*.44],
   [.238,chest-.005,depth-.008,.119+bulk*.39],
   [.257,chest-.002,depth+.002,.121+bulk*.39],
   [.278,chest,depth+.005,.122+bulk*.39],
   [.302,chest+.001,depth-.001,.121+bulk*.36],
   [.328,chest+.003,depth-.009,.119+bulk*.27],
   [.352,chest+.004,depth-.021,.116+bulk*.22],
   [.377,shoulder-.003,.103,.111],
   [.398,shoulder,.092,.102],
   [.415,shoulder-.005,.086,.098],
   [.428,shoulder-.022,.078,.093],
   [.444,shoulder*.72,.071,.083],
   [.455,neck+.023,.065,.071],
   [.461,neck+.001,.051,.059]
  ]
  if(i===2)this.rows.splice(0,3)
 }
 /** The same fitted surface locates the front, back, yokes, seams and pockets. */
 at(a:number,y:number,d=0):P{
  const rows=this.rows
  let j=1
  while(j<rows.length-1&&y>rows[j][0])j++
  const lo=rows[j-1],hi=rows[j],q=soft((y-lo[0])/(hi[0]-lo[0]))
  const s=Math.sin(a),c=Math.cos(a),side=Math.abs(s)
  const depth=mix(lo[c<0?3:2],hi[c<0?3:2],q)
  const x=mix(lo[1],hi[1],q)
  // Bias-pinched folds radiate from the waistband and from under each arm.
  const waist=bell((y-.083)/.059)
  const tension=bell((y-.245-.053*side)/.048)
  const grain=(.0064*Math.sin(y*162+s*6.9)+.0032*Math.cos(y*259-a*4))*waist
    +.0052*Math.sin(136*y-9*s+3*Math.cos(a))*tension
  const ease=(grain*(.24+.76*side)+.0021*Math.sin(11*a+4*y)*bell((y-.22)/.18))
  const lapel=y>.39?soft((y-.39)/.07)*Math.max(0,c)**3:0
  const crease=this.who===2?.008:0
  const bust=crease*bell((y-.267)/.061)*Math.sin(3.8*a)**2
  return [power(s,.955)*(x+d+ease),y-lapel*.043-side**2*.012*soft((y-.355)/.07),
   -power(c,.87)*(depth+d+ease+(c>0?bust:0))]
 }
 point([a,y,d]:Pattern){return this.at(a,y,d)}
 shell(){
  this.b.finish(.71)
  const n=this.rows.length-1
  this.b.grid(this.coat,40,n,(u,v)=>this.at(u*TAU,this.rows[Math.round(v*n)][0]),(u,v)=>{
   const y=this.rows[Math.round(v*n)][0],s=Math.sin(u*TAU)
   const wrinkle=.044*Math.sin(y*162+s*6.9)*bell((y-.083)/.072)
   return (.981+.029*Math.sin(33*Math.PI*u+v*4)+wrinkle)
     *(1-.262*Math.abs(s)**3*bell((y-.285)/.141))*(1-.29*bell((y-.017)/.023))
  },undefined,true)
 }
 fabric(c:number,n:number,m:number,draw:(u:number,v:number)=>Pattern){
  this.b.grid(c,n,m,(u,v)=>this.point(draw(u,v)),(u,v)=>.882+.112*v+.037*Math.sin(u*Math.PI))
 }
 seam(c:number,edge:Edge,w=.0015,n=12){
  this.b.tube(c,arc(n,t=>this.point(edge(t))),w,4)
 }
 edge(c:number,a:number,b:number,y:number,end:number,lift=.005,n=7){
  this.fabric(c,n,2,(u,v)=>[mix(a,b,u),mix(y,end,v),lift])
 }
 stud(c:number,a:number,y:number,r:number,d=.012){
  const p=this.at(a,y,d)
  this.b.finish(.32,.56,.16)
  this.b.ball(ink,p,[r,r,.0053],7,4)
  this.b.ball(c,[p[0],p[1],p[2]-.0039],[r*.74,r*.74,.0042],7,4)
  this.b.finish()
 }
 /** Folded stand and rolled top welt. Front corners open around the neckline. */
 collar(c:number,piping:number,opening:number,rise:number){
  const get=(u:number,v:number):P=>{
   const a=mix(opening,TAU-opening,u)
   const p=this.at(a,.435+.023*v,.005)
   const shape=this.top+.024+.009*v
   const k=.38+.62*v
   return [mix(p[0],shape*Math.sin(a),k),p[1]+v*rise,
    mix(p[2],-(this.top+.025+.011*v)*Math.cos(a),k)]
  }
  this.b.grid(c,24,4,get)
  this.b.grid(c,24,1,(u,v)=>{
   const p=get(u,1),k=1-.193*v
   return [p[0]*k,p[1]-.008*v,p[2]*k]
  })
  this.b.tube(piping,arc(24,t=>get(t,1)),.0025,4)
 }
}
