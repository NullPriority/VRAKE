import {createSedan} from './art/vehicles'
async function start(){
 const params=new URLSearchParams(location.search)
 if(params.has('kit')){
  const {kit}=await import('./kit')
  await kit()
 }else if(params.has('workshop')){
  const {workshop}=await import('./studio')
  await workshop(createSedan())
 }else{
  const [{game},{setup}]=await Promise.all([import('./game'),import('./render')])
  await game(setup)
 }
}
start().catch(e=>{
 const b=document.querySelector<HTMLElement>('#boot')??document.body.appendChild(document.createElement('div'))
 b.id='boot'
 b.hidden=false;b.textContent='VRAKE · Could not start · '+e.message;console.error(e)
})
