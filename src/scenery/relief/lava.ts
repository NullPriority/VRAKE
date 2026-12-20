import * as T from 'three/webgpu'
import {texture,positionWorld,normalLocal,mix,vec2,vec3,bumpMap,float} from 'three/tsl'
import {clamp,fade,noise} from './field'

/** Tileable noise; the four channels hold coarse stone, bedded ash,
 * small fractures and a short-wavelength surface-height sample. */
const n=384
let stored:Uint8Array<ArrayBuffer>|undefined
function deposit(){
 const data=new Uint8Array(n*n*4)
 const field=(u:number,v:number,f:number,g=f)=>{
  u=(u-Math.floor(u))*f
  v=(v-Math.floor(v))*g
  const x=Math.floor(u),y=Math.floor(v)
  const a=fade(u-x),b=fade(v-y)
  const x1=(x+1)%f,y1=(y+1)%g
  const r=noise(x,y)*(1-a)+noise(x1,y)*a
  const s=noise(x,y1)*(1-a)+noise(x1,y1)*a
  return r*(1-b)+s*b
 }
 for(let j=0,p=0;j<n;j++)for(let i=0;i<n;i++,p+=4){
  const u=i/n,v=j/n
  const coarse=field(u,v,5),fault=field(u,v,14,5)
  const warp=field(u,v,9,18)+field(u,v,28,34)*.47
  const a=u+.023*coarse+.011*warp,b=v+.041*fault+.012*warp
  const stone=field(a,b,16,9),scree=field(a,b,73,58),grain=field(u,v,141)
  const strata=field(a,b,6,43)*.67+field(a,b,18,95)*.34
  const split=Math.abs(field(a,b,27,7)+.17*field(a,b,50,18))
  const crack=clamp(1-18*split)*(.41+.29*warp)+clamp((strata-.38)*3)*.48
  data[p]=255*clamp(.49+.33*coarse+.18*stone+.21*warp)
  data[p+1]=255*clamp(.51+.45*strata+.19*scree+.18*grain)
  data[p+2]=255*clamp(crack*.84+.14*grain)
  data[p+3]=255*clamp(.53+.26*stone+.14*strata+.17*scree+.17*grain-.18*crack)
 }
 return data
}

export function rock(){
 const map=new T.DataTexture(stored??=deposit(),n,n,T.RGBAFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=2;map.needsUpdate=true
 const m=new T.MeshStandardNodeMaterial({vertexColors:true,map,roughness:.91})
 // Projection across all three axes keeps vertical shear zones coherent
 // when a cliff turns from a shallow grass shelf to a steep rock face.
 const p=positionWorld
 const strata=p.y.add(p.x.mul(.137)).add(p.z.mul(.066))
 const xz=texture(map,p.xz.mul(.0267))
 const sideX=texture(map,vec2(p.z,strata).mul(.0173))
 const sideZ=texture(map,vec2(p.x,strata).mul(.0173))
 const weights=normalLocal.abs().pow(3.1)
 const sum=weights.x.add(weights.y).add(weights.z).max(.001)
 const surface=sideX.mul(weights.x).add(sideZ.mul(weights.z)).add(xz.mul(weights.y)).div(sum)
 const incline=normalLocal.y.abs().smoothstep(.53,.94)
 const mineral=surface.x.sub(.5).mul(vec3(.64,.42,.17)).add(surface.y.sub(.5).mul(.8)).add(1)
 const fissure=surface.z.mul(float(.68).sub(incline.mul(.42))).oneMinus()
 const crag=mineral.mul(fissure)
 const scree=texture(map,p.xz.mul(.115)).g
 const turf=surface.x.mul(.67).add(.58).add(scree.mul(.33))
 m.colorNode=mix(crag,vec3(turf).mul(vec3(.91,1.03,.88)),incline)
 m.normalNode=bumpMap(surface.a,float(.95))
 m.name='Tidebreak / folded lava and ash'
 return m
}
