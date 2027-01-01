// Exercise the built application with isolated HTTP routing. No outgoing requests.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {fixtures,origin,hash} from '../tests/portal-fixtures.js'
import {randomUUID,randomBytes} from 'node:crypto'
import staffMatrix from '../server/staff-matrix.json' with {type:'json'}
let count=0
let today=8
const f=await fixtures(()=>new Date(Date.UTC(2027,3,today,2,0,count)))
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
  await context.route('**/*',async route=>{
    const request=route.request()
    const url=new URL(request.url())
    if(url.origin!==origin){errors.push('External request');return route.abort()}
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
  await page.locator('#task-pane [data-area=tasks]').waitFor()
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
  async function exercise(who,id,phase,allowed,cells){
    const p=await pageFor(who)
    const menu=await p.locator('#task-pane [data-area]').evaluateAll(bs=>bs.map(b=>b.dataset.area))
    assert.deepEqual(menu,allowed,id+' '+phase)
    const lead=p.locator('.ws-priority')
    if(id.startsWith('M'))assert.equal(await lead.count(),0)
    else{
      const summary=await lead.innerText()
      assert.match(summary,/Order Progress/)
      assert.match(summary,/42\.50%/)
      assert.doesNotMatch(summary,/65\.00|Private/)
      assert.match(summary,/Digital Handover/)
      assert.match(summary,/Equipment Operation Manual/)
      assert.match(summary,/Maintenance & Repair Manual/)
      assert.match(summary,phase==='post'?/Delivery accepted/:/Before handover/)
      assert.equal(await p.locator('#work-zone').isVisible(),false)
      assert(await lead.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#workspace-body').getBoundingClientRect().bottom))
    }
    assert.equal((await p.locator('#task-pane').boundingBox()).width,360)
    const area=x=>'[data-area="'+x+'"]'
    await p.click(area('tasks'))
    await p.click('#plc-toggle')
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
      await p.click(area(x))
      assert.equal(await p.locator('#work-strip [aria-selected=true]').getAttribute('data-switch'),x)
      if(x==='documents'){
        const handover=await p.locator('#work-documents').innerText()
        assert.match(handover,/Equipment Operation Manual/)
        assert.match(handover,/Maintenance & Repair Manual/)
        assert.equal(await p.locator('#work-documents a').count(),0)
      }
      if(x==='staff')await p.frameLocator('#people').locator('#name').waitFor()
      if(x==='organization')await p.locator('[data-directory] li').first().waitFor()
    }
    assert.equal(await p.locator('#work-strip [role=tab]').count(),allowed.length)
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
    if(['M01','M04','OWN','R08'].includes(id)){
      await p.setViewportSize({width:390,height:844})
      for(const x of ['overview','work','plc'])await p.click('[data-face='+x+']')
      await p.locator('#hmi').waitFor()
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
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
        await exercise({cookie},id,phase,[...daily,...(i===0?['staff']:[]),'customers','orders',...(i===0?['activation']:[]),...workflow,'account'],75)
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
      batch.push(()=>exercise(user,id,phase,['orders',...(rights.includes(30)?['documents']:[]),...daily,'equipment',...modules,...(manages?['organization']:[]),'account'],45))
    }
    await Promise.all(Array.from({length:3},async()=>{while(batch.length)await batch.shift()()}))
  }
  let version=0
  for(const [user,operation] of [[f.pm,'record'],[f.pm,'submit'],[f.qa,'verify'],[f.pm,'publish'],[f.pm,'record']]){
    await post(user,'portal-change',{kind:'CS01',operation,scope:f.A.scope,value:version===4?'65':'42.5',revision:version++,evidence:'Private progress test'})
  }
  await verify('pre')
  const source=await f.A.source('CS06',{switched:true,sat:'test SAT',s035:'test handover',ms04:'MS04',p21:'P21',g08:'G08'})
  let revision=0
  for(const [user,operation] of [[f.pm,'record'],[f.pm,'submit'],[f.qa,'verify'],[f.manager,'approve'],[f.pm,'publish']]){
    await post(user,'portal-change',{operation,source,scope:f.A.scope,kind:'CS06',revision:revision++,evidence:'Verified test evidence'})
    assert.equal((await post(f.buyer,'portal-customer')).orders[0].phase,operation==='publish'?'post':'pre')
  }
  await verify('post')
  assert.deepEqual(errors,[])
  console.log('PASS 50 workspaces, 2970 permissions, order isolation, tabs and PLC state')
}finally{
  await browser.close()
  await f.db.close()
}
