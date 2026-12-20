import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stock,normalizeBuild,loadBuild,saveBuild,isStockTune,normalizeTune,options} from '../../src/garage/build'
import {channels,blueprints,swatches} from '../../src/garage/catalog'

test('All garage recipes produce independent valid styles',()=>{
 assert.equal(new Set(blueprints.map(x=>x.name)).size,12)
 assert.equal(new Set(swatches).size,50)
 for(const {build} of blueprints){
  assert.deepEqual(normalizeBuild(build),build)
  assert(isStockTune(build.tune))
  for(const k of Object.keys(channels) as (keyof typeof channels)[])assert.match(build.paint[k],/^#[0-9a-f]{6}$/)
 }
 for(const k of Object.keys(options) as (keyof typeof options)[]){
  const cells=new Set(blueprints.map(b=>b.build[k]))
  assert.equal(cells.size,options[k].length,k)
 }
})
test('Car settings discard invalid colors, arrays, indices, numeric strings and unsupported tune values',()=>{
 assert.deepEqual(normalizeBuild({paint:{main:'red',trim:'url(x)',rim:'#12'},bumper:1.5,hood:8,spoiler:-1,tune:{height:'1',tires:1.4,roll:Infinity}}),stock)
 assert.deepEqual(normalizeBuild(null),stock)
 assert.equal(normalizeBuild({paint:{hood:'#FCE8BF'}}).paint.hood,'#fce8bf')
 assert.deepEqual(normalizeTune(undefined),stock.tune)
 for(const height of [-1,0,1])for(const roll of [-1,0,1])for(const tires of [-1,0,1]){
  const tune={height,roll,tires}
  assert.deepEqual(normalizeTune(tune),tune)
  assert.equal(isStockTune(tune),!height&&!roll&&!tires)
 }
})
test('The no-storage fallback keeps a session copy, separate from the editor',()=>{
 const applied=normalizeBuild(blueprints[2].build)
 saveBuild(applied)
 applied.spoiler=0;applied.paint.trim='#000000'
 assert.deepEqual(loadBuild(),blueprints[2].build)
})
