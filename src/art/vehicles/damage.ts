import {crown,skin,skinZ} from './body'
import {envelope} from './fascia/shell'
import {type Finish, type P, type Part,lerp,samples,tau} from './forge'
import {side,end} from './spec'

/** Retained brake, sheared lug stubs, split knuckle and a torn sensor lead.
 * These details share the carrier transform, never the detached rotor. */
export function tornMount(part:Part,i:number){
 const k=side(i),fore=end(i)
 const cylinder=(f:Finish,x:number,y:number,z:number,r:number,depth:number,n=12)=>{
  const face=(u:number)=>samples(n-1,t=>[k*(x+depth*u),y+r*Math.cos(tau*t*(n-1)/n),z+r*Math.sin(tau*t*(n-1)/n)] as P)
  part.solid(f,face(0),face(1))
 }
 cylinder('graphite',-.058,0,0,.133,.099,18)
 cylinder('steel',.041,0,0,.104,.034,18)
 cylinder('black',.075,0,0,.072,.009,18)
 cylinder('steel',.082,0,0,.048,.023,8)
 cylinder('graphite',.105,0,0,.026,.003,8)
 for(let j=0;j<5;j++){
  const y=.084*Math.cos(tau*j/5),z=.084*Math.sin(tau*j/5)
  cylinder('graphite',.074,y,z,.013,.016,6)
  cylinder('aluminum',.089,y,z,.009,j%2?.013:.022,6)
 }
 part.tube('steel',[[-k*.081,.18,0],[-k*.132,.265,fore*.06],[-k*.202,.291,fore*.01]],.022,7)
 part.tube('tangerine',[[-k*.107,.264,0],[-k*.055,.217,-fore*.135],[k*.011,.084,-fore*.19],[k*.016,-.016,-fore*.257]],.009,5)
 part.tube('graphite',[[-k*.078,.235,.008],[-k*.062,.195,fore*.201],[k*.021,.054,fore*.242],[k*.009,.009,fore*.228]],.007,5)
}

// Each patch is generated once from its intact panel's analytic guide. The
// ordinary skin binding then folds and translates it with its owner.
type Surface=(u:number,v:number)=>P
export function scars(part:Part,i:number){
 const s=side(i),k=end(i)
 let seed=(i+1)*14973
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 const dash=(surface:Surface,finish:Finish,x:number,y:number,dx:number,dy:number,width:number,noise:number,n=5)=>{
  const length=Math.hypot(dx,dy)
  const path=samples(n,t=>{
   const jitter=(random()-.5)*noise
   return [x+t*dx-dy*jitter/length,y+t*dy+dx*jitter/length]
  })
  part.grid(finish,n,1,(u,v)=>{
   const [a,b]=path[Math.round(u*n)]
   const taper=width*(.13+.87*Math.sin(Math.PI*u))*(v-.5)
   return surface(a-taper*dy/length,b+taper*dx/length)
  })
 }
 const {panel,point}=envelope(k)
 const lamp:Surface=(a,y)=>panel(s*a,y,-.008)
 const center=k<0?.746:.84
 // Windshield-like fractures are localized to the impacted lens.
 const source=.644
 for(let j=0;j<11;j++){
  const angle=(j+random()*.36)*tau/11
  const dx=Math.cos(angle)*(.101+random()*.096),dy=Math.sin(angle)*(.029+random()*.028)
  dash(lamp,j%2?'steel':'aluminum',source,center,dx,dy,.004+random()*.004,.013)
  dash(lamp,'steel',source+.54*dx,center+.54*dy,.31*dx-.5*dy,.024*Math.cos(angle),.003,.008,3)
 }
 for(let j=0;j<6;j++){
  const t=tau*j/6
  dash(lamp,'aluminum',source+.044*Math.cos(t),center+.014*Math.sin(t),.044*(Math.cos(t+tau/6)-Math.cos(t)),.014*(Math.sin(t+tau/6)-Math.sin(t)),.004,.007,3)
 }
 const deck:Surface=(x,z)=>[s*x,crown(x,k*z)+.004,skinZ(x,k*z)]
 const front=k<0
 const flare:Surface=(a,r)=>skin(s,k*(1.35+r*Math.cos(a)),.429+r*Math.sin(a),.0055)
 // Radial nicks curl around the rolled lip and through the stressed arch.
 for(let j=0;j<26;j++){
  const a=.24+random()*.998,r=.446+random()*.051
  dash(flare,j%3===0?'black':j%3===1?'steel':'aluminum',a,r,.08+random()*.17,-random()*.025,.003+random()*.007,.018)
 }
 // Rub marks on the outside face of the sacrificial black splitter.
 const foot:Surface=(a,y)=>point(s*a,y,.045)
 for(let j=0;j<17;j++){
  const a=.516+random()*.133,y=.172+random()*.035
  dash(foot,j%3===0?'black':j%3===1?'steel':'aluminum',a,y,.081+random()*.118,.014,.003+random()*.006,.011)
 }
 for(let j=0;j<22;j++){
  const x=lerp(.245,.595,random())
  const z=lerp(1.764,2.122,random())
  dash(deck,j%4===0?'steel':'trim',x,z,.014+random()*.057,-.069-random()*.119,.002+random()*.005,.014)
 }
 // Edge gouges on the formed bumper. Strong secondary hairlines alternate
 // primer and bare aluminum. Skip the lamp wells and central trim.
 const abrasion:Surface=(a,y)=>panel(s*a,y,.008)
 for(let j=0;j<21;j++){
  const x=.527+random()*.163,y=(front?.629:.693)+.025*random()
  dash(abrasion,j%3===0?'black':j%3===1?'aluminum':'steel',x,y,.042+random()*.119,.01+random()*.012,.002+random()*.008,.017)
 }
}
