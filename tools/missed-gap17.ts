/** One late steering correction on the existing gap tape. Re-run it through
 * the game reducer with physical controller inputs only, including the fall. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Run} from '../src/run'
import {Tape,unpack,type Recording} from '../src/tape'
import {encode,decode} from '../src/codec'
import {neutral} from '../src/contracts'
import {endlessPilot} from '../tests/endless/pilot'
import type {PlateauRoad} from '../src/plateau/geometry'
import {height} from '../src/plateau/streets'
import {stage} from '../src/world/endless'
import type {Endless} from '../src/modes/endless'
const source:Recording=JSON.parse(readFileSync('src/recordings/special-gap.json','utf8'))
const road=stage(0,0,'city',42)
const cut=(road.features! as PlateauRoad[]).find(f=>f.type==='cut')!
const via=road.routes[0].via
const smooth=(a:number)=>{const t=Math.min(1,Math.max(0,a));return t*t*(3-2*t)}
const plan=[...cut.guide,...via.filter(p=>p.z< -444).map(p=>({...p,x:p.x+26*(1-smooth((-p.z-444)/50))}))]
const [start,steer,end]=process.argv.slice(2,5).map(Number)
const dir=process.argv[5]
const n=(x:number)=>+x.toFixed(3)
async function drive(saved?:Recording){
 const game=await Run.start('fare',0,true,source.options)
 const input=unpack(saved??source)
 const tape=new Tape('fare',0,true,source.options)
 const pilot=endlessPilot(['safe'],false,{corner:8,max:32,brake:6.8,alley:21,look:.68,stop:7,center:0})
 const trace=[]
 let returned=0
 try{
  for(let i=0;i<(saved?.ticks??8000);i++){
   const {hud}=game.frame
   const a=saved||i<start?input[i]:i<end?{...neutral(),steer,throttle:.8}:returned?
    pilot({...game.frame,hud:{...hud,routes:hud.routes?.map(r=>r.risk==='safe'?{...r,via:plan}:r)}}):neutral()
   const action=decode(encode(a)),before=game.frame
   const {car:c,hud:h}=game.step(action)
   tape.append([action],game.frame)
   if(h.roadReturn===h.tick){
    assert(!returned,'second recovery')
    returned=h.tick
    assert.deepEqual(c.sections,before.car.sections)
    assert.equal(h.passenger,before.hud.passenger)
    assert.equal(h.score,before.hud.score)
    assert.equal(h.status,'driving')
    assert.equal(h.legTicks,before.hud.legTicks!-1)
    assert(c.p.z>before.car.p.z)
   }
   if(i>=start-36&&(h.tick%60===0||c.airborne!==before.car.airborne||c.landing?.tick===h.tick||h.tick===returned||c.impacts.length&&h.tick%12===0)){
    const row={tick:h.tick,x:n(c.p.x),y:n(c.p.y),z:n(c.p.z),street:n(height(road,c.p.x,c.p.z)),speed:n(c.speed),air:c.airborne,impact:c.impacts[0]?.id,wear:n(c.severity),passenger:h.passenger,clock:h.legTicks,incidents:h.mistakes,return:h.roadReturn}
    if(!saved)console.log(JSON.stringify(row))
    trace.push(row)
   }
   if(h.status!=='driving'||h.deliveries)break
  }
  return {record:tape.finish(game.frame,false)!,report:{start,steer,end,returned,trace,ledger:(game.rules as Endless).ledger}}
 }finally{game.dispose()}
}
const first=await drive()
if(dir){
 assert(first.report.returned)
 assert.equal(first.record.status,'driving')
 assert(first.record.score>0)
 assert.deepEqual(first,await drive(first.record))
 mkdirSync(dir,{recursive:true})
 writeFileSync(dir+'/missed-gap.vrake',JSON.stringify(first.record))
 writeFileSync(dir+'/missed-gap.json',JSON.stringify(first.report,null,2))
}
