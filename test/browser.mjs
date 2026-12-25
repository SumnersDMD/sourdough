import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'sourdough-browser-'))
const server=spawn(process.execPath,['build.mjs','--serve'],{windowsHide:true,env:{...process.env,PORT:'3817',BOOK_DATA:dir}})
server.stderr.pipe(process.stderr)
const browser=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--no-first-run','--remote-debugging-port=0','--user-data-dir='+dir+'/chrome','about:blank'],{windowsHide:true})
try {
const port=await new Promise(resolve=>browser.stderr.on('data',buf=>{
 const m=String(buf).match(/DevTools listening on ws:\/\/127.0.0.1:(\d+)/)
 if(m)resolve(m[1])
}))
const tabs=await (await fetch('http://127.0.0.1:'+port+'/json')).json()
const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl)
await new Promise(r=>ws.onopen=r)
let id=0
const pending=new Map()
ws.onmessage=e=>{const m=JSON.parse(e.data);pending.get(m.id)?.(m)}
const send=(method,params={})=>new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({method,id,params}))})
async function run(expression){
 const msg=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
 if(msg.result?.exceptionDetails)throw Error(msg.result.exceptionDetails.exception.description)
 return msg.result?.result.value
}
await send('Emulation.setDeviceMetricsOverride',{width:375,height:800,mobile:true,deviceScaleFactor:1})
await send('Page.navigate',{url:'http://127.0.0.1:3817/#bagels'})
await wait(1500)
await run(`$('#edit').click();$('.secondary').click();$('input[type=email]').value='test@example.com';$('input[type=password]').value='example-test-password';submit.click()`)
await wait(1000)
console.log(await run('[errorBox.textContent,fields.innerText.slice(0,130)]'))
assert.equal(await run('panel.scrollWidth<=panel.clientWidth'),true)
await run(`$('.quantity').value='210';$('textarea').value='My note';submit.click()`)
await wait(500)
await send('Page.reload')
await wait(1200)
assert.equal(await run(`batch.value='2';batch.onchange();$('.adjusted').textContent`),'420 g sourdough starter')
assert.equal(await run(`$('.personal').textContent`),'My note')
await run(`$('#account').click();submit.click()`)
await wait(500)
assert.equal(await run(`!$('.personal') && !$('.adjusted') && !profile`),true)
console.log('Account UI passed')
await send('Browser.close')
} finally {server.kill();browser.kill()}
