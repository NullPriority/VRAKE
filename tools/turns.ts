import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
import {Run} from '../src/run'
import {defaultSetup,Tape,unpack,type Recording} from '../src/tape'
import {rotate,vec} from '../src/sim/math'
import {handbrakeTurn} from '../tests/drive/turn'

for(const [id,drivetrain] of [['turn','rwd'],['awd','awd']] as const){
  const setup={...defaultSetup,drivetrain}
  const run=await Run.start('yard',0,false,setup)
  try{
    const tape=new Tape('yard',0,false,setup)
    const inputs=handbrakeTurn(drivetrain)
    for(const a of inputs)tape.append([a],run.step(a))
    const recorded=tape.finish(run.frame,false)
    assert(recorded&&recorded.ticks===inputs.length)

    // Verify the exact pose-free serialization the browser will consume.
    const json=JSON.stringify({...recorded,poses:[]})+'\n'
    const data:Recording=JSON.parse(json)
    const actions=unpack(data)
    assert.deepEqual(actions,inputs)
    const replay=await Run.start(data.mode,data.lane,data.endless,data.options)
    try{
      let heading=0,turn=0
      for(const a of actions){
        const {car}=replay.step(a)
        assert(!car.airborne&&!car.wreck&&!car.severity)
        const nose=rotate(car.q,vec(0,0,-1))
        const next=Math.atan2(nose.x,-nose.z)
        turn+=Math.atan2(Math.sin(next-heading),Math.cos(next-heading))*180/Math.PI
        heading=next
      }
      const {car}=replay.frame
      assert(Math.abs(turn-180)<3&&car.v.z>11&&Math.abs(car.omega.y)<.02)
      assert.deepEqual(replay.frame,run.frame)
      assert.deepEqual(replay.sim.snapshot!(),run.sim.snapshot!())
      const file='src/recordings/special-'+id+'.json'
      writeFileSync(file,json)
      console.log({file,drivetrain,ticks:data.ticks,turnDegrees:turn,exitMps:car.speed})
    }finally{replay.dispose()}
  }finally{run.dispose()}
}
