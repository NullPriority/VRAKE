import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {rank} from '../src/score/runline'
import {ruleId} from '../src/tape'
import {verifyRun} from '../src/score/verify'
const dir=process.argv[2]??'scratch/r16routes'
const blue=process.argv[3]??'scratch/r16final'
const output=process.argv[4]??'public/ghosts'
mkdirSync(output,{recursive:true})
for(const theme of ['city','snow','dirt']){
 const lines=[]
 for(const [i,risk] of ['fast','safe','stunt'].entries()){
  const id=theme+'-42-'+risk
  const tape=JSON.parse(readFileSync((risk==='safe'?blue:dir)+'/'+id+'.vrake','utf8'))
  const line=await verifyRun({...tape,options:{...tape.options,driver:[5,1,2][i]}},'hill-'+id,'demo')
  assert.equal(line.score,tape.score)
  assert(line.deliveries&&line.plateau)
  console.log(id,line.score,line.ticks,line.poses.length)
  lines.push(line)
  if(theme==='city'){
   const file=['plunge','ocean','hairpins'][i]
   writeFileSync('src/recordings/special-'+file+'.json',JSON.stringify({...tape,options:{...tape.options,driver:line.driver},poses:[]})+'\n')
  }
 }
 writeFileSync(output+'/plateau-'+theme+'.json',JSON.stringify({rules:ruleId,lines:lines.sort(rank)})+'\n')
}
