import type {Simulation} from './index'
import {profile} from './profile'
import {isStockTune} from '../garage/build'

// Preserve IEEE signed zero. Keys use UTF-16 order, never a locale-dependent sort.
// Caller materializes Maps and Sets into arrays in their simulation iteration order.
function canonical(v:unknown):string{
  if(typeof v==='number'){
    if(!Number.isFinite(v))throw Error('Non-finite physics checkpoint')
    return Object.is(v,-0)?'-0':String(v)
  }
  if(v===null||typeof v==='boolean'||typeof v==='string')return JSON.stringify(v)
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
  if(typeof v!=='object'||v instanceof Map||v instanceof Set)throw Error('Unexpected checkpoint type')
  const o=v as Record<string,unknown>
  return '{'+Object.keys(o).sort().filter(k=>o[k]!==undefined)
    .map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}'
}

/** Outer boundary diagnostic for replay from tick zero. Mode, codec, input
 * tape and source identities belong to the outer harness. No mid-run restore. */
export function snapshot(s:Simulation):Uint8Array{
  const wasm=s.world.takeSnapshot()
  const state={
    schema:'vrake-physics-state-v1',profile,tick:s.tick,origin:s.origin,
    track:{tune:isStockTune(s.tune)?undefined:s.tune,mode:s.track.mode,seed:s.track.seed??42,drivetrain:s.track.drivetrain??'awd',theme:s.track.theme,sandbox:s.track.sandbox,showcase:!!s.track.showcase,spawn:s.track.spawn,solids:[...s.solids.values()]},
    controller:{
      spin:s.spin,trail:s.trail,steer:s.steer,qualification:s.qualification,reverse:s.reverse,tools:s.tools,timer:s.timer,
      air:s.air,grounded:s.grounded,loss:s.loss,hull:s.hull,roof:s.roof,blocked:s.blocked??null,
      wreck:s.wreck,rally:s.rally,response:s.response,flight:s.flight,righting:s.righting,boxed:s.boxed,skin:s.skin,rebound:s.rebound,
    },
    cell:s.cell.handle,
    topology:{epoch:s.epoch,parts:s.parts.map(p=>({id:p.id,shape:p.shape.handle,body:p.body.handle})),
      detached:s.debris.map(({index,body,collider,epoch,tick,substep,clear,release})=>
        ({index,body:body.handle,shape:collider.handle,epoch,tick,substep,clear,release}))},
    rails:s.rails.map(r=>({
      index:r.index,anchor:r.anchor,axis:r.axis,socket:r.socket,side:r.side,end:r.end,
      joint:r.joint.handle,body:r.body.handle,collider:r.shape.handle,
      wheel:r.wheel,compression:r.compression,rest:r.rest,length:r.length,
      spinRate:r.spinRate,plasticWork:r.plasticWork,
    })),
    solids:Array.from(s.solids,([handle,v])=>[handle,v.id]),
    actors:Array.from(s.actors,([id,a])=>[id,a.body.handle,a.target]),
    props:Array.from(s.props,([id,c])=>[id,c.handle]),
    broken:[...s.broken],breaks:s.breaks,pendingRemoval:s.pendingRemoval,
    contacts:{substep:s.contacts.substep,pairs:[...s.contacts.pairs],candidates:[...s.contacts.candidates]},
    impacts:s.impacts,
  }
  const json=new TextEncoder().encode(canonical(state))
  const bytes=new Uint8Array(4+wasm.length+json.length)
  new DataView(bytes.buffer).setUint32(0,wasm.length,true)
  bytes.set(wasm,4)
  bytes.set(json,4+wasm.length)
  return bytes
}
