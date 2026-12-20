import * as T from 'three/webgpu'
import {attribute, materialClearcoat, materialRoughness, materialMetalness, reflectVector, texture, mix, vec3} from 'three/tsl'

/** Single repeating bind-space sample. Red is metal flake, green the
 * broken ends of parallel scrapes, blue individual impacts on the primer.
 * Each car owns its map so life cycle follows the panel materials. */
function lacquer(){
 const n=512, pixels=new Uint8Array(n*n*4)
 let seed=6246
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 for(let i=0;i<pixels.length;i+=4){
  pixels[i]=255*random()
  pixels[i+2]=random()>.981?255*random():0
  pixels[i+3]=255
 }
 const mark=(x:number,y:number,b:number)=>{
  const j=((Math.floor(x)&511)+(Math.floor(y)&511)*n)*4+1
  pixels[j]=Math.max(pixels[j],Math.min(255,255*b))
 }
 for(let i=0;i<26;i++){
  const x=random()*n,y=random()*n,angle=.52*(random()-.5)
  for(let j=0;j<13;j++){
   const r=2*random()-1
   const start=x+56*random(),h=y+Math.sign(r)*r*r*29,length=28+random()**2*142
   const strength=.22+.93*random(),tilt=angle+.105*(random()-.5)
   for(let q=0;q<length;q++){
    const level=h+tilt*q+Math.sin(q*.09)*.41+.48*random()
    const density=strength*Math.sin(q*Math.PI/length)**.63*(.56+.95*random())
    mark(start+q,level,density)
    if(j<3)mark(start+q,level+1,.93*density)
    if(!j)mark(start+q,level+2,.74*density)
   }
  }
 }
 const map=new T.DataTexture(pixels,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.generateMipmaps=true
 map.anisotropy=4
 map.needsUpdate=true
 return map
}

export function enamel(material:T.MeshPhysicalNodeMaterial){
 const map=material.map=lacquer()
 const sample=texture(map)
 const surface=attribute('finish','vec3')
 const wear=attribute('abrasion','float')
 const coated=surface.x.greaterThan(.218).and(surface.x.lessThan(.33))
 const exposed=wear.smoothstep(.06,.65)
 const cut=sample.g.mul(1.85).add(sample.b).mul(exposed).mul(wear.add(.39)).clamp()
 const flakes=sample.r.sub(.5).mul(surface.x.sub(.268).abs().lessThan(.0002).select(3.9,1))
 const primer=vec3(.42,.337,.257)
 const steel=vec3(.73,.657,.575)
 // A broad warm road reflection and cooler horizon under the clearcoat.
 // Using the reflected direction keeps it moving across curved bodywork,
 // and uncoated trim or abraded metal receives no extra light.
 const band=reflectVector.y.sub(.155).abs().smoothstep(.024,.13).oneMinus()
 const roll=reflectVector.y.add(.285).abs().smoothstep(0,.24).oneMinus()
 const card=vec3(.105,.115,.132).mul(band).add(vec3(.081,.055,.038).mul(roll))
 const reflection=coated.select(card.mul(materialClearcoat).mul(exposed.oneMinus()),vec3(0))
 const tint=attribute('color','vec3').mul(flakes.mul(.125).add(1)).add(reflection)
 material.vertexColors=false
 material.colorNode=mix(tint,mix(primer,steel,cut),cut)
 material.metalnessNode=surface.y.mul(materialMetalness).div(.35).add(cut.mul(.62)).clamp()
 material.roughnessNode=surface.x.mul(materialRoughness).div(.35).add(flakes.mul(.049)).add(cut.mul(.19)).clamp(.07,1)
 material.clearcoatNode=coated.select(materialClearcoat.mul(exposed.oneMinus()),0)
}

/** Quasi-planar guides with no UV reset at the door or fascia joins. */
export function bindFinish(g:T.BufferGeometry,pivot:number[]){
 const position=g.getAttribute('position')
 const coords=new Float32Array(2*position.count)
 for(let i=0;i<position.count;i++){
  const x=position.getX(i)+pivot[0],y=position.getY(i)+pivot[1],z=position.getZ(i)+pivot[2]
  coords[2*i]=1.31*z+1.18*x-.33*y
  coords[2*i+1]=1.52*y-.11*z+.075*x-.87*Math.max(0,.77-Math.abs(x))*T.MathUtils.smoothstep(y,.8,1.2)
 }
 g.setAttribute('uv',new T.BufferAttribute(coords,2))
 g.setAttribute('abrasion',new T.BufferAttribute(new Float32Array(position.count),1).setUsage(T.DynamicDrawUsage))
}
