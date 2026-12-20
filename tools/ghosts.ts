import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {ruleId} from '../src/tape'
import {verifyRun} from '../src/score/verify'
import {rank} from '../src/score/runline'

const base=process.argv[2]??'scratch/field-r14'
const out=process.argv[3]??'public/ghosts'
mkdirSync(out,{recursive:true})
for(const map of ['city','dirt','snow','descent']){
 const lines=[]
 for(const [i,road] of (map==='descent'?['descent']:['blue','red','yellow']).entries()){
  const id=map+'-'+road
  const source=JSON.parse(readFileSync(map==='descent'?'src/recordings/descent.json':base+'/'+id+'.vrake','utf8'))
  const driver=(i*3+['city','dirt','snow','descent'].indexOf(map))%8
  const line=await verifyRun({...source,options:{...source.options,driver}},id,'demo')
  assert.equal(line.score,source.score,id)
  console.log(id,line.score,line.ticks,line.deliveries,line.poses.length)
  lines.push(line)
 }
 writeFileSync(out+'/'+map+'.json',JSON.stringify({rules:ruleId,lines:lines.sort(rank)})+'\n')
}
