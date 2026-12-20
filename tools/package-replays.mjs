import {mkdir,readFile,writeFile} from 'node:fs/promises'
const src=process.argv[2]||'docs/work/evidence/integration'
await mkdir('src/recordings',{recursive:true})
for(const id of ['descent','wheel','fare','endless','crash']){
 const run=JSON.parse(await readFile(src+'/'+id+'.vrake','utf8'))
 if(run.mode!==(id==='wheel'||id==='crash'?'yard':id==='endless'?'fare':id)||run.scope!=='personal/local'||Buffer.from(run.inputs,'base64').length!==run.ticks*11)throw Error('Invalid run')
 // Demo assets contain actions only. No visual poses, replay ghosts or injected vehicle state.
 await writeFile('src/recordings/'+(id==='crash'?'special-':'')+id+'.json',JSON.stringify({...run,poses:[]})+'\n')
}
