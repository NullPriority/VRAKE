import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {ruleId,unpack,type Recording} from '../../src/tape'
import {rank} from '../../src/score/runline'
import type {RunLine} from '../../src/score/types'

const files=(dir:string)=>readdirSync(dir).filter(f=>f.endsWith('.json'))
const demo=(name:string):Recording=>JSON.parse(readFileSync('src/recordings/'+name+'.json','utf8'))

test('all installed practice tapes decode at the runtime rules version',()=>{
 for(const f of files('src/recordings')){
  const t=demo(f.slice(0,-5))
  assert.equal(t.rules,ruleId,f)
  assert.equal(t.poses.length,0,f)
  assert.equal(unpack(t).length,t.ticks,f)
 }
})

test('the shipped field is ordered and its last keyframes agree with scores and practice tapes',()=>{
 const shared=new Map(Object.entries({
  'city-blue':'endless','descent-descent':'descent','hill-city-42-safe':'special-ocean',
  'hill-city-42-fast':'special-plunge','hill-city-42-stunt':'special-hairpins'
 }))
 const ids=new Set<string>()
 for(const file of files('public/ghosts')){
  const {lines,rules}:{lines:RunLine[],rules:string}=JSON.parse(readFileSync('public/ghosts/'+file,'utf8'))
  assert.equal(rules,ruleId,file)
  assert(lines.length)
  for(const [i,line] of lines.entries()){
   const {id,ticks,score,poses}=line
   assert(!ids.has(id),id)
   ids.add(id)
   assert.equal(line.source,'demo')
   if(i)assert(rank(lines[i-1],line)<=0,id)
   assert.equal(poses[0][0],0,id)
   for(let j=1;j<poses.length;j++)assert(poses[j-1][0]<poses[j][0],id)
   assert.equal(poses.at(-1)![0],ticks,id)
   assert.equal(poses.at(-1)![8],score,id)
   const name=shared.get(id)
   if(name){
    const t=demo(name)
    assert.deepEqual([t.mode,t.ticks,t.score,t.options?.seed],[line.mode,ticks,score,line.seed],id)
    shared.delete(id)
   }
  }
 }
 assert.equal(shared.size,0)
})
