/** A build is personal. Only normalized tune steps enter the solver. */
export interface Tune {height:number;roll:number;tires:number}
export interface Paint {main:string;hood:string;accent:string;stripe:string;trim:string;rim:string}
export interface Build {
 bumper:number;hood:number;arches:number;spoiler:number;wheels:number;finish:number;livery:number
 paint:Paint;tune:Tune
}
export const options={
 bumper:['Factory','Club sport','Gravel guard','Time attack'],
 hood:['Factory','Shaker','Cowl induction','Twin snorkel','Heat extractor'],
 arches:['Factory','Street flare','Bolt-on','Gravel armor'],
 spoiler:['Factory','Ducktail','Bridge','Swan neck','Endurance','Twin fin'],
 wheels:['Factory','Six star','Mesh','Turbo fan','Rally disc'],
 finish:['Gloss','Satin','Metal flake','Polished'],
 livery:['Factory','Clean','Le Mans','Slalom','Comet']
} as const
export const stock:Build=Object.freeze({
 bumper:0,hood:0,arches:0,spoiler:0,wheels:0,finish:0,livery:0,
 paint:Object.freeze({main:'#294d60',hood:'#ffdfb4',accent:'#ffdfb4',stripe:'#ff670b',trim:'#434047',rim:'#92897e'}),
 tune:Object.freeze({height:0,roll:0,tires:0})
})
const step=(x:unknown)=>x===1||x===-1?x:0
export function normalizeTune(value:unknown):Tune{
 const t=value as Partial<Tune>|undefined
 return {height:step(t?.height),roll:step(t?.roll),tires:step(t?.tires)}
}
export function isStockTune(tune?:Tune){
 const {height,roll,tires}=normalizeTune(tune)
 return height===0&&roll===0&&tires===0
}
export function normalizeBuild(value:unknown):Build{
 const v=value as Partial<Build>|undefined
 const build={...stock,paint:{...stock.paint},tune:normalizeTune(v?.tune)}
 for(const k of Object.keys(options) as (keyof typeof options)[]){
  const i=v?.[k]
  if(typeof i==='number'&&Number.isInteger(i)&&i>=0&&i<options[k].length)build[k]=i
 }
 for(const k of Object.keys(stock.paint) as (keyof Paint)[]){
  const s=v?.paint?.[k]
  if(typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s))build.paint[k]=s.toLowerCase()
 }
 return build
}
const key='vrake.strake.build.1'
let memory=stock
export function loadBuild():Build{
 try{return normalizeBuild(JSON.parse(localStorage.getItem(key)??'null')??memory)}
 catch{return normalizeBuild(memory)}
}
export function saveBuild(b:Build){
 memory=normalizeBuild(b)
 try{localStorage.setItem(key,JSON.stringify(memory));return true}catch{return false}
}
