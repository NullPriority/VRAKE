type Group='Lighting'|'Materials'|'Atmosphere'|'Post'|'Camera'|'Quality'
function dial(group:Group,label:string,start:number,min:number,max:number,step:number,help:string,resource=false){
 return {group,label,start,min,max,step,help,update:resource?'resource':'uniform',ranked:false}
}
export const groups:Group[]=['Lighting','Materials','Atmosphere','Post','Camera','Quality']
export const controls={
 exposure:dial('Lighting','Exposure EV',0,-1,1.5,.05,'Light stops, applied once before output'),
 azimuth:dial('Lighting','Sun bearing °',151,-180,180,1,'Horizontal direction from the south'),
 elevation:dial('Lighting','Elevation °',15,8,80,1,'Height of sun over horizon'),
 key:dial('Lighting','Sun ×',1,.2,2,.05,'Direct key strength'),
 fill:dial('Lighting','Environment ×',1,.25,2,.05,'Reflection and ambient fill'),
 warmth:dial('Lighting','Sun warmth',.56,-1,1,.02,'Cool blue through warm afternoon'),
 roughness:dial('Materials','Paint roughness',.32,.18,.65,.01,'Adjust highlight width on painted panels'),
 metal:dial('Materials','Body metal ×',1,.5,1.6,.05,'Response of body panels to reflections'),
 coat:dial('Materials','Clearcoat',.6,.02,1,.02,'Weight of the upper reflection layer'),
 glass:dial('Materials','Glass tint',.68,.52,.85,.01,'Tint on the car windows'),
 lamps:dial('Materials','Lamps ×',1,.45,2.5,.05,'Intensity of emissive lenses'),
 haze:dial('Atmosphere','Haze ×',1,.3,2,.05,'Marine fog at 0.00146 per metre, varying with elevation'),
 clouds:dial('Atmosphere','Cloud cover',.53,0,1,.01,'Density of cumulus and cirrus layers'),
 dust:dial('Atmosphere','Tire dust ×',1,0,1.5,.05,'Visual dust and smoke from loaded tires'),
 sky:dial('Atmosphere','Sky warmth',.39,0,1,.01,'Sky and haze tint'),
 bloom:dial('Post','Bloom strength',.16,0,.6,.01,'Controls bright surfaces and the sun halo. Zero leaves the bloom pass running'),
 threshold:dial('Post','Threshold',1.55,.5,3,.05,'Minimum radiance for bloom'),
 radius:dial('Post','Bloom radius',.26,0,1,.02,'Blend toward wider highlights'),
 saturation:dial('Post','Saturation',1.04,.6,1.45,.02,'Chroma relative to neutral'),
 contrast:dial('Post','Contrast',1.04,.8,1.25,.01,'Midtone contrast'),
 vignette:dial('Post','Vignette',.26,0,.8,.02,'Darken edges only'),
 rush:dial('Post','Speed blur',.74,0,1,.02,'Peripheral streaking based on road speed'),
 occlusion:dial('Post','Contact shade',.48,0,1,.02,'Screen-space occlusion on WebGPU'),
 fov:dial('Camera','Vertical FOV °',60,55,80,1,'Base angle of the chase camera'),
 distance:dial('Camera','Distance m',5.9,5,9,.1,'Behind the sedan while driving'),
 height:dial('Camera','Height m',2.12,1.6,4.5,.05,'Relative to the car datum while driving'),
 horizon:dial('Camera','Stabilization',.86,.65,1,.05,'Reduce bank through turns and jumps'),
 shake:dial('Camera','Motion ×',.6,0,1,.05,'Zero removes shake, speed zoom and speed blur'),
 scale:dial('Quality','Render scale',1,.67,1,.01,'Fraction of display resolution',true),
 dpr:dial('Quality','Pixel ratio cap',1.5,1,2,.25,'Upper bound for high DPI',true),
 effects:dial('Quality','Bloom scale',.5,.25,1,.25,'Resolution of glow buffers',true),
 shadows:dial('Quality','Shadow tier',2,1,3,1,'Higher tiers increase shadow resolution. High allows up to 4K.',true),
 particles:dial('Quality','Impact sparks',64,0,128,8,'Visible particles per burst on WebGPU'),
}
export type Key=keyof typeof controls
export type Settings=Record<Key,number>
export const ids=Object.keys(controls) as Key[]
export const daylight=Object.freeze(Object.fromEntries(ids.map(k=>[k,controls[k].start])) as Settings)
export const builtins:Record<string,Settings>=Object.freeze({
 'Tidebreak Daylight':daylight,
 'Performance':Object.freeze({...daylight,dpr:1,scale:.8,effects:.25,particles:24,shadows:1}),
 'High':Object.freeze({...daylight,dpr:2,effects:1,particles:128,shadows:3}),
 'Apricot Hour':Object.freeze({...daylight,elevation:12,azimuth:169,sky:.82,warmth:.98,haze:1.14,exposure:-.1,saturation:1.14,bloom:.21}),
 'Clear Noon':Object.freeze({...daylight,elevation:57,azimuth:-47,sky:.09,warmth:.06,haze:.83,clouds:.28,exposure:-.15,bloom:.09})
})
const version={schemaVersion:2,profileVersion:1,renderProfileVersion:'tidebreak-2',three:'0.187.0'}
const newKeys=new Set<Key>(['occlusion','rush','clouds','dust'])
export const serialize=(s:Settings,profileId:string)=>({
 ...version,profileId,groups:Object.fromEntries(groups.map(g=>[g,Object.fromEntries(ids.filter(k=>controls[k].group===g).map(k=>[k,s[k]]))]))
})
function exact(o:unknown,keys:string[]):asserts o is Record<string,unknown>{
 if(!o||typeof o!=='object'||Array.isArray(o)||keys.length!==Object.keys(o).length||keys.some(k=>!Object.hasOwn(o,k)))throw Error('Unexpected preset fields')
}
export function parse(content:string){
 if(new TextEncoder().encode(content).byteLength>65536)throw Error('Preset exceeds 64 KiB')
 const doc:unknown=JSON.parse(content)
 exact(doc,[...Object.keys(version),'profileId','groups'])
 const old=doc.schemaVersion===1&&doc.renderProfileVersion==='tidebreak-1'
 if(Object.entries(version).some(([k,v])=>!(old&&(k==='schemaVersion'||k==='renderProfileVersion'))&&doc[k]!==v))throw Error('Unsupported preset version')
 if(typeof doc.profileId!=='string'||!/^[- \w]{1,38}$/.test(doc.profileId))throw Error('Invalid preset name')
 const settings={...daylight},changed:Key[]=[]
 const parts=doc.groups
 exact(parts,groups)
 for(const group of groups){
  const section=parts[group], keys=ids.filter(id=>controls[id].group===group&&!(old&&newKeys.has(id)))
  exact(section,keys)
  for(const id of keys){
   const v=section[id],{min,max}=controls[id]
   if(typeof v!=='number'||!Number.isFinite(v))throw Error('Invalid number')
   settings[id]=Math.min(max,Math.max(min,v))
   if(id==='particles'||id==='shadows')settings[id]=Math.round(settings[id])
   if(settings[id]!==v)changed.push(id)
  }
 }
 return {settings,name:doc.profileId,changed}
}
