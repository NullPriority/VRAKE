import * as T from 'three/webgpu'
import {city} from '../../../surfaces'
import {generator} from '../kit'

/** A small, repeatable cut-stone and expanded-steel surface library. Each
 * texture is sampled in metres, independent of the length of its connector. */
function texture(material:'block'|'plate',seed:number){
 const size=384, r=generator(seed)
 const data=new Uint8Array(size*size*4)
 const blocks=material==='block'
 const rock=Array.from({length:32},()=>r()*.16+.79)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const row=Math.floor(j/48), q=(i+row%2*48)%size
  const x=q%96, y=j%48
  const groove=Math.min(x,96-x,y,48-y)
  const seam=groove<2.5+r()
  const cast=rock[row*4+Math.floor(q/96)]
  const fiber=.036*(r()-.5)+.031*Math.cos(q*.044+j*.021)
  const tread=Math.min((i+j)%32,(i+size-j)%32)
  const value=blocks?(seam?.35:cast+(x<5||y<6?.091:0)+fiber):
   (i<=2||j<=2?.25:tread<3?.76:tread<5?.23:.48)+fiber
  const tint=blocks?[165,144,123]:[171,177,175]
  const k=(j*size+i)*4
  data[k]=tint[0]*value;data[k+1]=tint[1]*value;data[k+2]=tint[2]*value;data[k+3]=255
 }
 const map=new T.DataTexture(data,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.colorSpace=T.SRGBColorSpace
 map.name=blocks?'Canal · ochre setts':'Machine deck · pressed treads'
 map.repeat.setScalar(blocks?.595:.823)
 const metal=new T.MeshStandardNodeMaterial({map,vertexColors:true,side:T.DoubleSide,
   roughness:blocks?.792:.51,metalness:blocks?.021:.36,bumpMap:map,bumpScale:blocks?.039:.023})
 return metal
}

export function surfaces(){
 const asphalt=city()
 return {
  asphalt,
  setts:texture('block',117),
  plate:texture('plate',405),
  concrete:new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}),
  paint:new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.64,side:T.DoubleSide}),
  fixtures:new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.59,metalness:.16})
 }
}
export type Streetscape=ReturnType<typeof surfaces>
