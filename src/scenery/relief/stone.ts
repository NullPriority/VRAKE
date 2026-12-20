import * as T from 'three/webgpu'
import {clamp,noise,smooth,summit, type Ridge} from './field'

export type Stand={x:number;y:number;z:number;size:number;angle:number;shade:number}
const slate=new T.Color(0x5f6369),pale=new T.Color(0xa69f95),iron=new T.Color(0x917463)
const grass=new T.Color(0x819451),heath=new T.Color(0x5d7435),pine=new T.Color(0x2f5142)
const frost=new T.Color(0xe4ebe6),strand=new T.Color(0xb8a28c),wave=new T.Color(0x424a53)
const surface=new T.Color(),rock=new T.Color(),brush=new T.Color()

/** Adjacent triangles share their edge samples. A smaller height difference
 * wins each saddle diagonal, reducing checker artifacts on ridged slopes. */
export class Formation {
 positions:number[]=[]
 indices:number[]=[]
 colors:number[]=[]
 constructor(readonly stands:Stand[]){}
 ridge(b:Ridge){
  const step=b.far?12.5:Math.max(2.05,Math.min(5.1,Math.min(b.width,b.depth)*.038))
  this.grid(b.x-1.13*b.width,b.z-1.13*b.depth,b.width*2.26,b.depth*2.26,step,
    (x,z)=>summit(b,x,z),b.far?'distant':'island')
 }
 grid(x0:number,z0:number,w:number,d:number,step:number,field:(x:number,z:number)=>number,type:'island'|'distant'|'land'){
  const nx=Math.ceil(w/step),nz=Math.ceil(d/step)
  const dx=w/nx,dz=d/nz,stride=nx+1,vertices=(nz+1)*stride
  const heights=new Float32Array(vertices)
  const ids=new Int32Array(vertices).fill(-1)
  const near=type==='land',far=type==='distant'
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   heights[i+stride*j]=field(x0+i*dx,z0+j*dz)
  }
  const vertex=(i:number,j:number)=>{
   const id=j*stride+i
   if(ids[id]!==-1)return ids[id]
   const x=x0+i*dx,z=z0+j*dz,y=heights[id]
   ids[id]=this.positions.length/3
   this.positions.push(x,y,z)
   const a=heights[id+(i<nx?1:0)],b=heights[id-(i>0?1:0)]
   const c=heights[id+(j<nz?stride:0)],e=heights[id-(j>0?stride:0)]
   const slope=.5*Math.hypot((a-b)/dx,(e-c)/dz)
   // Concavities and overlying strata absorb light. Broad folds are cool
   // slate and iron-rich seams warm up in the low coastal sun.
   const concave=(a+b+c+e-4*y)/(4*step)
   const occlusion=clamp(1.01-.46*concave)
   const geology=noise(x*.023,z*.032)
   const seam=noise(x*.044+.061*y,z*.031-.054*y)
   const wet=smooth(1.83,-.18,y)
   const fertile=(1-smooth(.58,1.48,slope+.22*seam))*smooth(1.64,6,y)
   const crown=smooth(97,215,y+25*geology)
   const treeline=(1-smooth(near?135:85,near?146:151,y+12*seam))
   const snow=smooth(far?174:158,far?208:195,y+21*seam+9*geology+17*concave)*(1-smooth(.74,2.66,slope))
   rock.copy(slate).lerp(pale,clamp(.51+.36*seam-.26*geology+.05*concave))
   rock.lerp(iron,.48*smooth(-.19,.82,geology)).lerp(strand,smooth(4,1.9,y))
   brush.copy(heath).lerp(grass,smooth(-.37,.62,geology))
   const forest=smooth(-.29,.45,noise(.038*x,.041*z)+.37*seam)*treeline
   brush.lerp(pine,forest)
   surface.copy(rock).lerp(brush,fertile*(1-crown))
   surface.lerp(frost,snow).lerp(wave,wet)
   const brightness=(near?1:1.12)*Math.max(.53,occlusion)*(.94+.095*seam)
   this.colors.push(surface.r*brightness,surface.g*brightness,surface.b*brightness)
   if(!far&&forest>(near?.56:.22)&&y>3&&slope<1.01&&fertile>.31&&this.stands.length<5800){
    const size=(near?3.66:5.8)*treeline*(.9+.51*noise(x*1.91,z*1.07))
    const jx=.424*noise(x*.67,z*1.39),jz=.422*noise(z*.73,x*1.71)
    // Jitter in the sampled tangent plane breaks up grid-aligned rows.
    const level=y+.5*jx*(a-b)+.5*jz*(c-e)-.23
    if(size>2)this.stands.push({x:x+jx*dx,y:level,z:z+jz*dz,size,angle:(7*x+4*z)%Math.PI,shade:brightness})
   }
   return ids[id]
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const id=i+j*stride
   const aa=heights[id],bb=heights[id+1],cc=heights[id+stride],dd=heights[id+stride+1]
   if(Math.max(aa,bb,cc,dd)<-.55)continue
   const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),e=vertex(i+1,j+1)
   if(Math.abs(aa-dd)<Math.abs(bb-cc))this.indices.push(a,c,e,a,e,b)
   else this.indices.push(a,c,b,c,e,b)
  }
 }
 mesh(material:T.Material,root:T.Group,name:string){
  const geometry=new T.BufferGeometry()
  geometry.setIndex(this.indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Tidebreak / '+name
  root.add(mesh)
  return geometry
 }
}
