import {test} from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {DRIVERS} from '../../src/drivers/roster'
import {drivers,riders} from '../../src/dialogue/roster'
import {driver26,maraExact26} from '../../src/dialogue/driver26'
import {passenger26} from '../../src/dialogue/passenger26'
import cuts from '../../src/dialogue/cuts26.json'
import {PassengerDirector,type Cue} from '../../src/dialogue/dispatch'
test('800 unique captioned cues, 132 original clips and 668 new v4 cuts',()=>{
 assert.deepEqual(DRIVERS.map(d=>d.name.split(' ')[0]),drivers)
 const captions=new Set<string>()
 let total=0
 for(const name of [...riders,...drivers]){
  assert(statSync('public/speech26/'+name+'.mp3').size>10000)
  const entries=Object.values(cuts[name]).sort((a,b)=>a[0]-b[0])
  for(const [j,[start,duration]] of entries.entries()){
   assert(start>=0&&duration>.25)
   if(j)assert(start>entries[j-1][0]+entries[j-1][1])
  }
  total+=entries.length
  const row={...driver26,...passenger26}[name]
  const texts=Object.values(row).flat()
  if(name==='Mara')texts.push(...maraExact26.map(x=>x.text))
  assert.equal(texts.length,40);texts.forEach(t=>captions.add(t))
 }
 assert.equal(total,668);assert.equal(captions.size,800)
 const d=new PassengerDirector()
 for(const who of riders)for(const cue of Object.keys(passenger26[who]) as Cue[]){
  const takes=passenger26[who][cue],seen=new Set<string>()
  for(let j=0;j<takes.length;j++){
   const q=d.select(who,cue,100,true)
   assert(q.seconds>.25);seen.add(q.text)
  }
  assert.equal(seen.size,takes.length)
 }
})
