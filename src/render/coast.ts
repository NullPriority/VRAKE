import * as T from 'three/webgpu'
import {uniform,texture,positionWorldDirection,vec3,vec2,mix} from 'three/tsl'
import type {Settings} from '../dev/graphics/settings'

/** Seeded periodic noise for the cloud field and tire sprites. Generated once for the renderer. */
export function turbulence(size:number,base=4,falloff=.59){
 const src=new Float32Array(size*size)
 let state=54231,sum=0,weight=1
 for(let n=base;n<=size;n*=2){
  const layer=Float32Array.from({length:n*n},()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  const scale=n/size
  for(let y=0;y<size;y++){
   const row=Math.floor(y*scale),r=y*scale-row,f=r*r*(3-2*r),a=row*n,b=(row+1)%n*n
   for(let x=0;x<size;x++){
    const i=Math.floor(x*scale),j=(i+1)%n,u=x*scale-i,t=u*u*(3-2*u)
    src[y*size+x]+=weight*((layer[a+i]*(1-t)+layer[a+j]*t)*(1-f)+(layer[b+i]*(1-t)+layer[b+j]*t)*f)
   }
  }
  sum+=weight;weight*=falloff
 }
 for(let i=0;i<src.length;i++)src[i]/=sum
 return src
}
export function atmosphere(renderer:T.WebGPURenderer,scene:T.Scene){
 const side=512
 const data=Uint8Array.from(turbulence(side),v=>Math.round(v*255))
 const noise=new T.DataTexture(data,side,side,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipMapLinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true
 const haze=new T.FogExp2(0xece8dd,.00195)
 scene.fog=haze
 const horizon=uniform(new T.Color(0xfdebd9)),zenith=uniform(new T.Color(0x2282b4))
 const wind=uniform(0),coverage=uniform(.48),solar=uniform(new T.Vector3(-.663,.46,.56).normalize())
 const d=positionWorldDirection.normalize()
 const up=d.y.max(.006)
 const plane=d.xz.div(up.add(.066)).mul(vec2(.128,.097)).add(vec2(wind,wind.mul(-.12)))
 const coarse=texture(noise,plane).r
 const detail=texture(noise,plane.mul(3.3).add(.27)).r
 const drift=coarse.mul(.84).add(detail.mul(.16))
 const threshold=coverage.mul(-.32).add(.69)
 const density=drift.smoothstep(threshold,threshold.add(.091)).mul(up.smoothstep(.015,.20))
 const slope=texture(noise,plane.add(solar.xz.mul(.012))).r.sub(coarse)
 const rim=slope.mul(-4).add(.54).sub(drift.sub(.53).mul(2.2)).clamp(.08,1)
 const facing=d.dot(solar).max(0)
 const white=vec3(1.64,1.48,1.27).add(facing.pow(14).mul(vec3(2.5,1.75,.87)))
 const cloud=mix(vec3(.51,.57,.68),white,rim)
 const sky=mix(horizon,zenith,up.smoothstep(-.08,.51).pow(.54))
 const marine=sky.add(facing.pow(5).mul(vec3(.69,.36,.15))).add(facing.pow(68).mul(vec3(1.43,.87,.47)))
 const disc=facing.pow(8200).mul(vec3(19,11,5)).add(facing.pow(650).mul(vec3(3,2,1.3)))
 const background=mix(marine,cloud,density).add(disc.mul(density.oneMinus()))
 scene.backgroundNode=background

 // A single original high-range probe, with a warm road, low skyline and long, broken reflections.
 // The reflected horizon is tied to world axes, so bright bands travel across the clearcoat during a slide.
 const env=new T.Scene()
 env.backgroundNode=mix(vec3(.086,.072,.064),background,d.y.smoothstep(-.12,.09))
 const panels=new T.Group();env.add(panels)
 function strip(angle:number,y:number,w:number,h:number,light:number,tint:T.Color){
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicNodeMaterial({color:tint.clone().multiplyScalar(light),side:T.DoubleSide}))
  panel.position.set(10*Math.sin(angle),y,10*Math.cos(angle))
  panel.lookAt(0,y,0);panels.add(panel)
 }
 for(let i=0;i<36;i++){
  const a=2*Math.PI*i/36
  const size=1.7+1.15*Math.sin(i*34.58)
  if(i%8!==0)strip(a,.09,1.83,size,.39,new T.Color(0x668197))
  if(i%7<5)strip(a,size*.53+.26,1.78,.33,2.42,new T.Color(0xfdf1dd))
 }
 strip(-1.6,4.3,15,1.6,4.1,new T.Color(0xfff1d8))
 strip(.7,3.8,11,.82,5.5,new T.Color(0xb8e0ff))
 strip(2.43,6.8,6.1,1.72,5.8,new T.Color(0xffdbbb))
 const generator=new T.PMREMGenerator(renderer)
 const probe=generator.fromScene(env,.01,.1,45,{size:256})
 scene.environment=probe.texture
 generator.dispose()
 panels.traverse(o=>{if(o instanceof T.Mesh){o.material.dispose();o.geometry.dispose()}})
 return {
  apply(s:Settings,direction:T.Vector3){
   solar.value.copy(direction).normalize()
   coverage.value=s.clouds
   horizon.value.set(0xc3e3eb).lerp(new T.Color(0xffb675),s.sky)
   zenith.value.set(0x147bae).lerp(new T.Color(0x616493),s.sky)
   haze.color.set(0x92bbd0).lerp(new T.Color(0xffbf84),s.sky*.75)
   haze.density=s.haze*.00156
  },
  update(seconds:number){wind.value=seconds*.00083}
 }
}
