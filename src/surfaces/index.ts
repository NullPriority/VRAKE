import * as T from 'three/webgpu'
import {color,mix,normalMap,texture,uv,vec2} from 'three/tsl'
import {aggregate,type Surface,type MapData,type Patch} from './aggregate'
import {width,span,wear} from './wear'
import {sandstone} from './stone'

const maps=new Map<Surface,Patch>()
let trackWear:MapData|undefined
function map(source:MapData,label:string,srgb=false){
 const t=new T.DataTexture(source.rgba,source.w,source.h)
 t.name=label
 if(srgb)t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true
 t.magFilter=T.LinearFilter
 t.minFilter=T.LinearMipmapLinearFilter
 t.anisotropy=8
 t.needsUpdate=true
 return t
}

/** Metric ribbon UVs, across the road in X and station along the road in Y.
 * The parent world disposes material.map, normalMap and roughnessMap. CPU
 * recipes are cached across restarts. No material alters a physical surface. */
function palette(yard:boolean,hillside=false){
 const atlas=map(trackWear??=wear(),'Tidebreak • old rubber, dust, patch and sealant')
 const bake=(kind:Surface)=>{
  if(!maps.has(kind))maps.set(kind,aggregate(kind))
  const patch=maps.get(kind)!
  const tint=map(patch.color,kind+' • colour + roughness',true)
  const relief=map(patch.normal,kind+' • tangent relief')
  return {size:patch.size,tint,relief}
 }
 let shoulderPatch:ReturnType<typeof bake>|undefined
 const gravel=()=>shoulderPatch??=bake('gravel')
 const material=(kind:Surface)=>{
  const {size,tint,relief}=kind==='gravel'?gravel():bake(kind)
  const m=new T.MeshStandardNodeMaterial({
   vertexColors:true,map:tint,normalMap:relief,roughnessMap:atlas,side:T.DoubleSide
  })
  m.name='Tidebreak • '+kind
  // Independent scales keep chips and underlying colour shifts from repeating together.
  const t=uv().y,across=uv().x
  const run=across.abs()
  // A bounded, slowly wandering grain field breaks up straight seams without UV jumps.
  const shifted=vec2(
   across.add(t.mul(.364).add(across.mul(.29)).sin().mul(.36)),
   t.add(across.mul(.557).add(t.mul(.14)).sin().mul(.51))
  )
  const smallUV=shifted.div(size)
  const base=texture(tint,smallUV)
  const macro=texture(atlas,uv().mul(vec2(.0573,.0082)).add(.211))
  const mineral=texture(relief,smallUV)
  const tone=macro.g.mul(.73).add(.635)
  const curve=t.mul(.034).sin().mul(.59).add(t.mul(.097).sin().mul(.22))
  const line=texture(atlas,vec2(across.add(curve).div(width).add(.5),t.div(span)))
  const tire=line.r.mul(1.04).clamp(0,.96)
  const ripples=line.g.mul(.54).add(.728)
  if(kind==='paint'){
   const abrasion=base.r.smoothstep(.15,.55).oneMinus()
   m.colorNode=base.rgb.mul(macro.g.mul(.18).add(.88)).mul(tire.mul(.52).oneMinus())
   m.roughnessNode=base.a
   m.normalNode=normalMap(mineral.rgb,vec2(.64))
   m.opacityNode=abrasion.oneMinus()
   m.alphaTest=.35
   return m
  }
  const loose=kind==='gravel'||(yard&&kind==='asphalt')?base:texture(gravel().tint,shifted.div(gravel().size))
  const churn=line.a.mul(.51).add(.75)
  const chips=loose.rgb.mul(tone).mul(ripples).mul(churn)
  // Irregular shoulders. The same fragments and metric coordinates straddle
  // the 5.4 m pavement edge and continue under the first blades of grass.
  const margin=run.add(line.a.sub(.5).mul(.92)).add(macro.g.sub(.5).mul(.54))
   .add(loose.r.sub(.24).mul(.54))
  if(kind==='grass'){
   const soil=macro.a.mul(.71).add(macro.g.mul(.54)).smoothstep(.53,.87)
   const turf=mix(base.rgb.mul(tone),color(0x96693f).mul(tone),soil.mul(.66))
   m.colorNode=hillside?mix(turf.mul(color(0x9bbb71)),turf.mul(color(0xffe799)),macro.g.smoothstep(.27,.73)):mix(chips,turf,margin.smoothstep(7.07,7.94))
   m.roughnessNode=base.a
   m.normalNode=normalMap(mineral.rgb,vec2(.88))
   return m
  }
  const edge=across.abs().add(macro.a.sub(.5).mul(.73)).smoothstep(3.89,5.67)
  const layer=base.rgb.mul(tone).mul(ripples)
  const shoulder=margin.smoothstep(4.98,5.48).max(run.smoothstep(5.25,5.48).mul(.81))
  if(kind==='asphalt'){
   const sand=edge.mul(macro.g.mul(.61).add(.08)).mul(line.a)
   const rubber=tire.mul(.82).add(line.b.mul(.71)).clamp(0,.87)
   const road=mix(layer,color(0x11101a),rubber)
   const grit=mix(road,color(0xb09370).mul(line.a.add(.58)),sand)
   m.colorNode=yard?road:mix(grit,chips,shoulder)
   const damp=macro.g.mul(.28).add(macro.a.mul(.55)).add(line.g.mul(.17)).smoothstep(.47,.68)
   m.roughnessNode=base.a.sub(tire.mul(.34)).sub(line.b.mul(.32)).sub(damp.mul(.29)).clamp(.265,.95)
   m.normalNode=normalMap(mineral.rgb,vec2(tire.mul(.36).oneMinus()))
  }else{
   const grit=kind==='gravel'
   const rut=tire.mul(grit?.78:.82)
   const soil=mix(layer.mul(churn),color(grit?0x543729:0x402317),rut)
   m.colorNode=grit?soil:mix(soil,chips,shoulder.mul(run.smoothstep(5.5,6.2).oneMinus()))
   m.roughnessNode=base.a.sub(tire.mul(.21)).clamp(.48,1)
   m.normalNode=normalMap(mineral.rgb,vec2(tire.mul(.37).oneMinus()))
  }
  return m
 }
 return material
}

export function ground({yard=false,hillside=false}:{yard?:boolean,hillside?:boolean}={}):Record<Surface,T.MeshStandardNodeMaterial>{
 const material=palette(yard,hillside)
 return {asphalt:material('asphalt'),gravel:material('gravel'),dirt:material('dirt'),grass:material('grass'),paint:material('paint')}
}

/** A continuous paved plaza, with no fixed-width dirt shoulder. */
export function city(){return palette(true)('asphalt')}

let rock:Patch|undefined
export function stone():T.MeshStandardNodeMaterial{
 const p=rock??=sandstone()
 const tint=map(p.color,'Escarpment • sandstone and oxidized seams',true)
 const relief=map(p.normal,'Escarpment • worn face')
 const m=new T.MeshStandardNodeMaterial({vertexColors:true,map:tint,normalMap:relief,side:T.DoubleSide})
 m.name='Tidebreak • coastal sandstone'
 const coarse=uv().div(p.size)
 const base=texture(tint,coarse)
 const grit=texture(tint,coarse.mul(vec2(3.13,2.72)).add(.372))
 m.colorNode=base.rgb.mul(grit.rgb.mul(.52).add(.765)).mul(1.43)
 m.roughnessNode=base.a
 m.normalNode=normalMap(texture(relief,coarse).rgb,vec2(.78))
 return m
}
