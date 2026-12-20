import {neutral,type Actions,type SetupOptions} from '../../src/contracts'

/** Quantizable keyboard inputs from rest, lane zero on the proving ground.
 * Both cars enter the slide at 15 m/s. No tools or reverse. */
export function handbrakeTurn(drivetrain:SetupOptions['drivetrain'],direction=1,launch=drivetrain==='awd'?251:258){
  const frames:Actions[]=[]
  function hold(ticks:number,controls:Partial<Actions>){
    for(let i=0;i<ticks;i++)frames.push({...neutral(),...controls})
  }
  hold(launch,{throttle:1})
  hold(100,{steer:direction,handbrake:true})
  hold(45,{steer:-direction})
  hold(275,{throttle:1})
  return frames
}
