/** Record only quantized driving controls. The solver owns every pose, impact, award and clock. */
import {Run} from '../src/run'
import {stage} from '../src/world/endless'
import {Tape,unpack,ruleId,type Recording} from '../src/tape'
import {Trail} from '../src/score/runline'
import {endlessPilot} from '../tests/endless/pilot'
import {encode,decode} from '../src/codec'
import type {PlateauRoad} from '../src/plateau/geometry'
import type {Snapshot,Actions,DistrictTheme,RouteOption} from '../src/contracts'
import type {Endless} from '../src/modes/endless'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const base=process.env.OUT||'scratch/r19/drives'
mkdirSync(base,{recursive:true})
const write=(file:string,data:unknown)=>writeFileSync(file,JSON.stringify(data)+'\n')
type Risk=RouteOption['risk']
const smooth=(a:number)=>{const t=Math.min(1,Math.max(0,a));return t*t*(3-2*t)}
const risk=(x:string):Risk=>x==='jump'?'safe':x==='spur'?'fast':x==='steps'?'stunt':x as Risk
function line(h:Snapshot['hud'],option:RouteOption,choice:string,theme:DistrictTheme,seed:number){
 const road=stage(h.stage??0,h.stageX,theme,seed)
 const cut=(road.features as PlateauRoad[]).find(f=>f.type==='cut'&&f.branch===option.risk)
 if(!cut)throw Error('no cut '+choice)
 const via=option.via,z0=road.pickup.z
 if(choice==='jump'){
  const delta=Math.sign(road.pickup.x-cut.guide[0].x)*26
  return [...via.filter(p=>z0-p.z<210).map(p=>({...p,x:p.x+delta*smooth((z0-p.z-157)/53)})),...cut.guide,
   ...via.filter(p=>z0-p.z>444).map(p=>({...p,x:p.x+delta*(1-smooth((z0-p.z-444)/50))}))]
 }
 if(choice==='spur'){
  const x=cut.guide[0].x
  return [...via.filter(p=>z0-p.z<214).map(p=>({...p,x:p.x+(x-p.x)*smooth((z0-p.z-152)/60)})),
   ...cut.guide.filter(p=>z0-p.z>=214&&z0-p.z<408),...via.filter(p=>z0-p.z>=408).map(p=>({...p,x:p.x+(x-p.x)*smooth((448-z0+p.z)/52)}))]
 }
 if(choice==='steps'&&cut.id.endsWith('/alley')){
  const side=Math.sign(cut.guide[0].x-road.pickup.x)
  const i=via.findIndex(p=>z0-p.z===203),j=via.map(p=>z0-p.z).lastIndexOf(504)
  return [...via.slice(0,i),...cut.guide.map(p=>{
   const t=z0-p.z
   if(t>285&&t<384)return {...p,x:cut.guide[0].x-side*(15.8*smooth((t-292)/47)-1.4*smooth((t-341)/44))}
   return {...p,x:p.x+side*15*(1-smooth((t-198)/42)+smooth((t-465)/54))}
  }),...via.slice(j+1).map(p=>({...p,x:p.x-side*15*(1-smooth((z0-p.z-465)/54))}))]
 }
 const start=cut.guide[0],end=cut.guide.at(-1)!
 const index=(p:typeof start)=>via.map((v,i)=>({i,d:Math.hypot(v.x-p.x,v.z-p.z)})).sort((l,r)=>l.d-r.d)[0].i
 return [...via.slice(0,index(start)),...cut.guide,...via.slice(index(end)+1)]
}
async function trial(name:string){
 const [terrain,sd,route,tuning='base']=name.split('_'),seed=Number(sd),theme=terrain as DistrictTheme
 const choices=route.split('-'),plan=choices.map(risk)
 const options={seed,theme,driver:8,plateau:true,drivetrain:process.env.DRIVE==='rwd'?'rwd':'awd'} as const
 const loaded=process.env.REPLAY?JSON.parse(readFileSync(process.env.REPLAY,'utf8')) as Recording:null
 const replay=loaded?unpack({...loaded,rules:ruleId}):null
 const run=await Run.start('fare',0,true,options)
 const tape=new Tape('fare',0,true,options),trail=new Trail(),hash=createHash('sha256')
 const basePace={max:29,corner:8,brake:6.8,alley:21,look:.68,stop:7,center:0}
 const speed=Number(process.env.MAX??(tuning==='hot'?32:tuning==='calm'?25:29))
 const custom=tuning==='chute'?{...basePace,corner:8.2,max:26,brake:6.9,look:.65,center:1}:{...basePace,max:speed,corner:Number(process.env.CORNER??(tuning==='hot'?8.9:7.9)),look:Number(process.env.LOOK??.67),brake:Number(process.env.BRAKE??7),center:Number(process.env.CENTER??3)}
 const pilots=choices.map((c,i)=>endlessPilot(plan,false,c==='jump'&&!i?{...basePace,max:Number(process.env.JUMP??29)}:(tuning==='base'||tuning==='drift')&&risk(c)===c?undefined:custom))
 const bend=endlessPilot(plan,false,{...basePace,max:22,corner:5.1,look:.75,brake:6.1})
 const trace:any[]=[],chosen=new Map<number,RouteOption[]>()
 let peak=0,last=0,lastDist=0
 try{
  tape.append([],run.frame);trail.append(run.frame)
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<(replay?.length??choices.length*12300)){
   const f=run.frame,h=f.hud,i=h.stage??0,choice=choices[i]
   if(!choice)break
   if(!replay&&choice!==plan[i]&&h.routes?.length&&!chosen.has(i)){
    chosen.set(i,h.routes.map(r=>r.risk===plan[i]?{...r,via:line(h,r,choice,theme,seed)}:r))
   }
   const obs=chosen.has(i)&&h.passenger?{...f,hud:{...h,routes:chosen.get(i)}}:f
   const cautious=i?bend(obs):null
   const action=replay?.[h.tick]??(name==='city_42_stunt-jump_drift'&&h.tick>=13218?cautious!:pilots[i](obs))
   if(!i&&tuning==='drift'&&h.passenger&&h.tick>=480+2689&&h.tick<480+2734)Object.assign(action,{handbrake:true,steer:1,throttle:.3,brake:0})
   const a=decode(encode(replay?.[h.tick]??action))
   const frame=run.step(a)
   const {car:c,hud:k}=frame
   tape.append([a],frame);trail.append(frame)
   if(k.tick%120===0)hash.update(JSON.stringify(frame))
   peak=Math.max(peak,c.speed)
   if(h.deliveries!==k.deliveries){last=k.tick;lastDist=0}
   const dist=k.targets.length?Math.hypot(k.targets[0].p.x-c.p.x,k.targets[0].p.z-c.p.z):0
   if(c.drift?.perfect&&!f.car.drift?.perfect)console.log(name,'PERFECT',k.tick,c.speed)
   if(k.tick%60===0||k.deliveries!==h.deliveries||k.service?.phase!==h.service?.phase||c.airborne!==f.car.airborne||c.landing?.tick===k.tick||k.roadReturn===k.tick){
    trace.push([k.tick,i,k.choice,k.passenger,k.service?.phase,+c.p.x.toFixed(2),+c.p.y.toFixed(2),+c.p.z.toFixed(2),+c.speed.toFixed(2),+c.severity.toFixed(3),c.airborne,c.landing?.tick===k.tick?c.landing.angle:null,k.score,k.shiftTicks,Math.round(dist),a.steer,c.impacts.map(e=>e.id)])
   }
   if(!replay&&k.deliveries===choices.length&&k.service?.phase==='alighting'&&k.service.elapsed>=k.service.duration-2)break
   if(!replay&&k.tick>1500&&k.tick%480===0){
    if(k.tick>last+1350&&Math.abs(lastDist-dist)<.15&&!k.service&&c.speed<1)break
    lastDist=dist
   }
  }
  const f=run.frame,result=tape.finish(f,false)!
  hash.update(JSON.stringify(f))
  const meta={name,ticks:result.ticks,deliveries:f.hud.deliveries,status:result.status,points:result.score,peakMPH:Math.round(peak*2.237),damage:+f.car.severity.toFixed(3),digest:hash.digest('hex')}
  console.log(JSON.stringify(meta))
  write(base+'/'+name+'.json',{...meta,trace,ledger:(run.rules as Endless).ledger})
  write(base+'/'+name+'.vrake',{...result,poses:[]})
  if(f.hud.deliveries)write(base+'/'+name+'.line.json',trail.finish(f,options,'hill-'+theme+'-'+seed+'-'+plan[0],'demo',0))
 }finally{run.dispose()}
}
for(const name of process.argv.slice(2))await trial(name)
