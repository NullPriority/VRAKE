import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Playback,sample} from '../../src/spectator/playback'
import type {RunLine} from '../../src/score/types'

function line(x:number,score:number,ticks=600):RunLine{
 return {id:String(x),driver:0,name:'Run',mode:'fare',theme:'city',seed:42,drive:'awd',source:'local',created:0,score,ticks,deliveries:1,
  poses:[[0,x,0,0,0,0,0,1,0,0,0],[180,x,1,-30,0,1,0,0,100,0,0,40],[ticks,x,2,-60,0,0,0,-1,score,1,40]]}
}

test('Location and rotation interpolate, points and districts change on their actual samples',()=>{
 const l=line(10,140)
 const halfway=sample(l,90)
 assert.equal(halfway.score,0)
 assert.equal(halfway.p.z,-15)
 assert(Math.abs(halfway.q.y-Math.SQRT1_2)<1e-7)
 assert.equal(sample(l,180).next,40)
 assert.equal(sample(l,599).stage,0)
 assert.equal(sample(l,600).stage,1)
 assert.equal(sample(l,1800).score,140)
 assert.deepEqual(sample(l,90),halfway)
})
test('Weighted group follows the higher score until it ends, and selected runs hold their final pose',()=>{
 const p=new Playback([line(0,300,240),line(60,120)])
 assert(p.frame().center.x<25)
 p.seek(270)
 assert.equal(p.frame().center.x,60)
 p.focus=0
 assert.equal(p.frame().center.x,0)
 assert.equal(p.frame().poses[0].done,true)
 p.focus=-1
 p.rate=2
 p.advance(.5)
 assert.equal(p.tick,390)
 p.advance(10)
 assert.equal(p.tick,600)
 assert(p.paused)
 p.play()
 assert.equal(p.tick,0)
 p.play()
 p.advance(5)
 assert.equal(p.tick,0)
})
test('Watch up to six matching runs and frame distant stragglers without losing the leader',()=>{
 const p=new Playback([line(0,800),{...line(1,300),theme:'snow'},...Array.from({length:6},(_,i)=>line(2000+i,60))])
 assert.equal(p.lines.length,6)
 assert(p.frame().center.x<=48)
 assert(p.lines.every(l=>l.theme==='city'))
 assert.throws(()=>new Playback([]))
})
