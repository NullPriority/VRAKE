import * as T from 'three/webgpu'
import {uniform,texture,positionWorldDirection,positionWorld,cameraPosition,vec3,vec2,mix,fog,densityFogFactor} from 'three/tsl'
import {sunDirection as solar,atmosphereTime} from './daylight'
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
 const horizon=uniform(new T.Color(0xffdec0)),zenith=uniform(new T.Color(0x1876a4))
 const marine=uniform(new T.Color(0x97bad0)),density=uniform(.00146)
 const coverage=uniform(.53),warmth=uniform(.54)
 const d=positionWorldDirection.normalize()
 const up=d.y.max(.006)
 const wind=atmosphereTime.mul(.00135)
 // Project separate cloud decks at unequal apparent speeds. Tangential advection
 // shears the upper layer, while drift in the base field gives it a slower roll.
 const plane=d.xz.div(up.add(.11)).mul(vec2(.115,.089)).add(vec2(wind,wind.mul(-.28)))
 const upper=d.xz.div(up.add(.035)).mul(vec2(.072,.15)).add(vec2(wind.mul(.34),.325))
 const coarse=texture(noise,plane).r
 const detail=texture(noise,plane.mul(3.38).add(vec2(.21,wind.mul(.89)))).r
 const veil=texture(noise,upper).r.mul(.77).add(texture(noise,upper.mul(vec2(2.34,5.1))).r.mul(.23))
 const cirrus=veil.smoothstep(.50,.695).mul(coverage).mul(up.smoothstep(.045,.26))
 const depth=coarse.mul(.76).add(detail.mul(.24))
 const facing=d.dot(solar).max(0)
 const sunward=facing.pow(10)
 const gap=facing.smoothstep(.9,.998).mul(.12)
 const threshold=coverage.mul(-.28).add(.665).add(gap)
 const cover=depth.smoothstep(threshold,threshold.add(.068)).mul(up.smoothstep(.052,.18))
 // Two sunward samples estimate self-shading and produce a bright feathered rim.
 const key=texture(noise,plane.add(solar.xz.mul(.016))).r
 const shadow=texture(noise,plane.add(solar.xz.mul(.061))).r
 const volume=key.mul(.58).add(shadow.mul(.42))
 const phase=coarse.sub(volume).mul(4.8).add(.5).sub(depth.sub(.525).mul(1.76)).clamp(.08,1)
 const edge=depth.smoothstep(threshold.add(.025),threshold.add(.14)).oneMinus()
 const scattered=vec3(1.86,1.22,.6).mul(sunward.mul(.96).add(.17)).mul(edge)
 const high=mix(vec3(1.35,1.52,1.62),vec3(1.93,1.19,.62),warmth).add(sunward.mul(vec3(1.97,1.32,.68)))
 const low=mix(vec3(.251,.326,.449),vec3(.77,.47,.313),sunward)
 const cloud=mix(low,high,phase).add(scattered)
 const rayleigh=mix(horizon,zenith,up.smoothstep(-.08,.64).pow(.43))
 const sky=mix(rayleigh,vec3(.97,.88,.8),cirrus.mul(.75))
 const glow=sky.add(sunward.mul(vec3(.89,.405,.128))).add(facing.pow(98).mul(vec3(1.41,.65,.24)))
 const disc=facing.smoothstep(.99972,.99996).mul(vec3(34,22,12)).add(facing.pow(1490).mul(vec3(3.7,1.9,.62)))
 const background=mix(glow,cloud,cover).add(disc.mul(cover.oneMinus()))
 scene.backgroundNode=background

 // Aerial perspective varies with view angle and height. Preserve cool mountain layers
 // away from the sun and allow amber sea mist in backlight. No near-field contrast loss.
 const view=positionWorld.sub(cameraPosition).normalize()
 const looking=view.dot(solar).max(0)
 const glint=looking.pow(7.4)
 const coastLight=mix(marine,vec3(1.32,.76,.37),glint.mul(.83))
 const thinAir=positionWorld.y.smoothstep(45,195)
 const fogDensity=thinAir.mul(-.18).add(1.08).mul(density)
 scene.fogNode=fog(coastLight,densityFogFactor(fogDensity))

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
 strip(2.64,3.8,5.9,.75,7.2,new T.Color(0xffdbbb))
 strip(-.37,2.35,7.5,.44,3.4,new T.Color(0xffead6))
 strip(-2.74,4.6,12,.36,2.85,new T.Color(0xdceaff))
 const generator=new T.PMREMGenerator(renderer)
 const probe=generator.fromScene(env,.01,.1,45,{size:256})
 scene.environment=probe.texture
 generator.dispose()
 panels.traverse(o=>{if(o instanceof T.Mesh){o.material.dispose();o.geometry.dispose()}})
 return {
  apply(s:Settings,direction:T.Vector3){
   solar.value.copy(direction).normalize()
   coverage.value=s.clouds
   warmth.value=.34+s.warmth*.46
   horizon.value.set(0xc9e5f5).lerp(new T.Color(0xffba74),s.sky)
   zenith.value.set(0x066e9d).lerp(new T.Color(0x685989),s.sky*.68)
   marine.value.set(0x84b5cf).lerp(new T.Color(0xffb58c),s.sky*.36)
   density.value=s.haze*.00146
   // Keep the horizon probe aligned to the edited sun bearing.
   scene.environmentRotation.y=(151-s.azimuth)*Math.PI/180
  },
  update(dt:number){atmosphereTime.value+=Math.min(dt,.08)}
 }
}
