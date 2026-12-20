import {mkdirSync,writeFileSync} from 'node:fs'
import {Run} from '../src/run'
import {Tape} from '../src/tape'
import {endlessPilot} from '../tests/endless/pilot'
import {stage} from '../src/world/endless'
import {closest} from '../src/urban/clearance'
import type {DistrictTheme,RouteOption} from '../src/contracts'
const dir=process.env.OUT??'scratch/r16runs'
const seed=Number(process.env.SEED??42)
const theme=(process.env.THEME??'city') as DistrictTheme
const options={theme,driver:2,seed,drivetrain:'awd',plateau:true} as const
mkdirSync(dir,{recursive:true})
for(const name of process.argv.slice(2)){
 const plan=name.split('-') as RouteOption['risk'][]
 const run=await Run.start('fare',0,true,options)
 const tape=new Tape('fare',0,true,options)
 const standard=endlessPilot(plan,false)
 const trackPilot=endlessPilot(plan,false,process.env.SPORT?{max:33,corner:8.75,brake:7.3,alley:31,stop:7,look:.64,center:3.35}:undefined)
 const pilot=(s:typeof run.frame)=>s.hud.stage===0&&plan[0]==='fast'?standard(s):trackPilot(s)
 const log:any[]=[]
 let previous='',max=0
 try{
  const amount=Number(process.env.JOBS??plan.length)
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<13000*amount){
   const a=pilot(run.frame)
   const f=run.step(a)
   tape.append([a],f)
   const {car:c,hud:h}=f
   const state=[h.stage,h.service?.phase,h.passenger,h.locked,h.choice,h.score,h.mistakes,!!c.airborne].join('/')
   max=Math.max(max,c.speed)
   if(state!==previous||h.tick%120===0){
    const {x,y,z}=c.p
    const r=stage(h.stage!,h.stageX,theme,seed).routes.find(r=>r.risk===plan[h.stage!%plan.length])!
    const info={tick:h.tick,state,x,y,z,speed:c.speed,yaw:Math.atan2(-2*(c.q.w*c.q.y+c.q.x*c.q.z),1-2*(c.q.y*c.q.y+c.q.x*c.q.x)),miss:closest(r.via,c.p).gap,damage:c.severity,hit:c.impacts.map(i=>i.id),turn:a.steer,shift:h.shiftTicks!/120}
    log.push(info)
    if(state!==previous)console.log(name,h.tick,state,x.toFixed(1),z.toFixed(1),c.speed.toFixed(1),c.severity.toFixed(2),info.hit[0]??'')
    previous=state
   }
   if(h.deliveries===amount&&h.service?.phase==='alighting'&&h.service.elapsed>=454)break
  }
  const result=tape.finish(run.frame,false)!
  console.log('SUMMARY',name,result.ticks,result.score,run.frame.hud.deliveries,run.frame.hud.status,'peak mph',max*2.237)
  const key=dir+'/'+theme+'-'+seed+'-'+name
  writeFileSync(key+'.vrake',JSON.stringify(result))
  writeFileSync(key+'.json',JSON.stringify({options,log,ledger:(run.rules as any).ledger},null,1))
 }finally{run.dispose()}
}
