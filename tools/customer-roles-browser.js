// Exercise the built application with isolated HTTP routing. No outgoing requests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {fixtures,origin} from '../tests/portal-fixtures.js'
let today=8
const f=await fixtures(()=>new Date(Date.UTC(2027,3,today,2,0,count)))
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined})
const errors=[]
let count=0
const types={html:'text/html',js:'text/javascript',css:'text/css',woff2:'font/woff2',svg:'image/svg+xml'}
const csp=JSON.parse(readFileSync('vercel.json')).headers[0].headers.find(h=>h.key==='Content-Security-Policy').value
async function pageFor(who,staff,width=1340){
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
      const r=await f.http(request.postDataJSON(),await request.headerValue('cookie')||'',{'x-vercel-forwarded-for':'192.0.2.'+(++count)})
      const headers={...r.headers}
      if(headers['Set-Cookie']){headers['Set-Cookie']=headers['Set-Cookie'].join('\n')}
      return route.fulfill({status:r.statusCode,headers,json:r.data})
    }
    const name=url.pathname.slice(1)
    if(!/^(portal\.(js|css|html)|Manrope\.woff2|brand\.svg)$/.test(name))return route.abort()
    await route.fulfill({path:'dist/'+name,contentType:types[name.split('.')[1]],headers:{'Content-Security-Policy':csp}})
  })
  const page=await context.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('dialog',dialog=>dialog.accept())
  await page.goto(origin+'/portal.html'+(staff?'?staff':''))
  await page.locator('#orders,#login').first().waitFor({state:'attached'})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  return page
}
async function refresh(p){
  const ready=p.waitForResponse(r=>r.url().endsWith('/api/ces')&&['portal-overview','portal-customer'].includes(r.request().postDataJSON().action))
  await p.locator('#refresh').click()
  await ready
  await p.locator('#notice').filter({hasNotText:'Checking access'}).waitFor()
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
  const candidate=await f.reader()
  candidate.id=await f.A.grant(candidate.customer,false)
  const owner=await pageFor(f.buyer,false)
  const openTeam=async page=>{await page.locator('#team > summary').click()}
  await openTeam(owner)
  await owner.locator('[data-op="invite"][data-id="'+candidate.id+'"]').click()
  await owner.locator('.teamform input[value="R07"]').check()
  await owner.locator('.teamform button[type=submit]').click()
  await owner.getByText(/Access updated/).waitFor()
  const invited=await pageFor(candidate,false,390)
  await invited.getByText('Accept invitation').click()
  await invited.getByText('Engineer',{exact:true}).first().waitFor()
  assert.equal(await invited.locator('#team').count(),0)
  await refresh(owner)
  const manage=async op=>{
    if(!await owner.locator('#team').evaluate(n=>n.open))await openTeam(owner)
    const saved=owner.waitForResponse(r=>r.url().endsWith('/api/ces')&&r.request().postDataJSON().action==='portal-member')
    await owner.locator('[data-op="'+op+'"][data-id="'+candidate.id+'"]').click()
    assert.equal((await saved).status(),200)
    await owner.getByText(/Access updated/).waitFor()
  }
  await manage('suspend')
  await refresh(invited)
  await invited.getByText('No equipment assigned').waitFor()
  await manage('resume')
  await refresh(invited)
  await invited.getByText('Engineer',{exact:true}).first().waitFor()
  await manage('revoke')
  await refresh(invited)
  await invited.getByText('No equipment assigned').waitFor()
  await invited.context().close()
  await owner.context().close()
  async function verify(phase){
    for(const [id,user] of Object.entries(users)){
      const page=await pageFor(user,false,['R01','R02','R08','R09','R11'].includes(id)?390:1340)
      await page.getByRole('heading',{name:matrix[phase][id][0],exact:true}).waitFor()
      await page.getByText(phase==='pre'?'Pre-delivery':'Post-delivery',{exact:true}).waitFor()
      const manages=['OWN','R01','R02'].includes(id)
      assert.equal(await page.locator('#team').count(),manages?1:0)
      if(manages){
        await openTeam(page)
        assert.equal(!!await page.locator('[data-op="special"]').count(),id==='OWN')
        assert.equal(!!await page.locator('[data-op="admin"]').count(),id==='OWN')
        assert.equal(!!await page.locator('[data-op="assign"][data-id="'+users.R02.id+'"]').count(),id!=='R02')
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      }
      const data=await post(user,'portal-customer')
      const flags=matrix[phase][id][1]
      for(let i=0;i<45;i++)assert.equal(data.orders[0].access.rights.includes(i),flags[i]==='1',phase+' '+id+' '+i)
      assert.equal(data.orders[0].access.special.length===0,id!=='OWN')
      await page.context().close()
      console.log('PASS',phase,id,matrix[phase][id][0],45,'cells')
    }
  }
  await verify('pre')
  const source=await f.A.source('CS06',{switched:true,sat:'test SAT',s035:'test handover',ms04:'MS04',p21:'P21',g08:'G08'})
  let revision=0
  for(const [user,operation] of [[f.pm,'record'],[f.pm,'submit'],[f.qa,'verify'],[f.manager,'approve'],[f.pm,'publish']]){
    await post(user,'portal-change',{operation,source,scope:f.A.scope,kind:'CS06',revision:revision++,evidence:'Verified test evidence'})
    assert.equal((await post(f.buyer,'portal-customer')).orders[0].phase,operation==='publish'?'post':'pre')
  }
  await verify('post')
  await f.A.revoke('sources',source)
  for(const user of Object.values(users))assert.equal((await post(user,'portal-customer')).orders.length,0)
  assert.deepEqual(errors,[])
  console.log('PASS · 26 role/phase views · 1170 cells · invitation, acceptance, suspend, resume, revoke, hold on evidence withdrawal')
}finally{
  await browser.close()
  await f.db.close()
}
