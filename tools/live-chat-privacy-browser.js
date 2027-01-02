// Standalone, in-memory browser check. No dist build, real identities or network traffic.
import assert from 'node:assert/strict'
import {randomUUID,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {fixtures,hash} from '../tests/portal-fixtures.js'

const {outputFiles}=await build({entryPoints:['web/live-chat.js'],bundle:true,write:false,format:'iife',globalName:'Support'})
const f=await fixtures()
await f.db.exec(readFileSync('server/live-support.sql','utf8'))
const principal=randomUUID(),token=randomBytes(32).toString('base64url')
const tenant=f.env.PVC_ENTRA_TENANT_ID,client=f.env.PVC_ENTRA_CLIENT_ID
const role={principal,tenant,client,role:'M01',email:'desk@example.test',verified:true}
const target=await f.act('grant-platform',role)
await f.db.query("INSERT INTO pv_portal_sessions(digest,tenant,client_id,principal,expires) VALUES($1,$2,$3,$4,now()+interval '30 minutes')",
  [hash(token),tenant,client,principal])
const cookie='__Host-pvc-employee='+token
const errors=[],block=new Set()
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined})
const origin='http://localhost:4996'
async function tab(agent=false){
  const p=await browser.newPage({serviceWorkers:'block'})
  p.setDefaultTimeout(14000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',async route=>{
    const r=route.request()
    if(r.url()===origin+'/')return route.fulfill({contentType:'text/html',body:
      '<dialog><button id="close"></button><div id="body"></div></dialog><section id="support-live"></section>'})
    if(r.url()!==origin+'/api/ces'||r.postDataJSON().action!=='support-chat'){
      errors.push('Unexpected request')
      return route.abort()
    }
    const data=r.postDataJSON()
    if(block.has(data.op))return route.abort()
    const response=await f.http(data,agent?cookie:'')
    return route.fulfill({status:response.statusCode,json:response.data})
  })
  await p.goto(origin+'/')
  await p.addScriptTag({content:outputFiles[0].text})
  await p.evaluate(isAgent=>{
    window.chat=Support.liveChat(document.querySelector('#support-live'),n=>window.waiting=n)
    chat.setRole(isAgent)
    chat.visible(true)
  },agent)
  return p
}
const show=(p,on)=>p.evaluate(on=>chat.visible(on),on)
const background=(p,hidden)=>p.evaluate(hidden=>{
  Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
},hidden)
const blank=async p=>{
  assert.equal(await p.locator('#live-log,#live-rooms,#live-input').count(),0)
  assert.doesNotMatch(await p.innerText('#support-live'),/Private|Connected|Active/)
}
const send=async(p,text)=>{
  await p.fill('#live-input',text)
  await p.click('#live-send')
  await p.locator('#live-log').getByText(text).waitFor()
}
try{
  const staff=await tab(true)
  await staff.click('#live-available')
  await staff.getByText('Online',{exact:true}).waitFor()
  const visitor=await tab()
  await send(visitor,'Private initial question')
  await show(staff,false)
  await staff.waitForFunction(()=>window.waiting===1)
  await blank(staff)
  await show(staff,true)
  await staff.click('[data-live-claim]')
  await send(staff,'Private answer')
  await visitor.getByText('Private answer').waitFor()
  console.log('PASS · Hidden M01 continues receiving counts without displaying queue previews')
  await show(visitor,false)
  await blank(visitor)
  await staff.click('#live-end')
  await staff.getByText('Chat ended').waitFor()
  block.add('read')
  await show(visitor,true)
  await visitor.locator('#live-reconnect').waitFor()
  await blank(visitor)
  block.clear()
  await visitor.click('#live-reconnect')
  await visitor.getByText('Chat ended').waitFor()
  await blank(visitor)
  console.log('PASS · Closed chat cannot redisplay its transcript when reopened offline')
  await staff.click('#live-queue')
  await visitor.click('#live-again')
  await send(visitor,'Private second question')
  await staff.click('[data-live-claim]')
  await staff.getByText('Private second question').waitFor()
  await background(staff,true)
  await blank(staff)
  block.add('agent-read')
  await background(staff,false)
  await staff.locator('#live-reconnect').waitFor()
  await blank(staff)
  block.clear()
  await staff.evaluate(()=>dispatchEvent(new Event('online')))
  await staff.getByText('Private second question').waitFor()
  await send(staff,'Private follow up')
  await visitor.getByText('Private follow up').waitFor()
  await visitor.evaluate(()=>dispatchEvent(new Event('offline')))
  await blank(visitor)
  await visitor.evaluate(()=>dispatchEvent(new Event('online')))
  await visitor.getByText('Private follow up').waitFor()
  console.log('PASS · Backgrounding and connection loss hide messages, fresh access restores a valid chat')
  await background(staff,true)
  await f.act('revoke-platform',{...role,target})
  await background(staff,false)
  await staff.getByText('Staff access changed.',{exact:false}).waitFor()
  await blank(staff)
  await visitor.getByText('Chat ended').waitFor()
  await blank(visitor)
  assert.deepEqual(errors,[])
  console.log('PASS · Returning after M01 revocation clears the staff desk and closes the customer chat')
}finally{
  await browser.close()
  await f.db.close()
}
