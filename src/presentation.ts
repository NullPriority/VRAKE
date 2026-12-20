import type * as T from 'three/webgpu'
import type {Mode,Snapshot,Actions,Track,SetupOptions,DistrictTheme} from './contracts'
export type Screen='home'|'driving'|'pause'|'result'
export interface Callbacks {
 setup?:SetupOptions
 configure(drivetrain:'awd'|'rwd',seed:number,theme?:DistrictTheme,sandbox?:boolean):void
 crash(play?:boolean):void
 practice():void
 voices():boolean
 watch(mode?:'descent'|'fare'):void
 start(mode:Mode):void; pause():void; resume():void; home():void; graphics(open:boolean):void; mute(value:boolean):void; horn():void
}
export interface Presentation {
 screen(state:Screen,mode:Mode,bestTicks:number|null,replay?:boolean):void
 readonly blocked?:boolean
 track(track:Track):void
 /** Poll UI even while paused. */
 poll(dt:number,frame:Snapshot|null):Actions
 /** update HUD/camera/renderer and draw after lead places car and environment, once per frame */
 draw(dt:number,frame:Snapshot|null,motor?:{gear:number;rpm:number}):void
 info():Record<string,unknown>
}
export type Setup = (args:{scene:T.Scene;camera:T.PerspectiveCamera;canvas:HTMLCanvasElement;app:HTMLElement;callbacks:Callbacks})=>Promise<Presentation>
