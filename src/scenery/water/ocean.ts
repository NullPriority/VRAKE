import * as T from 'three/webgpu'
import {cameraPosition,color,float,mix,positionLocal,positionWorld,texture,vec2,vec3} from 'three/tsl'
import {sunDirection,atmosphereTime as clock} from '../../render/daylight'
import {octave,random} from '../../surfaces/aggregate'
import {coastline} from './contact'

const n=512
let source:Uint8Array|undefined
/** Two derivative channels, breaking height and fine entrained bubbles. */
function swell(){
 const r=random(3613),waves=new Float32Array(n*n),fine=new Float32Array(n*n)
 for(const [x,z,g] of [[8,4,.53],[16,16,.36],[32,64,.23],[64,128,.13],[256,256,.071]])octave(waves,n,x,z,g,r)
 for(const i of [16,32,64,128,256])octave(fine,n,i,i,.47-(i/256)*.23,r)
 const out=new Uint8ClampedArray(n*n*4)
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const id=z*n+x,k=id*4
  const a=waves[id],b=fine[id]
  const dx=waves[z*n+((x+1)&511)]-waves[z*n+((x-1)&511)]
  const dz=waves[((z+1)&511)*n+x]-waves[((z-1)&511)*n+x]
  out[k]=128+dx*693;out[k+1]=128+dz*554
  out[k+2]=128+a*127;out[k+3]=128+b*117
 }
 return new Uint8Array(out.buffer)
}
export function windMap(){
 const m=new T.DataTexture(source??=swell(),n,n)
 m.name='Tidebreak / crossing swells'
 m.wrapS=m.wrapT=T.RepeatWrapping
 m.generateMipmaps=true;m.minFilter=T.LinearMipmapLinearFilter;m.magFilter=T.LinearFilter
 m.anisotropy=4;m.needsUpdate=true
 return m
}

/** Shared geometric tide. Derivatives from two more scales add short capillary waves. */
export function waterPosition(lift=0){
 const xz=positionLocal.xz
 const h=xz.dot(vec2(.127,.106)).sub(clock.mul(.879)).sin().mul(.151)
   .add(xz.dot(vec2(.039,-.206)).add(clock.mul(1.233)).sin().mul(.083))
   .add(lift)
 return positionLocal.add(vec3(0,h,0))
}

export function ocean(shelf:ReturnType<typeof coastline>,wind:T.DataTexture,stage=false){
 const {ox,oz,size,map}=shelf
 const mat=new T.MeshBasicNodeMaterial({name:'Tidebreak / silver tide',map:wind,alphaMap:map})
 mat.opacityNode=float(1)
 mat.positionNode=waterPosition()
 const p=positionWorld.xz
 const coastUV=p.sub(vec2(ox,oz)).div(size).add(.5)
 const coast=texture(map,coastUV).r
 const waves=texture(wind,p.mul(.0093).add(vec2(clock.mul(.0049),clock.mul(-.012))))
 const chop=texture(wind,p.yx.mul(vec2(.031,.013)).add(vec2(clock.mul(-.017),clock.mul(.011))))
 const swell=texture(wind,p.mul(.0027).add(vec2(clock.mul(-.003),0)))
 const toEye=cameraPosition.sub(positionWorld)
 const view=toEye.normalize()
 const dist=toEye.length()
 const amplitude=dist.smoothstep(150,790).mul(-.62).add(1)
 const nxz=waves.rg.sub(.5).mul(.217).add(chop.gr.sub(.5).mul(.138)).add(swell.rg.sub(.5).mul(.143)).mul(amplitude)
 const normal=vec3(nxz.x,1,nxz.y).normalize()
 // Shallow sandbanks and deeper harbor channels. Reflect the sky toward grazing views.
 const depth=coast.mul(.84).add(swell.b.mul(.39)).add(waves.b.mul(.15)).sub(.13).clamp(0,1)
 const clear=mix(color(0x0a385c),color(0x087898),depth.smoothstep(0,.59))
 const shelfColor=mix(clear,color(0x3dc0ba),depth.smoothstep(.48,.98))
 const water=shelfColor.mul(waves.b.mul(.34).add(chop.b.mul(.24)).add(.74))
 const facing=normal.dot(view).clamp(0,1)
 const fresnel=facing.oneMinus().pow(4.55).mul(.77).add(.045)
 const reflection=mix(color(0x357c9c),color(0xadd1de),facing.oneMinus().pow(4))
 const sunward=sunDirection.dot(view.negate()).max(0)
 const glancing=reflection.add(vec3(.91,.55,.278).mul(sunward.pow(6)))
 const reflected=mix(water,glancing,fresnel)
 // Dual-lobe sunlight on the moving water normal. Broaden distant glints as mip
 // filtering suppresses small wavelets, preserving a continuous streak at speed.
 const alignment=normal.dot(view.add(sunDirection).normalize()).clamp(0,1)
 const spark=alignment.pow(1120).mul(14).add(alignment.pow(152).mul(.95)).add(alignment.pow(36).mul(.106))
 const lit=reflected.add(vec3(1,.78,.47).mul(spark))
 // Wave crests and rolling foam are driven by the exact waterline field.
 const s=coast.mul(42).add(clock.mul(-2.11)).add(chop.b.mul(3)).sin()
 const foamGrain=chop.a.mul(.54).add(waves.a.mul(.36)).add(s.mul(.11))
 const shore=coast.add(foamGrain.mul(.2)).smoothstep(.96,1.103)
 const breakers=coast.smoothstep(.63,.955).mul(foamGrain.smoothstep(.65,.84))
 const crest=waves.b.add(chop.a.mul(.42)).smoothstep(1.167,1.29)
 const foam=shore.add(breakers).add(crest.mul(.52)).clamp(0,.95)
 mat.colorNode=mix(lit,vec3(.794,1.04,1.03).mul(chop.a.mul(.47).add(.7)),foam)
 // Dense near the racing district, coarser toward the horizon. The elevation is
 // entirely optical, and wave height is independent of the depth buffer.
 const count=stage?64:192
 const geo=new T.PlaneGeometry(2,2,count,stage?24:count).rotateX(-Math.PI/2)
 const vertices=geo.getAttribute('position')
 const spread=(n:number)=>n*680+n**7*1080
 for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),z=vertices.getZ(i)
  vertices.setXYZ(i,stage?x*900:ox+spread(x),.002+(stage?z*13:0),stage?z*168:oz+spread(z))
 }
 if(stage){
  const index=geo.index!,keep:number[]=[]
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(Math.min(Math.abs(vertices.getX(a)),Math.abs(vertices.getX(b)),Math.abs(vertices.getX(c)))>=80)keep.push(a,b,c)
  }
  geo.setIndex(keep)
 }
 geo.computeBoundingSphere()
 const sea=new T.Mesh(geo,mat)
 sea.name='Tidebreak / windward sea'
 sea.renderOrder=9
 return sea
}
