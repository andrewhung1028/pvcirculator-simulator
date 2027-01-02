// Exercise the built application with isolated HTTP routing. No outgoing requests.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {createAssistant} from '../api/assistant.js'
import {fixtures,origin,hash} from '../tests/portal-fixtures.js'
import {randomUUID,randomBytes} from 'node:crypto'
import staffMatrix from '../server/staff-matrix.json' with {type:'json'}
let count=0
let today=8
const f=await fixtures(()=>new Date(Date.UTC(2027,3,today,2,0,count)),{equipment:'PVC-30-US-001'})
await f.db.exec(readFileSync('server/live-support.sql','utf8'))
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"],executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined})
const tenant=f.env.PVC_ENTRA_TENANT_ID,client=f.env.PVC_ENTRA_CLIENT_ID
const list={action:'portal-staff-list'},home={action:'portal-orders'}
const date=n=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date(Date.now()+86400000*n))
const make=(i,opts={})=>({r:String(i),name:'Test staff',mail:randomUUID()+'@example.test',dept:'3',phase:'0',type:'0',
  start:date(0),end:date(20),level:'',delegate:false,why:'Role validation',deny:[],extra:[],...opts})
async function session(principal,root=false){
  if(root)await f.act('grant-platform',{tenant,client,principal,role:'M01',email:principal+'@example.test',verified:true})
  const value=randomBytes(32).toString('base64url')
  await f.db.query("INSERT INTO pv_portal_sessions(digest,tenant,client_id,principal,expires) VALUES ($1,$2,$3,$4,now()+interval '30 minutes')",[hash(value),tenant,client,principal])
  return '__Host-pvc-employee='+value
}
const actor=randomUUID(),root=await session(actor,true),reviewer=await session(randomUUID(),true)
let req=0
async function call(cookie,body,status=200){
  const res=await f.http(body,cookie,{'x-vercel-forwarded-for':'192.0.2.'+(++req%240)})
  assert.equal(res.statusCode,status,body.action+' '+body.op+' '+JSON.stringify(res.data).slice(0,145))
  return res.data
}
const change=(principal,data,revision=0,op='assign')=>({action:'portal-staff-change',principal,revision,op,data})
const errors=[]
const csp=JSON.parse(readFileSync('vercel.json')).headers[0].headers.find(h=>h.key==='Content-Security-Policy').value
async function pageFor(who,width=1440){
  const context=await browser.newContext({viewport:{width,height:950},timezoneId:'Asia/Taipei',serviceWorkers:'block'})
  if(who){
    const [name,value]=who.cookie.split('=')
    await context.addCookies([{name,value,url:origin,secure:true,sameSite:'Strict',httpOnly:true}])
  }
  const guide=createAssistant({PV_SUPPORT_AI:'knowledge'},()=>{throw Error('No external AI in site mode')})
  await context.route('**/*',async route=>{
    const request=route.request()
    const url=new URL(request.url())
    if(url.origin!==origin){errors.push('External request');return route.abort()}
    if(url.pathname==='/api/assistant'){
      assert.equal(await request.headerValue('cookie'),null)
      const headers={...request.headers(),host:url.host,'x-vercel-forwarded-for':'192.0.2.33'}
      const req={headers,url:url.pathname,method:request.method(),body:request.postData()}
      const res={setHeader(){},end(data){this.data=JSON.parse(data)}}
      await guide(req,res)
      assert.equal(res.statusCode,200)
      return route.fulfill({json:res.data})
    }
    if(url.pathname==='/api/ces'){
      const r=await f.http(request.postDataJSON(),await request.headerValue('cookie')||'',{'x-vercel-forwarded-for':'192.0.2.'+(++count%230+1)})
      const headers={...r.headers}
      if(headers['Set-Cookie']){headers['Set-Cookie']=headers['Set-Cookie'].join('\n')}
      return route.fulfill({status:r.statusCode,headers,json:r.data})
    }
    const name=url.pathname.slice(1)||'index.html'
    if(/\.(bin|gz)$/.test(name)||!/^[\w.-]+$/.test(name)||!existsSync('dist/'+name))return route.abort()
    await route.fulfill({path:'dist/'+name,headers:{'Content-Security-Policy':csp}})
  })
  const page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('dialog',d=>{errors.push('Unexpected dialog');d.dismiss()})
  await page.goto(origin+'/')
  await page.locator('#workspace-list > :visible').first().waitFor()
  return page
}
try{
  const matrix=JSON.parse(readFileSync('server/customer-matrix.json','utf8'))
  const users={OWN:f.buyer}
  const post=async(user,action,payload={})=>{
    const result=await f.http({action,...payload},user.cookie,{'x-vercel-forwarded-for':'198.51.100.'+(++count%240+1)})
    assert.equal(result.statusCode,200,JSON.stringify(result.data.error))
    return result.data
  }
  const changeMember=async(user,member,operation,fields={})=>{
    const res=await post(user,'portal-member',{scope:f.A.scope,current:'pre',operation,revision:member.rev,reader:member.id,...fields})
    member.rev=res.revision
  }
  for(const id of Object.keys(matrix.pre).slice(1)){
    const user=await f.reader()
    users[id]=user
    user.id=await f.A.grant(user.customer,false)
    user.rev=0
    const roles=[id==='R01'?'R03':id]
    const until=['R11','R12'].includes(id)?new Date(Date.now()+1800000).toISOString():null
    await changeMember(f.buyer,user,'invite',{phase:'pre',roles,until})
    await changeMember(user,user,'accept')
    if(id==='R01'){
      await changeMember(f.buyer,user,'admin',{enabled:true})
      await changeMember(f.buyer,user,'assign',{phase:'pre',roles:[]})
    }
    await changeMember(f.buyer,user,'assign',{phase:'post',roles:id==='R01'?[]:roles,until})
  }
  const indices=flags=>[...flags].flatMap((v,i)=>v==='1'?[i]:[])
  // Optional mobile document pass using the same authority, fixtures and role checks.
  const manualsOnly=process.argv.includes('--manuals')
  const supportCounts={desk:0,requester:0}
  const overview={
    orders:['orders','equipment','customers','delivery','activation','organization'],
    tasks:['tasks','reviews'],
    updates:['alerts','recent','history']
  }
  const supportTools=['guide','documents','training','support']
  const shortcuts=['orientation','maintenance','site','installation','handover','bom']
  async function selectOverview(p,tab){
    await p.click('#task-pane [data-overview-tab='+tab+']')
    await p.locator('#task-pane [data-overview-panel='+tab+']').waitFor()
  }
  async function checkOverview(p,id,phase,allowed){
    const pane=p.locator('#task-pane')
    assert.deepEqual(await pane.locator('[data-overview-tab]').evaluateAll(bs=>bs.map(b=>b.dataset.overviewTab)),Object.keys(overview))
    assert.deepEqual(await pane.locator('[data-overview-panel]').evaluateAll(bs=>bs.map(b=>b.dataset.overviewPanel)),Object.keys(overview))
    assert.equal(await pane.locator('#my-support,[data-manual-help],[data-manual-access],[data-quick-plc],.ch-more,[data-read],[aria-controls=manual-links]').count(),0)
    assert.equal(await pane.locator('#workspace-scope').count(),0,'Single assignment needs no switcher')
    const keys=root=>root.locator('[data-area]').evaluateAll(bs=>bs.map(b=>b.dataset.area).sort())
    assert.deepEqual(await keys(pane),allowed.filter(x=>!supportTools.includes(x)).sort(),id+' '+phase+' Overview')
    // Default orders, then each tab in turn, without losing the assigned equipment.
    for(const tab of Object.keys(overview)){
      if(tab!=='orders')await selectOverview(p,tab)
      const visible=pane.locator('[data-overview-panel]:visible')
      assert.equal(await visible.count(),1)
      assert.equal(await visible.getAttribute('data-overview-panel'),tab)
      assert.deepEqual(await keys(visible),overview[tab].filter(x=>allowed.includes(x)).sort(),id+' '+phase+' '+tab)
      const active=pane.locator('[data-overview-tab][aria-selected=true]')
      assert.equal(await active.getAttribute('aria-controls'),await visible.getAttribute('id'))
      assert((await pane.innerText()).includes(f.A.equipment))
      assert.doesNotMatch(await pane.textContent(),/Organization B|PVC-22-TW-002|SO-B/)
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    await selectOverview(p,'orders')
  }
  async function openOverview(p,area){
    const tab=Object.keys(overview).find(t=>overview[t].includes(area))
    assert(tab,area+' is not an Overview feature')
    await selectOverview(p,tab)
    await p.click('#task-pane [data-overview-panel='+tab+'] [data-area='+area+']')
    await p.locator('#work-'+area).waitFor()
  }
  async function helpAndManuals(p){
    if(!await p.isVisible('#support-pane')){
      const face=p.locator('#work-tabs [data-face=support]')
      if(await face.isVisible())await face.click()
      else await p.click('#help')
    }
    await p.click('[data-support-mode=help]')
    await p.locator('#support-help').waitFor()
    assert.equal(await p.getAttribute('#help','aria-expanded'),'true')
    assert.equal(await p.locator('#support-pane > section:visible').count(),1)
    return p.locator('#support-access')
  }
  async function checkSupportAccess(p,allowed){
    const help=await helpAndManuals(p)
    const keys=await help.locator('[data-help-go]').evaluateAll(bs=>bs.map(b=>b.dataset.helpGo).sort())
    assert.deepEqual(keys,[...allowed.filter(x=>supportTools.includes(x)),'plc'].sort())
    if(!allowed.includes('documents')){
      assert(await help.locator('.support-locked').isVisible())
      assert.equal(await help.locator('[data-read],[aria-controls=support-manual-links]').count(),0)
    }
    return help
  }
  async function openSupportTool(p,area){
    const help=await helpAndManuals(p)
    await help.locator('[data-help-go='+area+']').click()
    await p.locator(area==='plc'?'#hmi':'#work-'+area).waitFor()
    // On a phone the new tool has its own face. On desktop dismiss Support
    // so the next Overview action is available even with PLC running.
    if(await p.isVisible('#support-pane'))await p.click('#support-close')
  }
  async function checkLive(p,who,role,allowed){
    const chat=(cookie,op,body={},status=200)=>call(cookie,{action:'support-chat',op,...body},status)
    const live=p.locator('#support-live')
    const message='Manuals question from '+role
    // A separate fixture M01 keeps intake open while requester checks run in parallel.
    if(role!=='M01')await chat(root,'desk',{available:true})
    const entry=p.locator('header #help[aria-controls="support-pane"]')
    assert(await entry.isVisible())
    assert.equal(await p.locator('header [aria-controls="support-pane"]').count(),1)
    assert.equal(await p.locator('#support-toggle').count(),0)
    assert.equal(await p.locator('#my-support').count(),0)
    await entry.click()
    await p.locator('#support-pane[aria-label="My Support"]').waitFor()
    assert.equal(await entry.getAttribute('aria-expanded'),'true')
    assert.equal(await p.locator('.ask-status').count(),0)
    await p.locator('.ask-privacy').filter({hasText:'AI matches'}).waitFor()
    const question=p.locator('.ask-form textarea')
    await question.fill('Where is the parts list?')
    await question.press('Enter')
    const response=p.locator('.ask-log article').last()
    // The temporary “Checking…” bubble also carries the AI guide heading.
    await response.locator('button').waitFor()
    assert.equal(await response.locator('strong').innerText(),'AI guide')
    assert.match(await response.innerText(),/Service BOM/)
    const entitled=allowed.includes('documents')
    assert.equal(await response.locator('button').innerText(),entitled?'Manuals & Handover':'Check workspace access')
    await p.click('[data-support-mode=live]')
    if(role==='M01'){
      const toggle=live.locator('#live-available')
      await live.locator('#live-rooms').waitFor()
      assert.equal(await toggle.textContent(),'Available')
      await toggle.click()
      await live.getByText('Online',{exact:true}).waitFor()
      const {id,token}=await chat('','start',{message})
      // Refresh intake immediately and claim only the room created for this scenario.
      await toggle.click()
      await live.getByText('Offline',{exact:true}).waitFor()
      await toggle.click()
      // An incoming request must be discoverable even outside Live chat.
      const claim=live.locator('[data-live-claim="'+id+'"]')
      await claim.waitFor()
      const badge=entry.locator('#support-waiting')
      await badge.waitFor()
      assert(Number(await badge.textContent())>0)
      await p.click('[data-support-mode=ask]')
      await p.click('#support-close')
      assert.equal(await entry.getAttribute('aria-expanded'),'false')
      assert(await badge.isVisible())
      await entry.click()
      await claim.click()
      await live.locator('#live-log').getByText(message,{exact:true}).waitFor()
      await live.locator('#live-input').fill('See Help & manuals.')
      await live.locator('#live-send').click()
      await live.locator('#live-log .lc-own').waitFor()
      const room=await chat('','read',{id,token})
      assert.equal(room.state,'active')
      assert.deepEqual(room.messages,[{from:'user',text:message},{from:'staff',text:'See Help & manuals.'}])
      await live.locator('#live-end').click()
      await live.getByText('Chat ended').waitFor()
      assert.equal((await chat('','read',{id,token})).state,'ended')
      await live.locator('#live-queue').click()
      await toggle.click()
      await live.getByText('Offline',{exact:true}).waitFor()
      assert(await badge.isHidden())
      supportCounts.desk++
    }else{
      await live.locator('#live-input').fill(message)
      assert.equal(await live.locator('#live-available,#live-rooms,#live-queue,[data-live-claim]').count(),0)
      const started=p.waitForResponse(r=>r.url().endsWith('/api/ces')&&r.request().postDataJSON().op==='start')
      await live.locator('#live-send').click()
      const {id,state}=await (await started).json()
      assert.equal(state,'waiting')
      await live.locator('#live-log .lc-own').getByText(message,{exact:true}).waitFor()
      for(const op of ['desk','claim','agent-read','reply','finish']){
        const denied=await chat(who.cookie,op,{id,available:true,message:'Denied'},401)
        assert.equal(denied.error,'login_required')
      }
      await live.locator('#live-end').click()
      await live.getByText('Chat ended').waitFor()
      supportCounts.requester++
    }
  }
  async function expandShortcuts(p){
    const help=await helpAndManuals(p)
    const toggle=help.locator('[aria-controls=support-manual-links]')
    assert.equal(await toggle.getAttribute('aria-expanded'),'false')
    assert.equal(await help.locator('[data-read]:visible').count(),0)
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-expanded'),'true')
    assert.deepEqual(await help.locator('[data-read]:visible').evaluateAll(bs=>bs.map(b=>b.dataset.read)),shortcuts)
    assert.equal(await p.locator('#task-pane [data-read]').count(),0)
    return toggle
  }
  async function exerciseManuals(who,id,phase,allowed,rights){
    const mode=id.startsWith('M')?'staff':'customer'
    const args={action:'portal-handover',scope:f.A.scope,mode}
    const hasView=rights.includes(30)
    const canSave=hasView&&rights.includes(31)
    await call(who.cookie,args,hasView?200:403)
    const files=['orientation','maintenance','handover','site','installation','register','bom','log','records']
    for(const file of files){
      const result=await call(who.cookie,{...args,file},canSave?200:403)
      if(canSave){
        const bytes=Buffer.from(result.content,'base64')
        if(result.name.endsWith('.pdf'))assert(bytes.equals(readFileSync('server/sheets/'+result.name)))
        else assert.equal(bytes.toString().trim().split('\r\n').length,({register:61,bom:50,records:81,log:1})[file])
      }else assert.equal(result.content,undefined)
    }
    const p=await pageFor(who,390)
    await checkOverview(p,id,phase,allowed)
    await checkLive(p,who,id,allowed)
    await checkSupportAccess(p,allowed)
    for(const area of supportTools.filter(x=>x!=='documents'&&allowed.includes(x))){
      await openSupportTool(p,area)
      assert.equal(await p.locator('#work-strip [aria-selected=true]').getAttribute('data-switch'),area)
    }
    await openSupportTool(p,'plc')
    assert.equal(await p.getAttribute('#exhibit','data-face'),'plc')
    if(allowed.includes('documents')){
      await expandShortcuts(p)
      assert.equal(await p.locator('#work-documents').count(),0)
      for(const file of files.slice(0,5)){
        await p.click('#support-access [data-read='+file+']')
        const d=p.locator('[data-book='+file+'][open]')
        await d.locator('details summary').first().click()
        assert.equal(await d.locator('article:visible').count(),file==='site'?3:4)
        assert.equal(await d.locator('.assumption:visible').count(),file==='site'?3:4)
        assert(await d.locator('img').first().evaluate(async img=>{await img.decode();return img.naturalWidth>0}))
        assert.equal(await d.locator('[data-file]').count(),canSave?1:0)
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if(file==='handover'&&canSave){
          await p.click('[data-book=register] summary')
          const [result]=await Promise.all([p.waitForEvent('download'),p.click('[data-file=register]')])
          assert.equal(readFileSync(await result.path(),'utf8').trim().split('\r\n').length,61)
        }
        await p.click('#work-tabs [data-face=support]')
      }
      await p.click('#support-access [data-read=bom]')
      await p.fill('.manual-search','SEHT1204')
      await p.getByText('2 matching parts').waitFor()
      assert.equal(await p.locator('[data-library] article').count(),236)
    }else assert.equal(await p.locator('[data-read],[data-area=documents],[data-help-go=documents],[aria-controls=support-manual-links]').count(),0)
    await p.context().close()
    assert.deepEqual(errors,[])
    console.log('PASS',phase,id,canSave?'read and download':hasView?'read only':id==='M01'?'model preview':'restricted')
  }

  async function checkProfile(p,id,rights){
    const staff=id.startsWith('M')
    assert.equal(await p.locator('#ws-user,#people,#task-pane :is(#my-setting,#workspace-tag,[data-area=staff],[data-area=account])').count(),0)
    await p.click('#account')
    const profile=p.locator('#profile')
    await profile.waitFor()
    const badge=profile.locator('#workspace-tag')
    assert(await badge.isVisible())
    assert((await badge.textContent()).split(' · ').includes(id),'Profile role '+id)
    assert.match(await profile.innerText(),staff?/Microsoft 365/:/Personal passkey/)
    assert.equal((await profile.innerText()).includes('MS08 included'),id==='M01')
    assert(await profile.locator('#logout').isVisible())
    const setting=profile.locator('#my-setting')
    assert.equal(await setting.getAttribute('target'),'_blank')
    const href=new URL(await setting.getAttribute('href'),origin)
    assert.equal(href.origin,origin)
    assert.equal(href.pathname,'/portal.html')
    assert.equal(href.searchParams.has('staff'),staff)
    assert(href.searchParams.has('settings'))
    assert.equal(new URLSearchParams(href.hash.slice(1)).get('scope'),f.A.scope)
    if(['M01','M04','OWN','R03'].includes(id)){
      const [tab]=await Promise.all([p.context().waitForEvent('page'),setting.click()])
      tab.on('pageerror',e=>errors.push(e.message))
      await tab.locator('#settings-device').waitFor()
      assert.equal(await tab.evaluate(()=>window.opener===null),true)
      assert.equal(await tab.locator('#settings-staff').count(),id==='M01'?1:0)
      assert.equal(await tab.locator('#settings-order').count(),staff&&rights.includes(55)?1:0)
      assert.doesNotMatch(await tab.locator('body').textContent(),/Organization B|PVC-22-TW-002|SO-B/)
      if(id==='M01'){
        await tab.click('#settings-staff')
        await tab.locator('#name').waitFor()
        assert.equal(new URL(tab.url()).pathname,'/staff.html')
      }
      await tab.close()
      await p.bringToFront()
    }
    if(await profile.isVisible())await p.keyboard.press('Escape')
    await profile.waitFor({state:'hidden'})
    await p.locator('#task-pane [data-overview-panel=orders]').waitFor()
  }
  async function checkShared(p,allowed,who,id){
    // Three pinned panels leave room for only one of Overview and its current tool.
    await checkLive(p,who,id,allowed)
    await p.locator('#work-tabs [data-face=overview]').click()
    assert(await p.locator('#task-pane').isVisible())
    assert(await p.locator('#work-zone').isHidden())
    const help=await checkSupportAccess(p,allowed)
    if(allowed.includes('documents')){
      await expandShortcuts(p)
      await help.locator('[data-read=maintenance]').click()
      await p.locator('#work-documents [data-book=maintenance][open]').waitFor()
    }else{
      await openOverview(p,'tasks')
    }
    assert(await p.locator('#task-pane').isHidden())
    assert(await p.locator('#work-zone').isVisible())
    for(const selector of ['main','#hmi','#work-zone','#support-pane']){
      const box=await p.locator(selector).boundingBox()
      assert.equal(box.width,360,selector+' width at 1440px')
    }
    assert.equal(await p.locator('#hmi-materials').getAttribute('aria-pressed'),'true')
    await p.click('#support-close')
    await p.locator('#task-pane').waitFor()
    assert(await p.locator('#work-zone').isVisible())
    assert(await p.locator('#hmi').isVisible())
  }
  async function exercise(who,id,phase,allowed,cells,rights){
    if(manualsOnly)return exerciseManuals(who,id,phase,allowed,rights)
    const p=await pageFor(who)
    const customer=!id.startsWith('M')
    await checkOverview(p,id,phase,allowed)
    await checkProfile(p,id,rights)
    if(customer){
      const lead=p.locator('[data-overview-panel=orders] .ch-summary')
      const summary=await lead.innerText()
      assert.match(summary,phase==='post'?/Handover complete/:/42\.5%/)
      assert.doesNotMatch(summary,/65\.00|Private/)
      assert.equal(await p.locator('#work-zone').isVisible(),false)
      assert.equal(await p.locator('#hmi').isVisible(),false)
      assert(await lead.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#workspace-body').getBoundingClientRect().bottom))
      assert.equal(await lead.locator('.ch-main').getAttribute('data-area'),'orders')
      await lead.locator('.ch-main').click()
      await p.locator('#work-orders').waitFor()
      await p.click('.work-panel:visible .tab-help')
      const guide=p.locator('#work-guide')
      assert.equal(await guide.locator('.ch-steps li').count(),3)
      assert.equal(await guide.locator('details').count(),5)
      const accountHelp=guide.locator('details').filter({hasText:'Where are my account settings?'})
      await accountHelp.locator('summary').click()
      assert.match(await accountHelp.innerText(),/My Setting.*separate browser tab/)
      assert.match(await guide.innerText(),/Not released/)
      await guide.locator('button[data-jump=documents]').first().click()
      await p.click('#work-documents [data-jump=orders]')
      assert.match(await p.locator('#work-orders').innerText(),/42\.50%/)
      assert.doesNotMatch(await p.locator('#work-panels').textContent(),/65\.00|Private/)
      await p.click('#work-orders [data-jump=guide]')
      await guide.getByText('What do I need to do?',{exact:true}).click()
      await guide.locator('[data-jump=tasks]').click()
      await p.getByText('No action needed',{exact:true}).waitFor()
      await p.click('#work-tasks [data-jump=guide]')
      await guide.getByText('How do I return to My Overview?',{exact:true}).click()
      await guide.locator('[data-home]').click()
      assert(await p.locator('#work-zone').isHidden())
      await openSupportTool(p,'guide')
      await guide.getByText('How do I use the PLC simulator?',{exact:true}).click()
      await guide.locator('[data-jump=plc]').click()
      await p.locator('#hmi').waitFor()
    }else{
      await openSupportTool(p,'guide')
      assert.match(await p.locator('#work-guide').innerText(),/staff workspace/)
    }
    assert.equal((await p.locator('#task-pane').boundingBox()).width,360)
    await openOverview(p,'tasks')
    if(!customer)await openSupportTool(p,'plc')
    await p.selectOption('#hmi-speed','32')
    await p.click('label:has(#hmi-auto-resume)')
    await p.click('#hmi-run')
    await p.fill('#feed-qty','20')
    await p.selectOption('#feed-mode','auto')
    await p.click('#feed-accept')
    await p.waitForFunction(()=>document.querySelector('#hmi-status').textContent==='Running')
    await p.selectOption('#hmi-speed','4')
    const start=await p.locator('#hmi-clock').textContent()
    await p.click('#hmi-materials')
    for(const x of [...allowed.filter(x=>x!=='tasks'),'orders']){
      if(supportTools.includes(x))await openSupportTool(p,x)
      else await openOverview(p,x)
      assert.equal(await p.locator('#work-strip [aria-selected=true]').getAttribute('data-switch'),x)
      if(x==='documents'){
        const toggle=await expandShortcuts(p)
        await p.click('#support-access [data-read=orientation]')
        const book=p.locator('#work-documents [data-book=orientation][open]')
        await book.waitFor()
        await book.locator('details summary').first().click()
        await toggle.click()
        assert.equal(await p.locator('#support-access [data-read]:visible').count(),0)
        await p.click('#support-close')
        assert(await book.locator('details[open]').first().isVisible())
        assert.match(await book.innerText(),/Assumption/)
        assert.equal(await p.locator('#work-documents [data-file]').count(),rights.includes(31)?9:0)
        const req={action:'portal-handover',mode:customer?'customer':'staff',scope:f.A.scope,file:'log'}
        await call(who.cookie,req,rights.includes(30)&&rights.includes(31)?200:403)
        if(rights.includes(31)){
          const [download]=await Promise.all([p.waitForEvent('download'),book.locator('button[data-file]').click()])
          assert.equal(download.suggestedFilename(),'PV-30-Standard-orientation-v2.pdf')
          assert(readFileSync(await download.path()).equals(readFileSync('server/sheets/'+download.suggestedFilename())))
        }
        const handover=await p.locator('#work-documents').innerText()
        assert.match(handover,/Operation manual/)
        assert.match(handover,/Maintenance & repair manual/)
        if(customer)assert.match(handover,phase==='post'?/Delivery accepted/:/Awaiting confirmation/)
        assert.equal(await p.locator('#work-documents a').count(),0)
      }
      if(x==='organization')await p.locator('[data-directory] li').first().waitFor()
    }
    assert.equal(await p.locator('#work-strip [role=tab]').count(),allowed.length)
    await checkShared(p,allowed,who,id)
    await p.click('[data-switch=tasks]')
    await p.locator('#work-tasks').waitFor()
    assert.equal(await p.locator('#work-panels > :visible').count(),1)
    assert.equal(await p.locator('dialog[open]').count(),0)
    await p.waitForFunction(t=>document.querySelector('#hmi-clock').textContent!==t,start)
    await p.click('#hmi-run')
    assert.equal(await p.locator('#hmi-status').textContent(),'Paused')
    assert.equal(p.context().pages().length,1)
    assert.doesNotMatch(await p.locator('#work-panels').textContent(),/Organization B|PVC-22-TW-002|SO-B/)
    assert.match(await p.locator('#work-orders').innerText(),/SO-2027-001/)
    const [monitor,tools,side]=await Promise.all(['#hmi','#work-zone','#task-pane'].map(s=>p.locator(s).boundingBox()))
    assert(monitor.x>0&&monitor.x+monitor.width<=tools.x+1&&tools.x+tools.width<=side.x+1)
    {
      await p.setViewportSize({width:390,height:844})
      for(const x of ['overview','work','plc'])await p.click('[data-face='+x+']')
      if(customer){
        await p.click('[data-face=overview]')
        await openSupportTool(p,'guide')
        await p.locator('#work-guide').waitFor()
        await p.click('[data-face=overview]')
        await openSupportTool(p,'plc')
      }
      await p.locator('#hmi').waitFor()
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(customer){
        await p.click('#work-tabs [data-face=support]')
        await p.click('#support-close')
      }
      await p.setViewportSize({width:1440,height:950})
    }
    await p.click('[data-dismiss=tasks]')
    await p.click('#task-minimize')
    await p.click('#restore-pane')
    assert(await p.locator('#hmi').isVisible())
    assert.equal(await p.locator('#hmi-materials').getAttribute('aria-pressed'),'true')
    assert.equal(await p.locator('#work-strip [role=tab]').count(),allowed.length-1)
    await p.click('#hmi-close')
    assert(await p.locator('#work-zone').isVisible())
    await p.context().close()
    assert.deepEqual(errors,[])
    console.log('PASS',phase,id,cells,allowed.length,'tabs, PLC, isolation')
  }
  async function verify(phase){
    const daily=['tasks','alerts','recent']
    const period=phase==='pre'?0:1
    const batch=[]
    for(let i=0;i<12;i++){
      const principal=randomUUID(),id='M'+String(i+1).padStart(2,'0')
      const data=make(i,{level:'4',scope:f.A.scope,phase:String(period)})
      await call(root,change(principal,data))
      if(i===0)await call(reviewer,change(principal,null,1,'approve'))
      const cookie=await session(principal)
      const {orders,platform}=await call(cookie,home)
      const rights=indices(staffMatrix[10+period][i]+staffMatrix[12][i])
      assert.equal(platform.role,id)
      assert.deepEqual(platform.actions,rights)
      assert.deepEqual(orders.map(o=>o.id),[f.A.scope])
      assert.deepEqual(orders[0].permissions,rights)
      await call(cookie,list,i===0?200:403)
      await call(cookie,{action:'portal-overview',scope:f.B.scope},401)
      const detail=await call(cookie,{action:'portal-overview',scope:f.A.scope})
      assert.equal(detail.cards.length,rights.includes(55)?(rights.includes(70)?6:5):0)
      if(!rights.includes(40))assert.deepEqual(detail.history,[])
      for(const order of [orders[0],detail.order]){
        assert.equal('planned' in order,rights.includes(55))
        assert.equal('committed' in order,rights.includes(55))
      }
      const workflow=rights.includes(55)?['delivery','reviews',...(rights.includes(40)?['history']:[])]:[]
      batch.push(async()=>{
        await exercise({cookie},id,phase,['guide',...(rights.includes(30)||i===0?['documents']:[]),...daily,'customers','orders',...(i===0?['activation']:[]),...workflow],75,rights)
        await call(root,change(principal,null,i===0?2:1,'revoke'))
        await call(cookie,home,401)
      })
    }
    for(const [id,user] of Object.entries(users)){
      const rights=indices(matrix[phase][id][1])
      const {orders}=await post(user,'portal-customer')
      assert.deepEqual(orders.map(o=>o.id),[f.A.scope])
      assert.equal(orders[0].phase,phase)
      assert.deepEqual(orders[0].access.rights,rights)
      const manages=['OWN','R01','R02'].includes(id)
      await call(user.cookie,list,401)
      await call(user.cookie,{action:'portal-team',scope:f.A.scope},manages?200:403)
      await call(user.cookie,{action:'portal-team',scope:f.B.scope},403)
      const modules=['training','support','history'].filter((_,i)=>rights.some(j=>Math.floor(j/5)===[5,7,8][i]))
      batch.push(()=>exercise(user,id,phase,['guide','orders',...(rights.includes(30)?['documents']:[]),...daily,'equipment',...modules,...(manages?['organization']:[])],45,rights))
    }
    await Promise.all(Array.from({length:3},async()=>{while(batch.length)await batch.shift()()}))
  }
  let version=0
  for(const [user,operation] of [[f.pm,'record'],[f.pm,'submit'],[f.qa,'verify'],[f.pm,'publish'],[f.pm,'record']]){
    await post(user,'portal-change',{kind:'CS01',operation,scope:f.A.scope,value:version===4?'65':'42.5',revision:version++,evidence:'Private progress test'})
  }
  // An invited reader must not inherit a previous member's tabs or data.
  const restricted=await f.reader()
  restricted.id=await f.A.grant(restricted.customer,false)
  restricted.rev=0
  const page=await pageFor(restricted)
  const refresh=async()=>{
    const updated=page.waitForResponse(r=>r.url().endsWith('/api/ces')&&r.request().postDataJSON().action==='portal-customer')
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
    await updated
  }
  await openSupportTool(page,'guide')
  assert.equal(await page.locator('#work-guide [data-jump=orders]').count(),0)
  await changeMember(f.buyer,restricted,'invite',{phase:'pre',roles:['R08'],deny:[30]})
  await refresh()
  await page.click('#work-guide [data-jump=orders]')
  await page.locator('#work-orders [data-settings]').waitFor()
  assert.equal(await page.locator('[data-area=documents],.ch-summary').count(),0)
  await changeMember(restricted,restricted,'accept')
  await refresh()
  const restrictedHelp=await helpAndManuals(page)
  await restrictedHelp.locator('.support-locked').waitFor()
  assert.equal(await page.locator('[data-area=documents],[data-jump=documents],[data-help-go=documents],[data-read]').count(),0)
  await call(restricted.cookie,{action:'portal-handover',mode:'customer',scope:f.A.scope,file:'maintenance'},403)
  await changeMember(f.buyer,restricted,'assign',{phase:'pre',roles:['R08']})
  await refresh()
  await restrictedHelp.locator('[data-help-go=documents]').click()
  await page.locator('#work-documents').waitFor()
  await expandShortcuts(page)
  await page.click('[data-support-mode=ask]')
  await page.getByRole('button',{name:'Where are my equipment manuals?'}).click()
  const shortcut=page.locator('.ask-log button')
  await shortcut.filter({hasText:'Manuals & Handover'}).waitFor()
  await page.click('[data-support-mode=help]')
  await changeMember(f.buyer,restricted,'assign',{phase:'pre',roles:['R08'],deny:[30]})
  await refresh()
  await page.locator('#work-documents').waitFor({state:'detached'})
  await page.click('[data-support-mode=ask]')
  await shortcut.filter({hasText:'Check workspace access'}).click()
  await page.locator('#work-guide').waitFor()
  await page.click('[data-support-mode=help]')
  await restrictedHelp.locator('.support-locked').waitFor()
  assert.equal(await page.locator('[data-switch=documents],[data-jump=documents],[data-help-go=documents],[aria-controls=support-manual-links],[data-read]').count(),0)
  await page.click('#support-close')
  await call(restricted.cookie,{action:'portal-handover',mode:'customer',scope:f.A.scope,file:'maintenance'},403)
  await changeMember(f.buyer,restricted,'revoke')
  await refresh()
  await page.getByText('No equipment assigned',{exact:true}).first().waitFor()
  assert.doesNotMatch(await page.locator('#work-panels').textContent(),/SO-2027|PVC-22|42\.50%/)
  await page.context().close()
  console.log('PASS unassigned, invitation, denied manuals, grant, removal and revocation')
  // A separate reader has two assignments. Switching tabs preserves the selector,
  // while selecting a different assignment must replace the order in the open tool.
  const dual=await f.reader(f.C)
  await f.B.grant(dual.customer)
  const multi=await pageFor(dual,manualsOnly?390:1440)
  const picker=multi.locator('#workspace-scope')
  assert.deepEqual((await picker.locator('option').evaluateAll(els=>els.map(e=>e.value))).sort(),[f.B.scope,f.C.scope].sort())
  const [current,other]=await picker.inputValue()===f.C.scope?[f.C,f.B]:[f.B,f.C]
  await openOverview(multi,'orders')
  assert.equal(await multi.locator('#work-orders .ch-number').innerText(),current.order)
  if(manualsOnly)await multi.click('#work-tabs [data-face=overview]')
  for(const tab of ['tasks','updates']){
    await selectOverview(multi,tab)
    assert(await picker.isVisible())
    assert.equal(await picker.inputValue(),current.scope)
  }
  await picker.selectOption(other.scope)
  await multi.locator('#task-pane [data-overview-panel=orders] .ch-order strong').filter({hasText:other.order}).waitFor()
  assert.equal(await picker.inputValue(),other.scope)
  assert.equal(await multi.locator('#work-orders .ch-number').textContent(),other.order)
  assert(!(await multi.locator('#work-panels').textContent()).includes(current.order))
  await multi.context().close()
  console.log('PASS assignment preserved across Overview tabs, refreshed after scope change')
  await verify('pre')
  const source=await f.A.source('CS06',{switched:true,sat:'test SAT',s035:'test handover',ms04:'MS04',p21:'P21',g08:'G08'})
  let revision=0
  for(const [user,operation] of [[f.pm,'record'],[f.pm,'submit'],[f.qa,'verify'],[f.manager,'approve'],[f.pm,'publish']]){
    await post(user,'portal-change',{operation,source,scope:f.A.scope,kind:'CS06',revision:revision++,evidence:'Verified test evidence'})
    assert.equal((await post(f.buyer,'portal-customer')).orders[0].phase,operation==='publish'?'post':'pre')
  }
  await verify('post')
  assert.deepEqual(errors,[])
  assert.deepEqual(supportCounts,{desk:2,requester:48})
  assert.equal((await f.db.query('SELECT 1 FROM pv_support_rooms')).rows.length,0)
  console.log('PASS 50 My Support roles: 2 M01 desk workflows, 48 requester chats, 240 denied staff actions')
  console.log(manualsOnly?'PASS 50 mobile workspaces, Overview tabs, Support, manuals and file access checks':'PASS 50 workspaces, 2970 permissions, order isolation, tabs and PLC state')
}finally{
  await browser.close()
  await f.db.close()
}
