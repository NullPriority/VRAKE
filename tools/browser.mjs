import { chromium } from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
export const base=process.env.VRAKE_URL||'http://127.0.0.1:5173/VRAKE/'
export async function launch(path='',width=1440,height=900) {
 const browser=await chromium.launch({channel:process.env.VRAKE_BROWSER||'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const failures=[],assets=[]
 page.on('pageerror',e=>{failures.push(e.message);console.error(e)})
 page.on('console',m=>{if(['error','warning'].includes(m.type())) console.log(m.text().slice(0,400))})
 page.on('response',r=>{if(!r.ok()&&r.status()!==304) failures.push(r.url()+' '+r.status()); assets.push([r.url(),r.status(),r.headers()['content-type']])})
 await page.goto(base+path,{waitUntil:'load'})
 return {browser,page,assets,failures}
}
export async function system(page){
 return await page.evaluate(async()=>{
 const a=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
 const fields=o=>{if(!o)return null;const r={};for(const k in o)if(typeof o[k]!=='function')r[k]=o[k];return r}
 return {ua:navigator.userAgent,adapter:fields(a?.info),limits:fields(a?.limits),secure:isSecureContext,controllers:navigator.getGamepads().filter(Boolean).length}
 })
}
if(process.argv[2]==='shell') {
 const {browser,page,failures}=await launch()
 await page.waitForTimeout(1500)
 const facts={...await system(page),chrome:browser.version(),body:await page.locator('body').innerText(),failures}
 console.log(facts)
 await mkdir('docs/work/evidence/integration',{recursive:true})
 await writeFile('docs/work/evidence/integration/shell.json',JSON.stringify(facts,null,2))
 await browser.close()
}
