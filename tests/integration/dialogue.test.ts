import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {statSync} from 'node:fs'
import {lines} from '../../src/dialogue/lines'
import cues from '../../src/dialogue/cues.json'
import {PassengerDirector,roster,type Cue} from '../../src/dialogue/dispatch'

test('100 separate v4 cues across four original roles have non-overlapping ranges and matching captions',()=>{
 const director=new PassengerDirector(),spoken=new Set<string>()
 assert.equal(roster.length,4)
 for(const name of roster){
  assert(statSync('public/riders/'+name+'.mp3').size>100_000)
  const roles=Object.keys(lines[name]) as Cue[]
  const parts=Object.values(cues[name]).sort((a,b)=>a[0]-b[0])
  assert.equal(parts.length,25)
  for(const [i,[start,duration]] of parts.entries()){
   assert(start>=0&&duration>.45&&duration<4.5)
   if(i>0)assert(parts[i-1][0]+parts[i-1][1]<start)
  }
  for(const cue of roles){
   for(const text of lines[name][cue]){
    assert(text)
    const q=director.select(name,cue,12)
    assert.equal(q.who,name)
    assert.equal(q.cue,cue)
    spoken.add(q.text)
   }
  }
 }
 assert.equal(spoken.size,100)
})
