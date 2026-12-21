import {callsign} from '../src/score/name'
import {DRIVERS} from '../src/drivers/roster'
import {FRAME_BYTES} from '../src/codec'
import {HZ,type SetupOptions} from '../src/contracts'
import {courseSlot,ruleId,type Recording} from '../src/tape'

export const officialSeed=42
export function grid(mode:string,theme:string,drive:string,plateau=false){
 if(!/^(fare|descent)$/.test(mode)||!/^(city|snow|dirt)$/.test(theme)||!/^(awd|rwd)$/.test(drive)||mode==='descent'&&theme!=='city')throw Error('Unsupported grid')
 return [ruleId,mode,theme,drive].join('/')+courseSlot(mode==='fare'&&plateau,drive)
}
export const apiFor=(mode:string,theme:string,drive:string)=>'/VRAKE/api/runs/'+mode+'/'+theme+'/'+drive

/** Reject replay extras and canonicalize all setup parameters before storage. */
export type Submission=Recording&{alias?:string}
export function challenge(body:any,key:string):Submission{
 if(!body||body.rules!==ruleId||body.seed!==officialSeed||grid(body.mode,body.theme,body.drive,body.plateau===true)!==key)throw Error('Wrong challenge')
 const {ticks,driver,mode,inputs}=body
 if(!Number.isInteger(driver)||driver<0||driver>=DRIVERS.length||!Number.isInteger(ticks)||ticks<12*HZ||ticks>(mode==='fare'?600:180)*HZ||
    typeof inputs!=='string'||inputs.length!==4*Math.ceil(ticks*FRAME_BYTES/3))throw Error('Malformed input')
 // Decoding analog controls is deferred to the verifier.
 if(atob(inputs).length!==ticks*FRAME_BYTES)throw Error('Bad length')
 const options:SetupOptions={plateau:mode==='fare'&&body.plateau===true,seed:officialSeed,drivetrain:body.drive,driver,theme:body.theme}
 const alias=body.alias===undefined?undefined:callsign(body.alias)
 return {alias,rules:ruleId,ticks,options,mode,endless:mode==='fare',lane:0,scope:'personal/local',status:'',score:0,poses:[],inputs}
}
