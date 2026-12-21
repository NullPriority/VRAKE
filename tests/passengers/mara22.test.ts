import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {maraReply,type MaraReply} from '../../src/dialogue/mara'
import {lines} from '../../src/dialogue/lines'
import {roster} from '../../src/dialogue/dispatch'
import cues from '../../src/dialogue/cues.json'

test('Mara has eight distinct cuts per rider, with separation inside the bank',()=>{
 const cuts:MaraReply[]=[]
 for(const who of roster){
  const before=cuts.length
  for(const [cue,variants] of Object.entries(lines[who])){
   for(let i=0;i<variants.length;i++){
    const id=cue+i,r=maraReply({who,id})
    if(!r)continue
    assert(id in cues[who])
    assert.equal(r.id,who+'/'+id)
    assert(r.seconds>.5&&r.seconds<4)
    cuts.push(r)
   }
  }
  assert.equal(cuts.length-before,8)
 }
 cuts.sort((a,b)=>a.start-b.start)
 assert.equal(new Set(cuts.map(r=>r.text)).size,32)
 for(let i=1;i<cuts.length;i++)assert(cuts[i].start-cuts[i-1].start-cuts[i-1].seconds>.17)
 assert.equal(maraReply({who:'Nori',id:'air1'})?.text,'Do you wanna get there or what?')
})
