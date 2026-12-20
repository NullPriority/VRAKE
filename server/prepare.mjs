// Ship the exact pinned browser engine in Cloudflare's compiled module
// format. No runtime compilation, second solver or remote code.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const src='node_modules/@dimforge/rapier3d-deterministic-compat/dist/'
const glue=readFileSync(src+'rapier.mjs','utf8')
const wasm=readFileSync(src+'rapier_wasm3d_bg.wasm')
const call='oC.toByteArray('+JSON.stringify(wasm.toString('base64'))+').buffer'
if(glue.split(call).length!==2)throw Error('Unexpected Rapier build. Review the engine adapter before publishing.')
mkdirSync('scratch/engine',{recursive:true})
writeFileSync('scratch/engine/rapier.mjs',"import compiled from './physics.wasm';\n"+glue.replace(call,'compiled'))
writeFileSync('scratch/engine/physics.wasm',wasm)
console.log('Worker physics SHA256',createHash('sha256').update(wasm).digest('hex'))
