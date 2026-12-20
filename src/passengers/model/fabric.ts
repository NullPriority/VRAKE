import * as T from 'three/webgpu'
import {attribute,texture,mix,vec3} from 'three/tsl'

/** Generative twill, contrasting thread, small flecks of dust and handwear.
 * Sampled from bind space so the surface pattern travels with the cloth. */
function twill(){
 const n=256,rgba=new Uint8Array(n*n*4)
 let seed=61273
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=4*(x+y*n)
  const w=(x+y)%4===0?18:0
  const v=214+(noise()-.5)*64-w+8*Math.sin(x*6.283185/32)
  const stitch=(x%4+(y%4)*2)%5
  const fleck=noise()<.015?69:0
  rgba[k]=Math.max(58,Math.min(255,v+stitch*4-fleck))
  rgba[k+1]=rgba[k+2]=rgba[k]
  rgba[k+3]=255
 }
 const map=new T.DataTexture(rgba,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4
 map.needsUpdate=true
 return map
}
export function fabric(){
 const material=new T.MeshPhysicalNodeMaterial({vertexColors:true,side:T.DoubleSide,clearcoat:.21,clearcoatRoughness:.18})
 const surface=attribute('finish','vec3')
 const map=material.map=twill()
 const weave=texture(map).r.mul(1.188)
 const cloth=surface.x.smoothstep(.59,.71)
 material.colorNode=vec3(mix(1,weave,cloth))
 material.roughnessNode=surface.x
 material.metalnessNode=surface.y
 material.clearcoatNode=surface.z
 material.name='Lowerworks · tailored uniforms'
 return material
}
