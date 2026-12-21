/** Physical controls map to the adapter's stable action slots. Navigation
 * stays on the device defaults so a bad driving layout can be reset. */
export const actions=[
 ['Throttle','KeyW',7],['Brake / reverse','KeyS',6],['Handbrake','Space',2],['Handbrake · alt','KeyX',-1],
 ['Steer / roll left','KeyA',-1],['Steer / roll right','KeyD',-1],['Partial power','ShiftLeft',-1],
 ['Boost','Digit1',0],['Yaw left','KeyQ',4],['Yaw right','KeyE',5],['Horn','KeyH',10],
 ['Recovery','KeyT',13],['Hold view','KeyC',-1],['Lab clamp','Digit2',1],['Lab trim','Digit3',3],
 ['Pitch up¹','KeyK',-1],['Pitch down¹','KeyI',-1]
] as const
const storage='vrake.driving.v1'
const aliases=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftRight']
const xbox=['A','B','X','Y','LB','RB','LT','RT','','','L3','','','↓']
const ps=['Cross','Circle','Square','Triangle','L1','R1','L2','R2','','','L3','','','↓']
const validKey=(k:string)=>/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|ShiftLeft|BracketLeft|BracketRight|Comma|Period|Slash|Semicolon|Quote|Backslash|CapsLock)$/.test(k)&&!['KeyR','KeyG','KeyP','KeyL'].includes(k)
export const labelKey=(k:string)=>k.replace(/^Key|^Digit/,'').replace('ShiftLeft','Shift')
export class Bindings{
 keys:string[]=actions.map(a=>a[1])
 buttons:number[]=actions.map(a=>a[2])
 pending?:{row:number;pad:boolean;armed:boolean}
 note=''
 constructor(){
  try{
   const b=JSON.parse(localStorage.getItem(storage)??'null')
   if(Array.isArray(b?.keys)&&b.keys.length===actions.length&&b.keys.every((k:unknown)=>typeof k==='string'&&validKey(k))&&new Set(b.keys).size===b.keys.length)this.keys=b.keys
   if(Array.isArray(b?.buttons)&&b.buttons.length===actions.length&&b.buttons.every((v:unknown,i:number)=>Number.isInteger(v)&&(v===-1)===(actions[i][2]===-1))&&[...b.buttons].sort().join()===this.buttons.slice().sort().join())this.buttons=b.buttons
  }catch{}
 }
 private save(){
  try{localStorage.setItem(storage,JSON.stringify({keys:this.keys,buttons:this.buttons}))}
  catch{this.note+=' · This session only'}
 }
 reset(){
  this.cancel();this.keys=actions.map(a=>a[1]);this.buttons=actions.map(a=>a[2])
  this.note='Default layout restored';this.save()
 }
 cancel(){this.pending=undefined;this.note=''}
 start(row:number,pad:boolean){
  if(!actions[row]||pad&&actions[row][2]<0)return
  this.pending={row,pad,armed:false}
  this.note=pad?'Release buttons, then press a driving button · Menu cancels':'Press a key · Esc cancels'
 }
 private set<T>(values:T[],row:number,value:T){
  const swap=values.indexOf(value)
  if(swap>=0)values[swap]=values[row]
  values[row]=value;this.pending=undefined
  this.note=actions[row][0]+' saved'+(swap>=0&&swap!==row?' · Swapped with '+actions[swap][0]:'')
  this.save()
 }
 key(code:string){
  if(!this.pending)return false
  if(code==='Escape'){this.cancel();return true}
  if(this.pending.pad)return true
  if(!validKey(code)){this.note='Reserved key · Try another or press Esc';return true}
  this.set(this.keys,this.pending.row,code);return true
 }
 pad(mask:number){
  const p=this.pending
  if(!p)return
  if(mask&512){this.cancel();return}
  if(!p.pad)return
  if(mask===0){p.armed=true;return}
  if(!p.armed||mask&(mask-1))return
  const n=Math.log2(mask)
  if(this.buttons.includes(n))this.set(this.buttons,p.row,n)
  else this.note='Use a face button, trigger, bumper, L3 or D-pad down'
 }
 code(k:string){
  if(aliases.includes(k))return k
  return actions[this.keys.indexOf(k)]?.[1]
 }
 physical(n:number){
  const row=actions.findIndex(a=>a[2]===n)
  return row<0?n:this.buttons[row]
 }
 mask(raw:number){
  let next=raw
  for(let i=0;i<actions.length;i++){
   const n=actions[i][2];if(n<0||this.buttons[i]===n)continue
   next=(next&~(1<<n))|(((raw>>this.buttons[i])&1)<<n)
  }
  return next
 }
 label(i:number,pad:boolean,sony:boolean){
  if(this.pending?.row===i&&this.pending.pad===pad)return 'Press…'
  return pad?(sony?ps:xbox)[this.buttons[i]]:labelKey(this.keys[i])
 }
}
