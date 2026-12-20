import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {StreetHits} from '../../src/chaos/contact'
import type {Car} from '../../src/contracts'
const stand={id:'fruit',kind:'fruit' as const,x:0,y:0,z:-.04,yaw:1,r:.8}
const car=(x:number,y:number,z:number,speed=14)=>({p:{x,y,z},q:{x:0,y:0,z:0,w:1},speed} as Car)
test('Separate curb elevation, lateral clearance, slow parking, one break per object and immutable history',()=>{
 const row=new StreetHits([stand,{...stand,id:'news',x:6,kind:'news'}])
 const start=row.broken
 assert.equal(row.step(car(0,3,0)),0)
 assert.equal(row.step(car(2.1,0,0)),0)
 assert.equal(row.step(car(0,0,.4,1)),0)
 const c=car(0,0,1.8)
 assert.equal(row.step(c),35)
 assert.equal(c.speed,14)
 const middle=row.broken
 assert.equal(row.step(c),0)
 assert.equal(row.step(car(5,0,2)),30)
 assert.deepEqual(start,[])
 assert.deepEqual(middle,['fruit'])
 assert.deepEqual(row.broken,['fruit','news'])
})
